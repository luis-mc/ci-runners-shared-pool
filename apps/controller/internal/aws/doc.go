// Package aws is the controller's one AWS connection (aws-overflow R5.10 to
// R5.55, decision 0010; CRSP881).
//
// Everything that reaches AWS goes through the small interfaces in cloud.go
// (CredentialSource, STS, EC2). The real adapter is awshttp.go; every test uses
// the fake in fake.go, so no test makes an AWS call. No credential, key or
// account id is written in this package: the keys and the connection document
// live only in the secret store (store.go), and a session credential lives only
// in memory (credential.go).
package aws
