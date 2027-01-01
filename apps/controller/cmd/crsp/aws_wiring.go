package main

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// newAwsService builds the one AWS connection (CRSP881): the keys and the connection document live in the secret
// store, the credentials come from IAM Roles Anywhere and stay in memory, and the calls go to AWS only while the
// owner has connected it. It makes no call at start. The sweep that ends leftover instances is started with the cloud
// machine (CRSP883), which knows which instances are wanted.
func newAwsService(ctx context.Context, sec secrets.Store, version string) (*aws.Service, error) {
	st := &aws.Store{Secrets: sec}
	id, err := st.ControllerID(ctx)
	if err != nil {
		return nil, err
	}
	cloud := &aws.HTTPCloud{}
	return &aws.Service{
		Store: st, ControllerID: id, Version: version,
		Deps: aws.Deps{Creds: &aws.CachedSource{Inner: &aws.RolesAnywhere{Store: st}}, STS: cloud, EC2: cloud},
	}, nil
}
