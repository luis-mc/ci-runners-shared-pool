// CRSP724 WP0: the placeholder of a screen another package builds. It has the page's one heading and one line that says
// the page is being ported; the package that owns the file replaces it. No screen of a release ships as a stub.
import { Empty, Page, PageHeader } from '@crsp/ui';

export function StubPage({ title, lead }: { title: string; lead?: string }) {
  return (
    <Page>
      <PageHeader title={title} {...(lead ? { lead } : {})} />
      <Empty title="This page is being moved into the new layout." />
    </Page>
  );
}
