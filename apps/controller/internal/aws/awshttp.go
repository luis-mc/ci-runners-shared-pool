package aws

import (
	"bytes"
	"context"
	"encoding/xml"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// HTTPCloud is the real adapter: STS and EC2 over the AWS Query API, signed with SigV4, using only the standard
// library. main builds it; no test does, except against a local httptest server (awshttp_test.go).
type HTTPCloud struct {
	Client *http.Client
	Now    func() time.Time
	// Endpoint overrides the service URL (for the local test server); %s is the service name, %s the region.
	Endpoint func(service, region string) string
}

var (
	_ STS = (*HTTPCloud)(nil)
	_ EC2 = (*HTTPCloud)(nil)
)

func (h *HTTPCloud) url(service, region string) string {
	if h.Endpoint != nil {
		return h.Endpoint(service, region)
	}
	return "https://" + service + "." + region + ".amazonaws.com/"
}

func (h *HTTPCloud) do(ctx context.Context, cr Credentials, region, service string, form url.Values) ([]byte, error) {
	body := []byte(form.Encode())
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, h.url(service, region), bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded; charset=utf-8")
	now := time.Now
	if h.Now != nil {
		now = h.Now
	}
	signV4(req, body, cr, region, service, now())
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
		return nil, awsError(out, resp.StatusCode)
	}
	return out, nil
}

type xmlErrors struct {
	Errors []struct {
		Code    string `xml:"Code"`
		Message string `xml:"Message"`
	} `xml:"Errors>Error"`
	Error struct {
		Code    string `xml:"Code"`
		Message string `xml:"Message"`
	} `xml:"Error"`
}

// awsError maps an AWS error answer to the sentinels of model.go, or to a plain error with AWS's own words.
func awsError(body []byte, status int) error {
	var x xmlErrors
	_ = xml.Unmarshal(body, &x)
	code, msg := x.Error.Code, x.Error.Message
	if len(x.Errors) > 0 {
		code, msg = x.Errors[0].Code, x.Errors[0].Message
	}
	switch code {
	case "DryRunOperation":
		return ErrDryRunOK
	case "UnauthorizedOperation", "AccessDenied", "AccessDeniedException":
		return fmt.Errorf("%w: %s", ErrDenied, msg)
	}
	if code == "" {
		return fmt.Errorf("AWS answered %d", status)
	}
	return fmt.Errorf("AWS %s: %s", code, msg)
}

// CallerIdentity calls STS GetCallerIdentity.
func (h *HTTPCloud) CallerIdentity(ctx context.Context, cr Credentials, region string) (Identity, error) {
	out, err := h.do(ctx, cr, region, "sts", url.Values{"Action": {"GetCallerIdentity"}, "Version": {"2011-06-15"}})
	if err != nil {
		return Identity{}, err
	}
	var r struct {
		Account string `xml:"GetCallerIdentityResult>Account"`
		Arn     string `xml:"GetCallerIdentityResult>Arn"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return Identity{}, err
	}
	return Identity{Account: r.Account, ARN: r.Arn}, nil
}

type xmlInstance struct {
	ID    string `xml:"instanceId"`
	Type  string `xml:"instanceType"`
	State string `xml:"instanceState>name"`
	Start string `xml:"launchTime"`
	Tags  []struct {
		K string `xml:"key"`
		V string `xml:"value"`
	} `xml:"tagSet>item"`
}

func (x xmlInstance) toInstance() Instance {
	in := Instance{ID: x.ID, Type: x.Type, State: x.State, Tags: map[string]string{}}
	for _, t := range x.Tags {
		in.Tags[t.K] = t.V
	}
	in.Started, _ = time.Parse(time.RFC3339, x.Start)
	return in
}

// Instances lists the instances that carry this controller's tag.
func (h *HTTPCloud) Instances(ctx context.Context, cr Credentials, region, controllerID string) ([]Instance, error) {
	out, err := h.do(ctx, cr, region, "ec2", url.Values{
		"Action": {"DescribeInstances"}, "Version": {"2016-11-15"},
		"Filter.1.Name": {"tag:" + TagController}, "Filter.1.Value.1": {controllerID},
	})
	if err != nil {
		return nil, err
	}
	var r struct {
		Items []xmlInstance `xml:"reservationSet>item>instancesSet>item"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return nil, err
	}
	res := make([]Instance, 0, len(r.Items))
	for _, x := range r.Items {
		res = append(res, x.toInstance())
	}
	return res, nil
}

