// Component 118: freshness line (LOOK149, prototype `parts.tsx` Freshness). How fresh the screen is and who told crsp:
// the runner at once, GitHub a few seconds later. A live dot, then one sentence with the time of the last change.
export type FreshnessSource = 'runner' | 'github';

export const FRESHNESS_WORDS: Record<FreshnessSource, string> = {
  runner: 'from the runner (GitHub confirms in a few seconds)',
  github: 'confirmed by GitHub',
};

export function Freshness({ at, by }: { at: string; by: FreshnessSource }) {
  return (
    <p className="ds-fresh" aria-live="polite">
      <span className="ds-fresh__dot" aria-hidden="true">
        ●
      </span>{' '}
      Live. Last change {at}, {FRESHNESS_WORDS[by]}.
    </p>
  );
}
