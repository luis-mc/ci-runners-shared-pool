package aws

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"
)

// RolesAnywhere trades the leaf certificate for 1-hour credentials with CreateSession (aws-overflow R5.10), signing the
// request with the leaf key in the algorithm AWS4-X509-ECDSA-SHA256. No external process.
//
// Not yet checked against a real AWS account (CRSP886): its signature is proven only against the leaf's own public key.
type RolesAnywhere struct {
	Store    *Store
	Client   *http.Client
	Now      func() time.Time
	Endpoint func(region string) string
}

var _ CredentialSource = (*RolesAnywhere)(nil)

// Session signs and sends CreateSession.
func (r *RolesAnywhere) Session(ctx context.Context, c Connection) (Credentials, error) {
	if c.RoleARN == "" || c.AnchorARN == "" || c.ProfileARN == "" {
		return Credentials{}, ErrNotConnected
	}
	a, err := r.Store.Authority(ctx)
	if err != nil {
		return Credentials{}, err
	}
	key, cert, err := parseLeaf(a)
	if err != nil {
		return Credentials{}, err
	}
	body, _ := json.Marshal(map[string]any{"profileArn": c.ProfileARN, "roleArn": c.RoleARN, "trustAnchorArn": c.AnchorARN, "durationSeconds": 3600})
	host := "rolesanywhere." + c.Region + ".amazonaws.com"
	u := "https://" + host + "/sessions"
	if r.Endpoint != nil {
		u = r.Endpoint(c.Region)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u, bytes.NewReader(body))
	if err != nil {
		return Credentials{}, err
	}
	req.Header.Set("Content-Type", "application/json")
	now := time.Now
	if r.Now != nil {
		now = r.Now
	}
	if err := SignX509(req, body, key, cert, c.Region, now()); err != nil {
		return Credentials{}, err
	}
	cl := r.Client
	if cl == nil {
		cl = &http.Client{Timeout: 30 * time.Second}
	}
	resp, err := cl.Do(req)
	if err != nil {
		return Credentials{}, err
	}
	defer func() { _ = resp.Body.Close() }()
	out, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode/100 != 2 {
		var e struct{ Message string }
		_ = json.Unmarshal(out, &e)
		if resp.StatusCode == http.StatusForbidden || resp.StatusCode == http.StatusUnauthorized {
			return Credentials{}, fmt.Errorf("%w: AWS refused the certificate: %s", ErrDenied, e.Message)
		}
		return Credentials{}, fmt.Errorf("IAM Roles Anywhere answered %d: %s", resp.StatusCode, e.Message)
	}
	var res struct {
		CredentialSet []struct {
			Credentials struct {
				AccessKeyID     string `json:"accessKeyId"`
				SecretAccessKey string `json:"secretAccessKey"`
				SessionToken    string `json:"sessionToken"`
				Expiration      string `json:"expiration"`
			} `json:"credentials"`
		} `json:"credentialSet"`
	}
	if err := json.Unmarshal(out, &res); err != nil || len(res.CredentialSet) == 0 {
		return Credentials{}, errors.New("IAM Roles Anywhere gave no credentials")
	}
	k := res.CredentialSet[0].Credentials
	exp, _ := time.Parse(time.RFC3339, k.Expiration)
	return Credentials{AccessKeyID: k.AccessKeyID, SecretAccessKey: k.SecretAccessKey, SessionToken: k.SessionToken, Expires: exp}, nil
}

func parseLeaf(a Authority) (*ecdsa.PrivateKey, *x509.Certificate, error) {
	kb, _ := pem.Decode(a.LeafKeyPEM)
	cb, _ := pem.Decode(a.LeafCertPEM)
	if kb == nil || cb == nil {
		return nil, nil, errors.New("the stored certificate is damaged")
	}
	key, err := x509.ParseECPrivateKey(kb.Bytes)
	if err != nil {
		return nil, nil, err
	}
	cert, err := x509.ParseCertificate(cb.Bytes)
	return key, cert, err
}

// SignX509 adds the X-Amz-X509, X-Amz-Date and Authorization headers of AWS4-X509-ECDSA-SHA256 to a rolesanywhere
// request. The signed headers are content-type, host, x-amz-date and x-amz-x509.
func SignX509(req *http.Request, body []byte, key *ecdsa.PrivateKey, cert *x509.Certificate, region string, now time.Time) error {
	amz := now.UTC().Format("20060102T150405Z")
	day := amz[:8]
	cb64 := base64.StdEncoding.EncodeToString(cert.Raw)
	req.Header.Set("X-Amz-Date", amz)
	req.Header.Set("X-Amz-X509", cb64)
	path := req.URL.EscapedPath()
	if path == "" {
		path = "/"
	}
	canon := "content-type:" + req.Header.Get("Content-Type") + "\nhost:" + req.URL.Host + "\nx-amz-date:" + amz + "\nx-amz-x509:" + cb64 + "\n"
	signed := "content-type;host;x-amz-date;x-amz-x509"
	creq := req.Method + "\n" + path + "\n" + req.URL.RawQuery + "\n" + canon + "\n" + signed + "\n" + hexHash(body)
	scope := day + "/" + region + "/rolesanywhere/aws4_request"
	sts := "AWS4-X509-ECDSA-SHA256\n" + amz + "\n" + scope + "\n" + hexHash([]byte(creq))
	digest := sha256.Sum256([]byte(sts))
	sig, err := ecdsa.SignASN1(rand.Reader, key, digest[:])
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "AWS4-X509-ECDSA-SHA256 Credential="+cert.SerialNumber.String()+"/"+scope+", SignedHeaders="+signed+", Signature="+hex.EncodeToString(sig))
	return nil
}
