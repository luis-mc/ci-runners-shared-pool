// The app version at the top right of the top bar (CRSP708): `v{version}`, a link to Settings > Updates, where the whole
// update lives. The banner below the bar shows a version that waits for a yes and a failed update.
import { TextLink } from '@crsp/ui';

export const VERSION_LINK_WORDS = {
  label: (v: string) => `v${v}`,
} as const;

export function VersionLink({ version }: { version: string | undefined }) {
  if (!version) return null;
  return <TextLink to="/settings/updates">{VERSION_LINK_WORDS.label(version)}</TextLink>;
}
