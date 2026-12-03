// CRSP494 (web-console R6.14): a layout other than Terminal loads on demand. Its Frame and Preview are one chunk of
// their own (the layout folder's index), fetched the first time the layout is drawn, so the first JavaScript carries
// Terminal only. While the chunk loads, the Frame draws Terminal's frame around the same page, so the screen is
// usable and never blank; the Preview keeps the picture's 120 by 80 box, so the picker does not jump.
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import type { FrameProps } from '../components/Shell';
import { Frame as TerminalFrame } from './current/Frame';
import type {
  LayoutInfo,
  LayoutPreviewProps,
  LayoutSlug,
  ScreenKey,
  ScreenTemplates,
} from './registry';

/** What a layout chunk gives: its window and its picture. */
export interface LayoutParts {
  readonly Frame: ComponentType<FrameProps>;
  readonly Preview: ComponentType<LayoutPreviewProps>;
  /** The screens the layout arranges its own way (CRSP508); see `LayoutInfo.screens`. */
  readonly screens?: ScreenTemplates | undefined;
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
  options: {
    readonly numberKeys?: boolean;
    /** The routes the chunk arranges its own way (`LayoutInfo.screens`). */
    readonly screens?: readonly ScreenKey[];
    /** The jobs list opens as one row per job (the `listsJobs` seam of `screens/jobs.ts`; known before the chunk). */
    readonly listsJobs?: boolean;
    readonly statTile?: LayoutInfo['statTile'];
    readonly headerNeeds?: boolean;
    readonly jobsView?: boolean;
    readonly jobsFirst?: boolean;
    readonly jobsBoard?: boolean;
  } = {},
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
  // CRSP508: a screen the chunk arranges its own way. Until the chunk arrives the console's own page shows (`children`);
  // a chunk without an entry for a key it named also shows the console's own page.
  let screens: ScreenTemplates | undefined;
  for (const key of options.screens ?? []) {
    type P = { readonly children?: ReactNode };
    const Lazy = lazy(() =>
      once().then((p) => ({
        default:
          (p.screens?.[key] as ComponentType<P> | undefined) ?? ((q: P) => q.children),
      })),
    );
    const Screen = function LayoutScreen(props: P) {
      return (
        <Suspense fallback={props.children}>
          <Lazy {...props} />
        </Suspense>
      );
    };
    screens = {
      ...screens,
      [key]:
        key === 'jobs' && options.listsJobs
          ? Object.assign(Screen, { listsJobs: true })
          : Screen,
    };
  }
  return {
    slug,
    rootClass: `layout-${slug}`,
    // `<slug>-default`, as `defaultThemeAlias` says; written here so this file imports only types from the registry.
    theme: `${slug}-default`,
    Frame,
    Preview,
    ...(options.numberKeys ? { numberKeys: true } : {}),
    ...(screens ? { screens } : {}),
    ...(options.statTile ? { statTile: options.statTile } : {}),
    ...(options.headerNeeds ? { headerNeeds: true } : {}),
    ...(options.jobsView ? { jobsView: true } : {}),
    ...(options.jobsFirst ? { jobsFirst: true } : {}),
    ...(options.jobsBoard ? { jobsBoard: true } : {}),
    load: once,
  };
}
