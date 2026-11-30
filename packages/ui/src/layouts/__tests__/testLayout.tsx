// A layout for tests only (CRSP467): its own root class, its own default theme and its own Frame. It is never in
// `LAYOUTS`; a test passes it to `resolveLook`, `applyLayoutRoot` or `LayoutProvider` to prove the contract.
import type { LayoutInfo, LayoutPreviewProps } from '../registry';
import type { FrameProps } from '../../components/Shell';

export function TestFrame({ header, menu, banner, strip, hints, children }: FrameProps) {
  return (
    <div className="layout-test-frame" data-test-frame>
      {header}
      {menu}
      {banner}
      {strip}
      <main id="main">{children}</main>
      {hints}
    </div>
  );
}

function TestPreview({ mode }: LayoutPreviewProps) {
  return <span data-test-preview={mode} />;
}

export const TEST_LAYOUT: LayoutInfo = {
  slug: 'classic',
  rootClass: 'layout-test',
  theme: 'nord',
  Frame: TestFrame,
  Preview: TestPreview,
};
