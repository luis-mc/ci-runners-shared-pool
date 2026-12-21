// The guided fix of "The App needs the new Actions permission on OWNER" (OPS124). The one fix of this problem is two
// places on GitHub, so the Fix opens this dialog: step 1 the App's permissions page, step 2 the installation page, step 3
// "check again". The two pages come from GET /github/grant (github-integration R5.86: the `ask` and `accept` steps carry
// their `url`, built by the controller from the App slug, the owner type and the installation id), so the page holds no
// GitHub address of its own. Check again runs this one check, then reads the grant to say which step GitHub still shows
// open. The page passes data; busy and disabled states come from the shared parts.
import {
  Button,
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

/** How often crsp asks GitHub while it waits for the permission (LOOK493). */
export const PERM_POLL_MS = 3000;
/** How long "done" shows before the issue is read again and its row goes. */
const PERM_DONE_MS = 2500;

interface Pages {
  ask?: string | undefined;
  accept?: string | undefined;
}

/** Where the wait is: 1 = the App page still lacks the permission, 2 = the installation has not accepted it, 3 = done. */
export type PermStep = 1 | 2 | 3;

export interface AppPermission {
  /** The finding being waited on, none when nobody started the fix. */
  target: Finding | null;
  step: PermStep | undefined;
  open: boolean;
  checking: boolean;
  error: string | undefined;
  pages: Pages;
  start: (f: Finding) => void;
  show: () => void;
  hide: () => void;
  checkNow: () => void;
}

/**
 * The state of the guided fix (LOOK493): pressing the row's button opens the two steps AND starts the wait. crsp asks GitHub
 * by itself every few seconds (`GET /github/grant`), says which step it still sees open, shows done when GitHub has both, and then
 * reads the issue again. Closing the dialog keeps the wait: the row says what it waits on. Nothing needs a press to check.
 */
export function useAppPermission(onCheck: (f: Finding) => Promise<unknown>): AppPermission {
  const client = useClient();
  const [target, setTarget] = useState<Finding | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<PermStep | undefined>(undefined);
  const [pages, setPages] = useState<Pages>({});
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [tick, setTick] = useState(0);
  const installationId = Number(target?.subject.id);

  useEffect(() => {
    if (!target || step === 3) return;
    let live = true;
    const ask = async () => {
      setChecking(true);
      try {
        const g = await unwrap(
          client.GET('/api/v1/github/grant', {
            params: {
              query: {
                permissions: ACTIONS_WRITE,
                ...(Number.isFinite(installationId) ? { installation_id: installationId } : {}),
              },
            },
          }),
        );
        if (!live) return;
        const a = g.steps.find((x) => x.id === 'ask');
        setPages({ ask: a?.url, accept: g.steps.find((x) => x.id === 'accept')?.url });
        setError(undefined);
        setStep(g.ready ? 3 : a && !a.done ? 1 : 2);
      } catch (e) {
        if (live) setError(errorText(e));
      } finally {
        if (live) setChecking(false);
      }
    };
    void ask();
    const timer = setInterval(() => void ask(), PERM_POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, step === 3, tick]);

  // GitHub has both: show done, then run the doctor's check once so the issue leaves its list.
  useEffect(() => {
    if (step !== 3 || !target) return;
    const t = setTimeout(() => {
      void onCheck(target).finally(() => {
        setTarget(null);
        setStep(undefined);
        setOpen(false);
      });
    }, PERM_DONE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, target]);

  return {
    target,
    step,
    open,
    checking,
    error,
    pages,
    start: (f) => {
      setTarget((t) => t ?? f);
      setOpen(true);
    },
    show: () => setOpen(true),
    hide: () => setOpen(false),
    checkNow: () => setTick((n) => n + 1),
  };
}

type StepStatus = { kind: 'ok' | 'running' | 'waiting'; word: string };

/** The two steps and what crsp waits on (LOOK493). Closing it keeps the wait. */
export function AppPermissionFix({ p }: { p: AppPermission }) {
  const f = p.target;
  if (!f || !p.open) return null;
  const step = p.step ?? 1;
  const s1: StepStatus =
    step >= 2 ? { kind: 'ok', word: W.permDone } : { kind: 'running', word: W.permNow };
  const s2: StepStatus =
    step === 3
      ? { kind: 'ok', word: W.permDone }
      : step === 2
        ? { kind: 'running', word: W.permNow }
        : { kind: 'waiting', word: W.permLater };
  const askHref = githubPage(p.pages.ask);
  const acceptHref = githubPage(p.pages.accept);
  return (
    <Dialog title={W.permTitle} onClose={p.hide} cancelLabel={W.permClose}>
      <Stack gap="tight">
        <Text>{W.permLead(f.subject.name)}</Text>
        <Facts
          items={[
            {
              name: W.permStep1,
              value: (
                <Stack gap="tight">
                  <Status kind={s1.kind} word={s1.word} />
                  <Text>{W.permStep1Text}</Text>
                  {askHref ? <ExternalButton href={askHref}>{W.permStep1Button}</ExternalButton> : null}
                  <Text tone="muted">{W.permNewTab}</Text>
                </Stack>
              ),
            },
            {
              name: W.permStep2,
              value: (
                <Stack gap="tight">
                  <Status kind={s2.kind} word={s2.word} />
                  <Text>{W.permStep2Text}</Text>
                  {acceptHref ? (
                    <ExternalButton href={acceptHref}>{W.permStep2Button}</ExternalButton>
                  ) : null}
                  <Text tone="muted">{W.permNewTab}</Text>
                </Stack>
              ),
            },
          ]}
        />
        {step === 3 ? (
          <Message tone="done">{W.permPassed}</Message>
        ) : (
          <Stack gap="tight">
            <Status kind="running" word={W.permMissing} />
            <Text>{step === 1 ? W.permWaiting1 : W.permWaiting2}</Text>
            <Button busy={p.checking} busyLabel={W.permChecking} onPress={p.checkNow}>
              {W.checkNow}
            </Button>
          </Stack>
        )}
        {p.error ? <Message tone="problem">{W.permCheckFailed(p.error)}</Message> : null}
      </Stack>
    </Dialog>
  );
}
