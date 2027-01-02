// Limits of a machine (LOOK185, LOOK430): the constants of the hook wait and the CPU cap; the Advanced rows of the machine page use them.

/** The longest the job-started hook holds a job: the cap of scheduling R5.75. */
export const HOOK_WAIT_MAX = 2;
export const CAPS = [25, 50, 75, 100] as const;
