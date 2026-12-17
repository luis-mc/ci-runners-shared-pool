// The guided fix of "The App needs the new Actions permission on OWNER" (OPS124). The one fix of this problem is two
// places on GitHub, so the Fix opens this dialog: step 1 the App's permissions page, step 2 the installation page, step 3
// "check again". The two pages come from GET /github/grant (github-integration R5.86: the `ask` and `accept` steps carry
// their `url`, built by the controller from the App slug, the owner type and the installation id), so the page holds no
// GitHub address of its own. Check again runs this one check, then reads the grant to say which step GitHub still shows
// open. The page passes data; busy and disabled states come from the shared parts.
import {
  Dialog,
  ExternalButton,
  Facts,
  Message,
  Stack,
  Status,
  Text,
  githubPage,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { errorText, unwrap, useClient } from '../../api/api';
import { DOCTOR_WORDS as W } from './doctorWords';
import type { Finding } from './fixClient';

/** The permission this fix is about, by GitHub's name and level (the grant takes `name:level`). */
export const ACTIONS_WRITE = 'actions:write';

/** True for the finding of the new Actions permission: the `github.app.permissions` check that lacks `actions` only. */
export const isAppActionsFinding = (f: Finding): boolean =>
  f.check === 'github.app.permissions' &&
  f.severity !== 'ok' &&
  f.title.startsWith('The App needs the new Actions permission');

type Outcome =
  | { kind: 'none' }
  | { kind: 'not_changed' }
  | { kind: 'not_accepted' }
  | { kind: 'passed' }
  | { kind: 'error'; why: string };

interface Pages {
  ask?: string | undefined;
  accept?: string | undefined;
}

export function AppPermissionFix({
  f,
  onClose,
  onCheck,
}: {
  f: Finding;
  onClose: () => void;
  /** Runs this one check again (the Doctor's scoped run) and reads the findings. */
  onCheck: (f: Finding) => Promise<unknown>;
}) {
  const client = useClient();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'none' });
  const [pages, setPages] = useState<Pages>({});
  const [asked, setAsked] = useState(false);
  const installationId = Number(f.subject.id);

  const readGrant = () =>
    unwrap(
      client.GET('/api/v1/github/grant', {
        params: {
          query: {
            permissions: ACTIONS_WRITE,
            ...(Number.isFinite(installationId) ? { installation_id: installationId } : {}),
          },
        },
      }),
    );

  // The two pages are read once, when the dialog opens; the check reads them again.
  useEffect(() => {
    let live = true;
    readGrant()
      .then((g) => {
        if (live)
          setPages({
            ask: g.steps.find((s) => s.id === 'ask')?.url,
            accept: g.steps.find((s) => s.id === 'accept')?.url,
          });
      })
      .catch((e) => live && setOutcome({ kind: 'error', why: errorText(e) }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const check = async () => {
    setBusy(true);
    setAsked(true);
    try {
      await onCheck(f);
      const g = await readGrant();
      const ask = g.steps.find((s) => s.id === 'ask');
      const accept = g.steps.find((s) => s.id === 'accept');
      setPages({ ask: ask?.url, accept: accept?.url });
      if (g.ready) {
        setOutcome({ kind: 'passed' });
      } else if (ask && !ask.done) {
        setOutcome({ kind: 'not_changed' });
      } else {
        setOutcome({ kind: 'not_accepted' });
      }
    } catch (e) {
      setOutcome({ kind: 'error', why: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const passed = outcome.kind === 'passed';
  const step = (n: 1 | 2): ReactStatus => {
    if (!asked || outcome.kind === 'error' || outcome.kind === 'none') return undefined;
    const done =
      passed || (n === 1 ? outcome.kind === 'not_accepted' : false);
    return { kind: done ? 'ok' : 'failed', word: done ? W.permDone : W.permMissing };
  };
  const s1 = step(1);
  const s2 = step(2);
  const askHref = githubPage(pages.ask);
  const acceptHref = githubPage(pages.accept);

  return (
    <Dialog
      title={W.permTitle}
      onClose={onClose}
      cancelLabel={W.permClose}
      {...(passed
        ? {}
        : {
            primary: {
              label: W.checkAgain,
              busyLabel: W.checking,
              busy,
              onPress: () => void check(),
            },
          })}
    >
      <Stack gap="tight">
        <Text>{W.permLead(f.subject.name)}</Text>
        <Facts
          items={[
            {
              name: W.permStep1,
              value: (
                <Stack gap="tight">
                  {s1 ? <Status kind={s1.kind} word={s1.word} /> : null}
                  <Text>{W.permStep1Text}</Text>
                  {askHref ? (
                    <ExternalButton href={askHref}>{W.permStep1Button}</ExternalButton>
                  ) : null}
                  <Text tone="muted">{W.permNewTab}</Text>
                </Stack>
              ),
            },
            {
              name: W.permStep2,
              value: (
                <Stack gap="tight">
                  {s2 ? <Status kind={s2.kind} word={s2.word} /> : null}
                  <Text>{W.permStep2Text}</Text>
                  {acceptHref ? (
                    <ExternalButton href={acceptHref}>{W.permStep2Button}</ExternalButton>
                  ) : null}
                  <Text tone="muted">{W.permNewTab}</Text>
                </Stack>
              ),
            },
            { name: W.permStep3, value: <Text>{W.permStep3Text}</Text> },
          ]}
        />
        {outcome.kind === 'not_changed' ? (
          <Message tone="problem">{W.permNotChanged}</Message>
        ) : null}
        {outcome.kind === 'not_accepted' ? (
          <Message tone="problem">{W.permNotAccepted}</Message>
        ) : null}
        {outcome.kind === 'passed' ? <Message tone="done">{W.permPassed}</Message> : null}
        {outcome.kind === 'error' ? (
          <Message tone="problem">{W.permCheckFailed(outcome.why)}</Message>
        ) : null}
      </Stack>
    </Dialog>
  );
}

type ReactStatus = { kind: 'ok' | 'failed'; word: string } | undefined;
