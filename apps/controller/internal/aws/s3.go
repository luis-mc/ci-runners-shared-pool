package aws

// The S3 calls of the cache (CRSP929): the bucket crsp makes, tags, gives its lifecycle, lists, empties and deletes.
// Nothing else in crsp calls S3, and every test uses FakeCloud or a local server.

import (
	"bytes"
	"context"
	"crypto/md5" //nolint:gosec // S3 asks for Content-MD5 on these bodies; it is not used for security
	"encoding/base64"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
)

// ErrNoBucket: the bucket does not exist.
var ErrNoBucket = errors.New("no such bucket")

// S3Object is one file of the bucket.
type S3Object struct {
	Key      string
	Size     int64
	Modified time.Time
}

// S3 is what the cache needs of S3.
type S3 interface {
	// BucketTags reads the tags; ErrNoBucket when there is no bucket, an empty map when it has no tag.
	BucketTags(ctx context.Context, cr Credentials, region, bucket string) (map[string]string, error)
	CreateBucket(ctx context.Context, cr Credentials, region, bucket string) error
	TagBucket(ctx context.Context, cr Credentials, region, bucket string, tags map[string]string) error
	// SetLifecycle deletes files expireDays after they were written, and unfinished uploads after 7 days.
	SetLifecycle(ctx context.Context, cr Credentials, region, bucket string, expireDays int) error
	// ListObjects gives one page of the bucket; next is "" after the last.
	ListObjects(ctx context.Context, cr Credentials, region, bucket, token string) (objs []S3Object, next string, err error)
	// DeleteObjects deletes up to 1000 files.
	DeleteObjects(ctx context.Context, cr Credentials, region, bucket string, keys []string) error
	DeleteBucket(ctx context.Context, cr Credentials, region, bucket string) error
}

var _ S3 = (*HTTPCloud)(nil)

