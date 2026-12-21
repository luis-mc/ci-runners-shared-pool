// Setup > Pool configuration > GitHub App tab (LOOK192, LOOK357 D597): the App, the repositories it sees, the webhooks, the
// permissions, the people, the CLI tokens and the App key as open panes, with no second tab row (compare 112: taken from the
// console). The page draws its body; the frame of the tabs (PoolServiceFrame) gives the title and the tab row.
import { Text } from '@snap/ui';
import { GithubTabBody } from './GithubMore';

export function GithubPage() {
  return (
    <>
      <Text tone="muted">
        The crsp App, whether its webhooks deliver, and who may sign in.
      </Text>
      <GithubTabBody />
    </>
  );
}
