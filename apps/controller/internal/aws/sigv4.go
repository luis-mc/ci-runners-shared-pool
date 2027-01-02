package aws

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"sort"
	"strings"
	"time"
)

// signV4 signs a request with AWS Signature Version 4 (the published algorithm) using the session credentials. The body
// is the full payload. The headers host, content-type, x-amz-date and x-amz-security-token are signed, and for S3 the body hashes.
func signV4(r *http.Request, body []byte, cr Credentials, region, service string, now time.Time) {
	amzDate := now.UTC().Format("20060102T150405Z")
	day := amzDate[:8]
	r.Header.Set("X-Amz-Date", amzDate)
	if cr.SessionToken != "" {
		r.Header.Set("X-Amz-Security-Token", cr.SessionToken)
	}
	host := r.URL.Host
	hdr := map[string]string{"host": host, "x-amz-date": amzDate}
	if ct := r.Header.Get("Content-Type"); ct != "" {
		hdr["content-type"] = ct
	}
	if cr.SessionToken != "" {
		hdr["x-amz-security-token"] = cr.SessionToken
	}
	// S3 asks for these to be signed too; only its requests carry them.
	for _, k := range []string{"x-amz-content-sha256", "content-md5"} {
		if v := r.Header.Get(k); v != "" {
			hdr[k] = v
		}
	}
	names := make([]string, 0, len(hdr))
	for k := range hdr {
		names = append(names, k)
	}
	sort.Strings(names)
	var canon strings.Builder
	for _, k := range names {
		canon.WriteString(k + ":" + strings.TrimSpace(hdr[k]) + "\n")
	}
	signed := strings.Join(names, ";")
	path := r.URL.EscapedPath()
	if path == "" {
		path = "/"
	}
	creq := strings.Join([]string{r.Method, path, r.URL.RawQuery, canon.String(), signed, hexHash(body)}, "\n")
	scope := day + "/" + region + "/" + service + "/aws4_request"
	sts := "AWS4-HMAC-SHA256\n" + amzDate + "\n" + scope + "\n" + hexHash([]byte(creq))
	k := hmacSum([]byte("AWS4"+cr.SecretAccessKey), day)
	k = hmacSum(k, region)
	k = hmacSum(k, service)
	k = hmacSum(k, "aws4_request")
	sig := hex.EncodeToString(hmacSum(k, sts))
	r.Header.Set("Authorization", "AWS4-HMAC-SHA256 Credential="+cr.AccessKeyID+"/"+scope+", SignedHeaders="+signed+", Signature="+sig)
}

func hexHash(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

func hmacSum(key []byte, msg string) []byte {
	m := hmac.New(sha256.New, key)
	m.Write([]byte(msg))
	return m.Sum(nil)
}
