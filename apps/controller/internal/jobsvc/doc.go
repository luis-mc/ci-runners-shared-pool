// Package jobsvc runs the services an image profile lists beside a job
// (runners R5.183): a database or cache on the job's network, with no host
// port, healthy before the job's steps run, removed when the job ends.
package jobsvc
