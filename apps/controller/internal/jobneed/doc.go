// Package jobneed reads what one job asks for from its workflow file (D778,
// LOOK444): the images of its `services:` block and the `uses:` references of
// its steps. The workflow is read at the head commit of the job's run, so the
// need is the one the job really has. A matrix job and a job of a reusable
// workflow map to the union of the jobs they expand to.
//
// The need then travels with the runner request: JobRunner, RunnerSpec, the
// agent link and the container start, where jobsvc.PlanFor turns the images
// into services and caches.KindsFor turns the references into cache kinds.
package jobneed
