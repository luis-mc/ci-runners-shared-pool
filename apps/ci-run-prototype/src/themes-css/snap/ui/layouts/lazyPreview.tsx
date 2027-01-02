// A layout's Preview (the picker's small picture) loads the first time the picker draws it (CRSP494, R6.14): the first
// JavaScript carries Terminal's only. Until it arrives the picture box keeps its 120 by 80 size, so the picker does not jump.
import { lazy, Suspense, type ComponentType } from 'react';
import type { LayoutPreviewProps } from './registry';

/** The empty picture box of a Preview whose chunk is still on its way (120 by 80, so the picker does not jump). */
function PreviewBox() {
  return (
    <svg
      viewBox="0 0 120 80"
      width="100%"
      aria-hidden="true"
      data-layout-preview="loading"
    />
  );
}

/** A layout's Preview, loaded the first time the picker draws it (R6.14); the first JavaScript carries Terminal's only. */
export function lazyPreview(
  load: () => Promise<ComponentType<LayoutPreviewProps>>,
): ComponentType<LayoutPreviewProps> {
  const Lazy = lazy(() => load().then((component) => ({ default: component })));
  return function LayoutPreview(props: LayoutPreviewProps) {
    return (
      <Suspense fallback={<PreviewBox />}>
        <Lazy {...props} />
      </Suspense>
    );
  };
}
