// Setup > Pool configuration > GitHub App tab (LOOK192, prototype `GithubScreen`; LOOK329 made it a tab; D597): the App, the
// repositories it sees, the webhooks, the permissions, the people, the CLI tokens and the App key as open panes, with no
// second tab row. The pool name and its rename are in the Pool tab only. The page draws its body; the frame of the tabs
// (PoolServiceFrame) gives the title and the tab row.
import { Text } from '@crsp/ui';
import { later } from '../lazy';

const Body = later(
  () => import('../settings/SettingsScreens').then((m) => m.GithubTabBody),
  { loading: 'Loading' },
);

export function GithubPage() {
  return (
    <>
      <Text tone="muted">
        The crsp App, whether its webhooks deliver, and who may sign in.
      </Text>
      <Body />
    </>
  );
}
