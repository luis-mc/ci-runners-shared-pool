// CRSP494 (web-console R6.14): a layout other than Terminal loads on demand. Its Frame and Preview are one chunk of
// their own (the layout folder's index), fetched the first time the layout is drawn, so the first JavaScript carries
// Terminal only. While the chunk loads, the Frame draws Terminal's frame around the same page, so the screen is
// usable and never blank; the Preview keeps the picture's 120 by 80 box, so the picker does not jump.
import { lazy, Suspense, type ComponentType } from 'react';
import type { FrameProps } from '../components/Shell';
import { Frame as TerminalFrame } from './current/Frame';
import type { LayoutInfo, LayoutPreviewProps, LayoutSlug } from './registry';

/** What a layout chunk gives: its window and its picture. */
export interface LayoutParts {
  readonly Frame: ComponentType<FrameProps>;
  readonly Preview: ComponentType<LayoutPreviewProps>;
}

/** The empty picture box of a Preview whose chunk is still on its way. */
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

/**
 * The registry entry of `slug`: root class `layout-<slug>`, theme `<slug>-default`, and a Frame and Preview that come
 * from `load` (a dynamic import of the layout's folder). The import runs once; the Frame and the Preview share it.
 * `load` is kept on the entry so a caller can start it early.
 */
export function lazyLayout(
  slug: LayoutSlug,
  load: () => Promise<LayoutParts>,
  options: { readonly numberKeys?: boolean } = {},
): LayoutInfo & { readonly load: () => Promise<LayoutParts> } {
  let parts: Promise<LayoutParts> | undefined;
  const once = () => (parts ??= load());
  const LazyFrame = lazy(() => once().then((p) => ({ default: p.Frame })));
  const LazyPreview = lazy(() => once().then((p) => ({ default: p.Preview })));
  function Frame(props: FrameProps) {
    return (
      <Suspense fallback={<TerminalFrame {...props} />}>
        <LazyFrame {...props} />
      </Suspense>
    );
  }
  function Preview(props: LayoutPreviewProps) {
    return (
      <Suspense fallback={<PreviewBox />}>
        <LazyPreview {...props} />
      </Suspense>
    );
  }
  return {
    slug,
    rootClass: `layout-${slug}`,
    // `<slug>-default`, as `defaultThemeAlias` says; written here so this file imports only types from the registry.
    theme: `${slug}-default`,
    Frame,
    Preview,
    ...(options.numberKeys ? { numberKeys: true } : {}),
    load: once,
  };
}