// s3do sends one path-style S3 request, signed with SigV4.
func (h *HTTPCloud) s3do(ctx context.Context, cr Credentials, region, method, bucket string, query url.Values, body []byte) ([]byte, error) {
	u := strings.TrimRight(h.url("s3", region), "/") + "/" + bucket
	if len(query) > 0 {
		u += "?" + strings.ReplaceAll(query.Encode(), "+", "%20")
	}
	req, err := http.NewRequestWithContext(ctx, method, u, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Amz-Content-Sha256", hexHash(body))
	if len(body) > 0 {
		sum := md5.Sum(body) //nolint:gosec // see the import
		req.Header.Set("Content-MD5", base64.StdEncoding.EncodeToString(sum[:]))
		req.Header.Set("Content-Type", "application/xml")
	}
	now := time.Now
	if h.Now != nil {
		now = h.Now
	}
	signV4(req, body, cr, region, "s3", now())
	c := h.Client
	if c == nil {
		c = &http.Client{Timeout: 30 * time.Second}
	}
	resp, err := c.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	out, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode/100 != 2 {
		return nil, s3Error(out, resp.StatusCode)
	}
	return out, nil
}

// errNoTagSet is S3's answer for a bucket without tags.
var errNoTagSet = errors.New("the bucket has no tags")

func s3Error(body []byte, status int) error {
	var x struct {
		Code    string `xml:"Code"`
		Message string `xml:"Message"`
	}
	_ = xml.Unmarshal(body, &x)
	switch x.Code {
	case "NoSuchBucket":
		return ErrNoBucket
	case "NoSuchTagSet":
		return errNoTagSet
	case "AccessDenied":
		return fmt.Errorf("%w: %s", ErrDenied, x.Message)
	case "":
		return fmt.Errorf("AWS S3 answered %d", status)
	}
	return fmt.Errorf("AWS S3 %s: %s", x.Code, x.Message)
}

type xmlTag struct {
	Key   string `xml:"Key"`
	Value string `xml:"Value"`
}

// BucketTags reads GetBucketTagging.
func (h *HTTPCloud) BucketTags(ctx context.Context, cr Credentials, region, bucket string) (map[string]string, error) {
	out, err := h.s3do(ctx, cr, region, http.MethodGet, bucket, url.Values{"tagging": {""}}, nil)
	if errors.Is(err, errNoTagSet) {
		return map[string]string{}, nil
	}
	if err != nil {
		return nil, err
	}
	var r struct {
		Tags []xmlTag `xml:"TagSet>Tag"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return nil, err
	}
	tags := map[string]string{}
	for _, t := range r.Tags {
		tags[t.Key] = t.Value
	}
	return tags, nil
}

// CreateBucket makes a private bucket in the region. New buckets block public access and encrypt by default.
func (h *HTTPCloud) CreateBucket(ctx context.Context, cr Credentials, region, bucket string) error {
	var body []byte
	if region != "us-east-1" {
		body = []byte(`<CreateBucketConfiguration xmlns="` + addresses.S3XMLNamespace + `"><LocationConstraint>` + region + `</LocationConstraint></CreateBucketConfiguration>`)
	}
	_, err := h.s3do(ctx, cr, region, http.MethodPut, bucket, nil, body)
	return err
}

// TagBucket calls PutBucketTagging.
func (h *HTTPCloud) TagBucket(ctx context.Context, cr Credentials, region, bucket string, tags map[string]string) error {
	var x struct {
		XMLName xml.Name `xml:"Tagging"`
		Tags    []xmlTag `xml:"TagSet>Tag"`
	}
	for k, v := range tags {
		x.Tags = append(x.Tags, xmlTag{Key: k, Value: v})
	}
	body, err := xml.Marshal(x)
	if err != nil {
		return err
	}
	_, err = h.s3do(ctx, cr, region, http.MethodPut, bucket, url.Values{"tagging": {""}}, body)
	return err
}

// SetLifecycle calls PutBucketLifecycleConfiguration.
func (h *HTTPCloud) SetLifecycle(ctx context.Context, cr Credentials, region, bucket string, expireDays int) error {
	body := []byte(fmt.Sprintf(`<LifecycleConfiguration xmlns="%s"><Rule><ID>crsp-cache</ID><Filter><Prefix></Prefix></Filter><Status>Enabled</Status>`+
		`<Expiration><Days>%d</Days></Expiration><AbortIncompleteMultipartUpload><DaysAfterInitiation>7</DaysAfterInitiation></AbortIncompleteMultipartUpload></Rule></LifecycleConfiguration>`, addresses.S3XMLNamespace, expireDays))
	_, err := h.s3do(ctx, cr, region, http.MethodPut, bucket, url.Values{"lifecycle": {""}}, body)
	return err
}

// ListObjects calls ListObjectsV2.
func (h *HTTPCloud) ListObjects(ctx context.Context, cr Credentials, region, bucket, token string) ([]S3Object, string, error) {
	q := url.Values{"list-type": {"2"}}
	if token != "" {
		q.Set("continuation-token", token)
	}
	out, err := h.s3do(ctx, cr, region, http.MethodGet, bucket, q, nil)
	if err != nil {
		return nil, "", err
	}
	var r struct {
		Items []struct {
			Key      string `xml:"Key"`
			Size     int64  `xml:"Size"`
			Modified string `xml:"LastModified"`
		} `xml:"Contents"`
		Next string `xml:"NextContinuationToken"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return nil, "", err
	}
	objs := make([]S3Object, 0, len(r.Items))
	for _, it := range r.Items {
		o := S3Object{Key: it.Key, Size: it.Size}
		o.Modified, _ = time.Parse(time.RFC3339, it.Modified)
		objs = append(objs, o)
	}
	return objs, r.Next, nil
}

// DeleteObjects calls the multi-object delete and reports the first file S3 did not delete.
func (h *HTTPCloud) DeleteObjects(ctx context.Context, cr Credentials, region, bucket string, keys []string) error {
	type obj struct {
		Key string `xml:"Key"`
	}
	x := struct {
		XMLName xml.Name `xml:"Delete"`
		Quiet   bool     `xml:"Quiet"`
		Objects []obj    `xml:"Object"`
	}{Quiet: true}
	for _, k := range keys {
		x.Objects = append(x.Objects, obj{Key: k})
	}
	body, err := xml.Marshal(x)
	if err != nil {
		return err
	}
	out, err := h.s3do(ctx, cr, region, http.MethodPost, bucket, url.Values{"delete": {""}}, body)
	if err != nil {
		return err
	}
	var r struct {
		Errors []struct {
			Code    string `xml:"Code"`
			Message string `xml:"Message"`
		} `xml:"Error"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return err
	}
	if len(r.Errors) > 0 {
		return fmt.Errorf("AWS S3 did not delete %d files: %s %s", len(r.Errors), r.Errors[0].Code, r.Errors[0].Message)
	}
	return nil
}

// DeleteBucket deletes the empty bucket.
func (h *HTTPCloud) DeleteBucket(ctx context.Context, cr Credentials, region, bucket string) error {
	_, err := h.s3do(ctx, cr, region, http.MethodDelete, bucket, nil, nil)
	return err
}
