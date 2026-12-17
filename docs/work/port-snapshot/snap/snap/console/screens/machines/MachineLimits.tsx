// Limits of a machine (LOOK185, LOOK334, LOOK413): the constants of the hook wait and the CPU cap. LOOK413 (D771) moved the pause to the one
// pause control of the Overview, and the hook wait and the CPU cap to Advanced, where each saves at once.

/** The longest the job-started hook holds a job: the cap of scheduling R5.75. */
export const HOOK_WAIT_MAX = 2;
export const CAPS = [25, 50, 75, 100] as const;

