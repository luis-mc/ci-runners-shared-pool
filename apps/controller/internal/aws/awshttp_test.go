package aws_test

import (
	"context"
	"crypto/ecdsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// These tests talk only to a local httptest server: no test makes an AWS call.

var cr = aws.Credentials{AccessKeyID: "fake-key", SecretAccessKey: "fake-secret", SessionToken: "fake-token"}

func cloudAt(h http.HandlerFunc) (*aws.HTTPCloud, func()) {
	srv := httptest.NewServer(h)
	return &aws.HTTPCloud{Now: func() time.Time { return t0 }, Endpoint: func(string, string) string { return srv.URL + "/" }}, srv.Close
}

func form(t *testing.T, r *http.Request) url.Values {
	t.Helper()
	b, _ := io.ReadAll(r.Body)
	v, err := url.ParseQuery(string(b))
	if err != nil {
		t.Fatal(err)
	}
	return v
}

func TestSigV4HeadersCarryTheSessionAndNeverTheSecret(t *testing.T) {
	var got http.Header
	c, stop := cloudAt(func(w http.ResponseWriter, r *http.Request) {
		got = r.Header.Clone()
		_, _ = io.WriteString(w, `<GetCallerIdentityResponse><GetCallerIdentityResult><Account>acct-fake</Account><Arn>arn:fake</Arn></GetCallerIdentityResult></GetCallerIdentityResponse>`)
	})
	defer stop()
	id, err := c.CallerIdentity(context.Background(), cr, "eu-west-1")
	if err != nil || id.Account != "acct-fake" {
		t.Fatalf("%v %v", id, err)
	}
	a := got.Get("Authorization")
	if !strings.HasPrefix(a, "AWS4-HMAC-SHA256 Credential=fake-key/20270101/eu-west-1/sts/aws4_request, SignedHeaders=content-type;host;x-amz-date;x-amz-security-token, Signature=") {
		t.Errorf("authorization %q", a)
	}
	if got.Get("X-Amz-Security-Token") != "fake-token" || strings.Contains(a, "fake-secret") {
		t.Error("token or secret misplaced")
	}
}

func TestInstancesFiltersByControllerTagAndReadsTags(t *testing.T) {
	c, stop := cloudAt(func(w http.ResponseWriter, r *http.Request) {
		v := form(t, r)
		if v.Get("Action") != "DescribeInstances" || v.Get("Filter.1.Name") != "tag:crsp-controller" || v.Get("Filter.1.Value.1") != "ctl1" {
			t.Errorf("request %v", v)
		}
		_, _ = io.WriteString(w, `<DescribeInstancesResponse><reservationSet><item><instancesSet><item>
<instanceId>i-1</instanceId><instanceType>c7a.large</instanceType><instanceState><name>running</name></instanceState>
<launchTime>2027-01-01T10:00:00Z</launchTime><tagSet><item><key>crsp-controller</key><value>ctl1</value></item></tagSet>
</item></instancesSet></item></reservationSet></DescribeInstancesResponse>`)
	})
	defer stop()
	ins, err := c.Instances(context.Background(), cr, "eu-west-1", "ctl1")
	if err != nil || len(ins) != 1 || ins[0].ID != "i-1" || ins[0].State != "running" || ins[0].Tags[aws.TagController] != "ctl1" || !ins[0].Started.Equal(t0) {
		t.Fatalf("%+v %v", ins, err)
	}
}

func TestLaunchDryRunAnswersMapToTheSentinels(t *testing.T) {
	for code, want := range map[string]error{"DryRunOperation": aws.ErrDryRunOK, "UnauthorizedOperation": aws.ErrDenied} {
		c, stop := cloudAt(func(w http.ResponseWriter, r *http.Request) {
			v := form(t, r)
			if v.Get("DryRun") != "true" || v.Get("InstanceInitiatedShutdownBehavior") != "terminate" || v.Get("TagSpecification.1.Tag.1.Key") != aws.TagController {
				t.Errorf("request %v", v)
			}
			w.WriteHeader(http.StatusPreconditionFailed)
			_, _ = io.WriteString(w, `<Response><Errors><Error><Code>`+code+`</Code><Message>m</Message></Error></Errors></Response>`)
		})
		_, err := c.Launch(context.Background(), cr, aws.LaunchSpec{Region: "eu-west-1", Type: "c7a.large", Image: "ami-fake", DryRun: true, Tags: map[string]string{aws.TagController: "ctl1"}})
		stop()
		if !errors.Is(err, want) {
			t.Errorf("%s: %v", code, err)
		}
	}
}

func TestTerminateAndOtherErrors(t *testing.T) {
	c, stop := cloudAt(func(w http.ResponseWriter, r *http.Request) {
		v := form(t, r)
		if v.Get("InstanceId.1") != "i-1" || v.Get("InstanceId.2") != "i-2" {
			t.Errorf("ids %v", v)
		}
		w.WriteHeader(http.StatusBadRequest)
		_, _ = io.WriteString(w, `<Response><Errors><Error><Code>InvalidInstanceID.NotFound</Code><Message>gone</Message></Error></Errors></Response>`)
	})
	defer stop()
	if err := c.Terminate(context.Background(), cr, "eu-west-1", []string{"i-1", "i-2"}, false); err == nil || !strings.Contains(err.Error(), "InvalidInstanceID.NotFound") {
		t.Errorf("got %v", err)
	}
	if err := c.Terminate(context.Background(), cr, "eu-west-1", []string{"i-1", "i-2"}, true); !errors.Is(err, aws.ErrDryRunOK) {
		t.Errorf("dry run of a missing id: %v", err)
	}
}

func TestRolesAnywhereSignatureVerifiesWithTheLeafKeyAndSendsNoPrivateKey(t *testing.T) { // R5.10
	sec := secrets.NewMemory()
	st := &aws.Store{Secrets: sec}
	a, err := aws.NewAuthority("ctl1", t0)
	if err != nil {
		t.Fatal(err)
	}
	if err := st.SaveAuthority(context.Background(), a); err != nil {
		t.Fatal(err)
	}
	var hdr http.Header
	var body string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hdr = r.Header.Clone()
		b, _ := io.ReadAll(r.Body)
		body = string(b)
		_, _ = io.WriteString(w, `{"credentialSet":[{"credentials":{"accessKeyId":"k","secretAccessKey":"s","sessionToken":"t","expiration":"2027-01-01T11:00:00Z"}}]}`)
	}))
	defer srv.Close()
	ra := &aws.RolesAnywhere{Store: st, Now: func() time.Time { return t0 }, Endpoint: func(string) string { return srv.URL + "/sessions" }}
	c := aws.Connection{Region: "eu-west-1", RoleARN: "arn:fake:role", AnchorARN: "arn:fake:anchor", ProfileARN: "arn:fake:profile"}
	got, err := ra.Session(context.Background(), c)
	if err != nil || got.AccessKeyID != "k" || got.SessionToken != "t" || got.Expires.IsZero() {
		t.Fatalf("%+v %v", got, err)
	}
	if !strings.Contains(body, `"durationSeconds":3600`) || strings.Contains(body, "PRIVATE KEY") {
		t.Errorf("body %s", body)
	}
	// Rebuild the string to sign the way AWS does and check the signature with the leaf's public key.
	auth := hdr.Get("Authorization")
	sigHex := auth[strings.LastIndex(auth, "Signature=")+len("Signature="):]
	sig, _ := hex.DecodeString(sigHex)
	cb, _ := pem.Decode(a.LeafCertPEM)
	cert, _ := x509.ParseCertificate(cb.Bytes)
	if hdr.Get("X-Amz-X509") != base64.StdEncoding.EncodeToString(cert.Raw) {
		t.Error("certificate header")
	}
	host := strings.TrimPrefix(srv.URL, "http://")
	canon := "content-type:application/json\nhost:" + host + "\nx-amz-date:20270101T100000Z\nx-amz-x509:" + hdr.Get("X-Amz-X509") + "\n"
	hb := sha256.Sum256([]byte(body))
	creq := "POST\n/sessions\n\n" + canon + "\ncontent-type;host;x-amz-date;x-amz-x509\n" + hex.EncodeToString(hb[:])
	cq := sha256.Sum256([]byte(creq))
	sts := "AWS4-X509-ECDSA-SHA256\n20270101T100000Z\n20270101/eu-west-1/rolesanywhere/aws4_request\n" + hex.EncodeToString(cq[:])
	d := sha256.Sum256([]byte(sts))
	if !ecdsa.VerifyASN1(cert.PublicKey.(*ecdsa.PublicKey), d[:], sig) {
		t.Error("the signature does not verify with the leaf's public key")
	}
	if !strings.Contains(auth, "Credential="+cert.SerialNumber.String()+"/20270101/eu-west-1/rolesanywhere/aws4_request") {
		t.Errorf("credential part of %q", auth)
	}
}

