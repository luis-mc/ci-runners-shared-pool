// LOOK90: Classic arranges the jobs and run routes; no other layout gets the per-job list seam.
import { describe, expect, it } from 'vitest';
import { LAYOUTS } from './registry';

describe('Classic screens (LOOK90)', () => {
  const by = (slug: string) => LAYOUTS.find((l) => l.slug === slug);

  it('arranges jobs and run, and its jobs template asks for one row per job', () => {
    const screens = by('classic')?.screens;
    expect(screens?.jobs).toBeDefined();
    expect(screens?.run).toBeDefined();
    expect((screens?.jobs as { listsJobs?: boolean }).listsJobs).toBe(true);
  });

  it('leaves every other layout on the list of runs', () => {
    for (const l of LAYOUTS.filter((x) => x.slug !== 'classic'))
      expect(
        (l.screens?.jobs as { listsJobs?: boolean } | undefined)?.listsJobs,
      ).not.toBe(true);
  });
});
