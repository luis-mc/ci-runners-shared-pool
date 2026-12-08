# LOOK232 report

Bug: run/job pages sent a signed-in user to /sign-in. GET /api/v1/jobs/{id}/log answered 401 unauthenticated because joblog read the grant with repos.System (UserID 0), and repos.Grant's auth.Require refused it.

Steps
1. Server: repos.Service.GrantState (no principal); Grant = Require + GrantState; joblog uses GrantState. [done]
2. Server: GetJobLog maps a service ErrUnauthenticated / session-expired to 500 with a logged error. [done]
3. Client: api.tsx re-checks /api/v1/me once before signing out on a 401 from another call. [pending]
4. Docs note, remove docs/work, gate. [pending]