func TestRolesAnywhereRefusedCertificateIsDenied(t *testing.T) {
	st := &aws.Store{Secrets: secrets.NewMemory()}
	a, _ := aws.NewAuthority("ctl1", t0)
	_ = st.SaveAuthority(context.Background(), a)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusForbidden)
		_, _ = io.WriteString(w, `{"message":"not trusted"}`)
	}))
	defer srv.Close()
	ra := &aws.RolesAnywhere{Store: st, Endpoint: func(string) string { return srv.URL }}
	_, err := ra.Session(context.Background(), aws.Connection{Region: "eu-west-1", RoleARN: "r", AnchorARN: "a", ProfileARN: "p"})
	if !errors.Is(err, aws.ErrDenied) {
		t.Fatalf("%v", err)
	}
	if _, err := ra.Session(context.Background(), aws.Connection{}); !errors.Is(err, aws.ErrNotConnected) {
		t.Errorf("%v", err)
	}
}

func TestLatestImageAsksForAmazonLinuxOfTheArchitectureAndPicksTheNewest(t *testing.T) {
	var f url.Values
	c, stop := cloudAt(func(w http.ResponseWriter, r *http.Request) {
		f = form(t, r)
		_, _ = io.WriteString(w, `<DescribeImagesResponse><imagesSet>
<item><imageId>ami-old</imageId><creationDate>2026-10-01T00:00:00.000Z</creationDate></item>
<item><imageId>ami-new</imageId><creationDate>2026-12-01T00:00:00.000Z</creationDate></item>
</imagesSet></DescribeImagesResponse>`)
	})
	defer stop()
	id, err := c.LatestImage(context.Background(), cr, "eu-west-1", "arm64")
	if err != nil || id != "ami-new" {
		t.Fatalf("%q %v", id, err)
	}
	if f.Get("Action") != "DescribeImages" || f.Get("Owner.1") != "amazon" || f.Get("Filter.2.Value.1") != "arm64" {
		t.Errorf("request %v", f)
	}
}

func TestLatestImageWithNoImageIsAnError(t *testing.T) {
	c, stop := cloudAt(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, `<DescribeImagesResponse><imagesSet></imagesSet></DescribeImagesResponse>`)
	})
	defer stop()
	if _, err := c.LatestImage(context.Background(), cr, "eu-west-1", "x64"); err == nil {
		t.Fatal("no error")
	}
}