// Launch calls RunInstances for one instance, shutdown behaviour terminate, tagged on launch. UserData is base64.
func (h *HTTPCloud) Launch(ctx context.Context, cr Credentials, spec LaunchSpec) (Instance, error) {
	f := url.Values{
		"Action": {"RunInstances"}, "Version": {"2016-11-15"},
		"ImageId": {spec.Image}, "InstanceType": {spec.Type}, "MinCount": {"1"}, "MaxCount": {"1"},
		"InstanceInitiatedShutdownBehavior": {"terminate"},
		"TagSpecification.1.ResourceType":   {"instance"},
	}
	if spec.DryRun {
		f.Set("DryRun", "true")
	}
	if spec.UserData != "" {
		f.Set("UserData", spec.UserData)
	}
	i := 0
	for k, v := range spec.Tags {
		i++
		f.Set("TagSpecification.1.Tag."+strconv.Itoa(i)+".Key", k)
		f.Set("TagSpecification.1.Tag."+strconv.Itoa(i)+".Value", v)
	}
	if len(spec.Tags) == 0 {
		f.Del("TagSpecification.1.ResourceType")
	}
	out, err := h.do(ctx, cr, spec.Region, "ec2", f)
	if err != nil {
		return Instance{}, err
	}
	var r struct {
		Items []xmlInstance `xml:"instancesSet>item"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return Instance{}, err
	}
	if len(r.Items) == 0 {
		return Instance{}, fmt.Errorf("AWS started no instance")
	}
	in := r.Items[0].toInstance()
	in.Tags = spec.Tags
	return in, nil
}

// Terminate calls TerminateInstances.
func (h *HTTPCloud) Terminate(ctx context.Context, cr Credentials, region string, ids []string, dryRun bool) error {
	f := url.Values{"Action": {"TerminateInstances"}, "Version": {"2016-11-15"}}
	for i, id := range ids {
		f.Set("InstanceId."+strconv.Itoa(i+1), id)
	}
	if dryRun {
		f.Set("DryRun", "true")
	}
	_, err := h.do(ctx, cr, region, "ec2", f)
	if err != nil && strings.Contains(err.Error(), "InvalidInstanceID") && dryRun {
		return ErrDryRunOK // the id of the check does not exist; the role was not refused, which is what the check asks
	}
	return err
}

// LatestImage reads the Amazon Linux 2023 images of an architecture and returns the newest one (DescribeImages is in
// the role's read list).
func (h *HTTPCloud) LatestImage(ctx context.Context, cr Credentials, region, arch string) (string, error) {
	ec2arch := "x86_64"
	if arch == "arm64" {
		ec2arch = "arm64"
	}
	out, err := h.do(ctx, cr, region, "ec2", url.Values{
		"Action": {"DescribeImages"}, "Version": {"2016-11-15"},
		"Owner.1":       {"amazon"},
		"Filter.1.Name": {"name"}, "Filter.1.Value.1": {"al2023-ami-2023.*"},
		"Filter.2.Name": {"architecture"}, "Filter.2.Value.1": {ec2arch},
		"Filter.3.Name": {"state"}, "Filter.3.Value.1": {"available"},
	})
	if err != nil {
		return "", err
	}
	var r struct {
		Items []struct {
			ID      string `xml:"imageId"`
			Created string `xml:"creationDate"`
		} `xml:"imagesSet>item"`
	}
	if err := xml.Unmarshal(out, &r); err != nil {
		return "", err
	}
	best, bestAt := "", ""
	for _, it := range r.Items {
		if it.Created > bestAt { // RFC 3339 times of one zone sort as text
			best, bestAt = it.ID, it.Created
		}
	}
	if best == "" {
		return "", fmt.Errorf("no Amazon Linux image for %s in %s", arch, region)
	}
	return best, nil
}
