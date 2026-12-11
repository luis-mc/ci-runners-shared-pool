// A layout for tests only (CRSP467): its own root class, and its own default theme. It is never in
// `LAYOUTS`; a test passes it to `resolveLook`, `applyLayoutRoot` or `LayoutProvider` to prove the contract.
import type { LayoutInfo, LayoutPreviewProps } from '../registry';

function TestPreview({ mode }: LayoutPreviewProps) {
  return <span data-test-preview={mode} />;
}

export const TEST_LAYOUT: LayoutInfo = {
  slug: 'sheet',
  rootClass: 'layout-test',
  theme: 'nord',
  Preview: TestPreview,
};
