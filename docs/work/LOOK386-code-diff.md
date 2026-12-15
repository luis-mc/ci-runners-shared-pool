# LOOK386 code diff (apply with git apply after stripping this fence)
```diff
diff --git a/apps/controller-console/src/screens/crsp/setup/machines/MachinesPage.tsx b/apps/controller-console/src/screens/crsp/setup/machines/MachinesPage.tsx
index 7233bc3a..ac0666de 100644
--- a/apps/controller-console/src/screens/crsp/setup/machines/MachinesPage.tsx
+++ b/apps/controller-console/src/screens/crsp/setup/machines/MachinesPage.tsx
@@ -3,7 +3,8 @@
 // filter row (System chips, Size, Type, count) and one table of every machine, problems first: Status, Machine, System,
 // Version, Last seen and its runners (LOOK336, LOOK339: no Disk used). LOOK331: the filters sit in the Pool views' frame (ViewFrame). LOOK327 (owner): no live line, no Slots busy,
 // CPU or Memory column, no busy or idle word; Setup is the pool's management, the Pool section shows what runs. The bottom bar holds
-// Agent installers and Add a machine. Pause, Resume and Remove are on the machine's own page (the row ticks are gone).
+// Add a machine, and Add this PC to the pool when the controller's own PC is out of the pool (D681); the agent installers
+// show only as a notice when one is missing (D682). Pause, Resume and Remove are on the machine's own page (the row ticks are gone).
 import {
   ActionBar,
   Button,
@@ -47,15 +48,13 @@ import {
 import { FRAME_WORDS } from '../../common/listParts';
 import { PageTabs, usePageTab, type PageTab } from '../../common/pageTabs';
 import { WORDS } from '../../common/words';
+import { AgentInstallersNotice } from '../../../settings/installerStatus';
 import { MachineDefaults } from './MachineDefaults';
 import { MachineIssues, machineIssues } from './MachineIssues';
 
 type Runner = Schemas['Runner'];
 type Machine = Schemas['Machine'];
 
-/** Where the agent installers are (Settings keeps the page). */
-const INSTALLERS_PATH = '/settings/agent-installers';
-
 const GIB = 2 ** 30;
 type Size = 'small' | 'medium' | 'large';
 /** The memory classes of a machine, as the prototype's Size filter (small under 16 GB, large from 64 GB). */
@@ -129,6 +128,12 @@ export function MachinesPage() {
   const size = fv.size ?? '';
   const type = fv.type ?? '';
   const navigate = useNavigate();
+  // D681: when the controller's own PC left the pool, the bar offers it back (an older controller has no answer: no button).
+  const thisPcLoad = useLoad(
+    () => unwrap(client.GET('/api/v1/this-pc')).catch(() => undefined),
+    [client, v],
+  );
+  const thisPc = thisPcLoad.result.state === 'ready' ? thisPcLoad.result.data : undefined;
   const items = result.state === 'ready' ? result.data.items : [];
   const issues = machineIssues(
     findings.result.state === 'ready' ? findings.result.data.items : undefined,
@@ -270,6 +275,7 @@ export function MachinesPage() {
           ];
           return (
             <>
+              <AgentInstallersNotice />
               <ViewFrame
                 fullScreen={false}
                 title="All machines"
@@ -316,9 +322,15 @@ export function MachinesPage() {
                   </Button>
                 }
                 secondary={
-                  <Button onPress={() => void navigate(INSTALLERS_PATH)}>
-                    Agent installers
-                  </Button>
+                  thisPc && !thisPc.in_pool && thisPc.can_add ? (
+                    <Button
+                      disabled={!session.can('admin')}
+                      reason={session.whyNot('admin')}
+                      onPress={() => void navigate(MACHINE_ADD_PATH)}
+                    >
+                      Add this PC to the pool
+                    </Button>
+                  ) : undefined
                 }
               />
             </>
diff --git a/apps/controller-console/src/screens/machines/AddMachine.tsx b/apps/controller-console/src/screens/machines/AddMachine.tsx
index f0012081..da72566f 100644
--- a/apps/controller-console/src/screens/machines/AddMachine.tsx
+++ b/apps/controller-console/src/screens/machines/AddMachine.tsx
@@ -3,6 +3,7 @@
 // server: a stored join code that is still waiting with no live wait here reads Paused (UX-30).
 // When the controller's own PC is not in the pool, step 1 offers Add this PC first: one press, no system, code or
 // installer question; the controller's built-in agent joins by itself (CRSP496).
+import { AgentInstallersNotice } from '../settings/installerStatus';
 import { ReadyDoor, needsEngine } from '../dependencies/ReadyDoor';
 import {
   CodeBlock,
@@ -497,6 +498,7 @@ export function AddMachineWizard({ onDone }: Props) {
             choices={ways}
           />
         </FieldGrid>
+        {addingThisPc ? null : <AgentInstallersNotice />}
         {os === 'windows' && way !== 'installer' && way !== 'this-pc' ? (
           <Message tone="note">
             {usingSsh
diff --git a/apps/controller-console/src/screens/machines/ControllerPc.test.tsx b/apps/controller-console/src/screens/machines/ControllerPc.test.tsx
new file mode 100644
index 00000000..8ed49ccd
--- /dev/null
+++ b/apps/controller-console/src/screens/machines/ControllerPc.test.tsx
@@ -0,0 +1,120 @@
+// D681, D682 (LOOK386): the controller's own PC is paused and removed like any other machine and comes back with Add
+// this PC to the pool; the agent installers show only as a notice when one is missing.
+import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
+import { afterEach, describe, expect, it } from 'vitest';
+import { apiError, machine, renderApp, signedIn } from '../../testing/mock';
+import { installerLine } from '../settings/installerStatus';
+
+afterEach(cleanup);
+
+const installer = (os: string, stored: boolean) => ({
+  name: `CrspAgent-1.4.0-${os}-amd64`,
+  os,
+  arch: 'amd64',
+  format: 'tar.gz',
+  sha256: 'a'.repeat(64),
+  stored,
+});
+const installers = (...list: ReturnType<typeof installer>[]) => ({
+  version: '1.4.0',
+  have_sums: true,
+  from_release: false,
+  installers: list,
+});
+
+describe('The controller PC (D681)', () => {
+  const hub = () => machine({ id: 'm1', name: 'hub', is_controller: true });
+
+  it('offers Pause and Remove from the pool on its own page', async () => {
+    const api = signedIn().on('GET', '/api/v1/machines/:id', hub());
+    renderApp(api, '/pool/machines/m1');
+    const actions = await screen.findByRole('region', { name: 'Machine actions' });
+    expect(within(actions).getByRole('button', { name: 'Pause' })).toBeTruthy();
+    expect(
+      within(actions).getByRole('button', { name: 'Remove from pool' }),
+    ).toBeTruthy();
+    expect(within(actions).queryByText(/stays in the pool/)).toBeNull();
+  });
+
+  it('asks what goes, says the controller keeps running, and removes on yes', async () => {
+    const api = signedIn()
+      .on('GET', '/api/v1/machines/:id', hub())
+      .on('DELETE', '/api/v1/machines/:id', (c) =>
+        c.query.confirm
+          ? {
+              id: 'c1',
+              machine_id: 'm1',
+              kind: 'remove',
+              state: 'done',
+              started_at: 'x',
+              waiting_for: [],
+            }
+          : apiError(409, 'needs_confirmation', 'removing hub drains it first'),
+      );
+    renderApp(api, '/pool/machines/m1');
+    fireEvent.click(await screen.findByRole('button', { name: 'Remove from pool' }));
+    expect(await screen.findByText('Remove hub?')).toBeTruthy();
+    expect(screen.getByText(/The controller keeps running on this PC/)).toBeTruthy();
+    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
+    await waitFor(() => expect(api.count('DELETE', '/api/v1/machines/m1')).toBe(2));
+  });
+});
+
+describe('Setup > Machines (D681, D682)', () => {
+  const page = (pc: object | undefined, inst: object) => {
+    const api = signedIn()
+      .on('GET', '/api/v1/machines', { items: [machine()] })
+      .on('GET', '/api/v1/runners', { items: [] })
+      .on('GET', '/api/v1/doctor/findings', { items: [] })
+      .on('GET', '/api/v1/agent-installers', inst);
+    return pc ? api.on('GET', '/api/v1/this-pc', pc) : api;
+  };
+
+  it('offers Add this PC to the pool when the controller PC is out of the pool', async () => {
+    renderApp(
+      page({ in_pool: false, can_add: true, adding: false }, installers()),
+      '/pool/machines',
+    );
+    expect(
+      await screen.findByRole('button', { name: 'Add this PC to the pool' }),
+    ).toBeTruthy();
+  });
+
+  it('has no Add this PC button while it is in the pool, and never an Agent installers button', async () => {
+    renderApp(
+      page(
+        { in_pool: true, can_add: false, adding: false, machine_id: 'm1' },
+        installers(installer('linux', true)),
+      ),
+      '/pool/machines',
+    );
+    await screen.findByRole('table', { name: /Every machine/ });
+    expect(screen.queryByRole('button', { name: 'Add this PC to the pool' })).toBeNull();
+    expect(screen.queryByRole('button', { name: 'Agent installers' })).toBeNull();
+    expect(screen.queryByText(/installers are missing/)).toBeNull();
+  });
+
+  it('says which installers are missing, with a link to Import', async () => {
+    renderApp(
+      page(undefined, installers(installer('linux', true), installer('windows', false))),
+      '/pool/machines',
+    );
+    expect(
+      await screen.findByText(/Agent installers are missing for Windows amd64/),
+    ).toBeTruthy();
+    expect(
+      screen
+        .getByRole('link', { name: 'Import the agent installers' })
+        .getAttribute('href'),
+    ).toBe('/settings/updates/agent-installers/import');
+  });
+});
+
+describe('installerLine (D682)', () => {
+  it('states stored or missing per system and CPU', () => {
+    expect(installerLine([installer('linux', true), installer('windows', false)])).toBe(
+      'Linux amd64 stored, Windows amd64 missing',
+    );
+    expect(installerLine([])).toBe('No installer listed yet');
+  });
+});
diff --git a/apps/controller-console/src/screens/machines/MachineActions.tsx b/apps/controller-console/src/screens/machines/MachineActions.tsx
index 74b65e4c..006a85fc 100644
--- a/apps/controller-console/src/screens/machines/MachineActions.tsx
+++ b/apps/controller-console/src/screens/machines/MachineActions.tsx
@@ -44,6 +44,9 @@ const REMOVE_LINES = [
   'Running jobs finish first. A running job is never cut.',
   'Its runners, images, caches, settings and key go.',
 ];
+// D681: the PC the controller runs on can leave the pool; the controller service keeps running.
+const CONTROLLER_STAYS =
+  'The controller keeps running on this PC. Add this PC puts it back in the pool.';
 
 export function MachineActionsPane({
   m,
@@ -98,7 +101,7 @@ export function MachineActionsPane({
     } catch (e) {
       if (e instanceof ApiError && e.code === 'needs_confirmation') {
         // LOOK339: the question says what goes, never which jobs run (no live job names in Setup).
-        removeQ.ask(REMOVE_LINES);
+        removeQ.ask(m.is_controller ? [...REMOVE_LINES, CONTROLLER_STAYS] : REMOVE_LINES);
         setRemoving(true);
         return;
       }
@@ -133,18 +136,12 @@ export function MachineActionsPane({
         ? {}
         : {
             fold: {
-              summary: m.is_controller
-                ? 'Restart the service'
-                : 'Pause or resume, restart the service, remove from the pool',
+              summary: 'Pause or resume, restart the service, remove from the pool',
             },
           })}
     >
       <Stack>
-        {m.is_controller ? (
-          <Text tone="muted">
-            {`${m.name} is the PC the controller runs on. It stays in the pool: it is not paused or removed from here.`}
-          </Text>
-        ) : (
+        {
           <Row
             title={stopped ? 'Resume' : 'Pause'}
             line={
@@ -204,7 +201,7 @@ export function MachineActionsPane({
               <Message tone="problem">{`Could not pause. ${drain.error}`}</Message>
             ) : null}
           </Row>
-        )}
+        }
         <Row
           title="Restart the crsp service"
           line={`Restarts the agent on ${m.name}; no running job is stopped.`}
@@ -217,7 +214,7 @@ export function MachineActionsPane({
             Restart
           </Button>
         </Row>
-        {m.is_controller ? null : (
+        {
           <Row
             title="Remove from the pool"
             line={
@@ -262,7 +259,7 @@ export function MachineActionsPane({
               <Message tone="problem">{`Could not read what goes. ${look.error}`}</Message>
             ) : null}
           </Row>
-        )}
+        }
       </Stack>
     </Pane>
   );
diff --git a/apps/controller-console/src/screens/machines/MachineBulk.tsx b/apps/controller-console/src/screens/machines/MachineBulk.tsx
index 69223ca1..6e356b54 100644
--- a/apps/controller-console/src/screens/machines/MachineBulk.tsx
+++ b/apps/controller-console/src/screens/machines/MachineBulk.tsx
@@ -1,6 +1,6 @@
 // CRSP712 (moved from the Machines list by CRSP735): Pause, Resume and Remove of the machines ticked in the list. Pause
 // keeps the machine in the pool and takes no new job (running jobs finish); Resume undoes it; Remove asks first and waits
-// for a running job. The controller machine is never paused or removed from here. One part for the list of Setup.
+// for a running job. The controller machine is paused and removed like any other (D681). One part for the list of Setup.
 import { ActionBar, Button, Message, selectedStatus } from '@crsp/ui';
 import { useState, type ReactNode } from 'react';
 import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
@@ -10,13 +10,10 @@ import { Ask } from '../common';
 
 type Machine = Schemas['Machine'];
 
-/** CRSP712: the controller machine is the PC the console runs on; it is never paused or removed from here. */
-export const canPauseMachine = (m: Machine): boolean =>
-  !m.is_controller && m.state === 'active';
-export const canResumeMachine = (m: Machine): boolean =>
-  !m.is_controller && m.state === 'drained';
-export const canRemoveMachine = (m: Machine): boolean =>
-  !m.is_controller && m.state !== 'removing';
+/** D681: the controller machine is paused and removed like any other; the controller service itself keeps running. */
+export const canPauseMachine = (m: Machine): boolean => m.state === 'active';
+export const canResumeMachine = (m: Machine): boolean => m.state === 'drained';
+export const canRemoveMachine = (m: Machine): boolean => m.state !== 'removing';
 
 export interface MachineBulk {
   picked: ReadonlySet<string>;
@@ -97,19 +94,10 @@ export function useMachineBulk(
   const toPause = chosen.filter(canPauseMachine);
   const toResume = chosen.filter(canResumeMachine);
   const toRemove = chosen.filter(canRemoveMachine);
-  const controller = chosen.filter((m) => m.is_controller);
   const noTick = 'Tick one or more machines in the list first.';
   const count = (n: number) => `${n} ${n === 1 ? 'machine' : 'machines'}`;
   const refusal = (n: number, none: string) =>
-    !admin
-      ? why
-      : chosen.length === 0
-        ? noTick
-        : n === 0
-          ? controller.length === chosen.length
-            ? 'The controller machine is not paused or removed from here.'
-            : none
-          : undefined;
+    !admin ? why : chosen.length === 0 ? noTick : n === 0 ? none : undefined;
   return {
     picked,
     toggle: (id) =>
@@ -125,11 +113,6 @@ export function useMachineBulk(
         {bulk.error ? (
           <Message tone="problem">{`Could not pause or resume. ${bulk.error}`}</Message>
         ) : null}
-        {controller.length > 0 ? (
-          <Message tone="note">
-            {`${controller.map((m) => m.name).join(', ')} ${controller.length === 1 ? 'is' : 'are'} the controller machine. It is not paused or removed from here.`}
-          </Message>
-        ) : null}
       </>
     ),
     dialogs: (
diff --git a/apps/controller-console/src/screens/settings/installerStatus.tsx b/apps/controller-console/src/screens/settings/installerStatus.tsx
new file mode 100644
index 00000000..2652ec2c
--- /dev/null
+++ b/apps/controller-console/src/screens/settings/installerStatus.tsx
@@ -0,0 +1,61 @@
+// D682: where the agent installers show. Setup > Machines and Add a machine say so only when an installer is missing
+// (an offline controller that was never given the release files), with a link to Settings > Updates > Agent
+// installers > Import. Settings > Updates states, per system and CPU, stored or missing. One part, read once.
+import { Message, Stack, TextLink } from '@crsp/ui';
+import { useEffect, useState } from 'react';
+import { unwrap, useClient, type Schemas } from '../../api/api';
+import { OS_WORD } from '../crsp/common/machines';
+
+type Installer = Schemas['AgentInstaller'];
+
+export const IMPORT_INSTALLERS_PATH = '/settings/updates/agent-installers/import';
+
+/** "Linux amd64": the system and CPU an installer is for. */
+export const installerSystem = (i: Pick<Installer, 'os' | 'arch'>): string =>
+  `${OS_WORD[i.os] ?? i.os} ${i.arch}`;
+
+/** One word per system and CPU: "Linux amd64 stored, Windows amd64 missing". Several files of one system count as stored when all are. */
+export function installerLine(installers: readonly Installer[]): string {
+  const by = new Map<string, boolean>();
+  for (const i of installers)
+    by.set(installerSystem(i), (by.get(installerSystem(i)) ?? true) && i.stored);
+  if (by.size === 0) return 'No installer listed yet';
+  return [...by]
+    .map(([name, stored]) => `${name} ${stored ? 'stored' : 'missing'}`)
+    .join(', ');
+}
+
+/** The systems whose installer is not stored; undefined while unknown (not read, or the person may not read it). */
+export function useMissingInstallers(): string[] | undefined {
+  const client = useClient();
+  const [missing, setMissing] = useState<string[] | undefined>(undefined);
+  useEffect(() => {
+    let on = true;
+    unwrap(client.GET('/api/v1/agent-installers'))
+      .then((l) => {
+        if (!on) return;
+        const names = new Set<string>();
+        for (const i of l.installers) if (!i.stored) names.add(installerSystem(i));
+        setMissing([...names]);
+      })
+      .catch(() => on && setMissing(undefined));
+    return () => {
+      on = false;
+    };
+  }, [client]);
+  return missing;
+}
+
+/** The notice: nothing at all when every installer is stored or the list cannot be read. */
+export function AgentInstallersNotice() {
+  const missing = useMissingInstallers();
+  if (!missing || missing.length === 0) return null;
+  return (
+    <Message tone="note">
+      <Stack gap="tight">
+        <span>{`Agent installers are missing for ${missing.join(', ')}. A new machine of that system cannot download its installer yet.`}</span>
+        <TextLink to={IMPORT_INSTALLERS_PATH}>Import the agent installers</TextLink>
+      </Stack>
+    </Message>
+  );
+}
diff --git a/apps/controller-console/src/screens/settings/settingRows.tsx b/apps/controller-console/src/screens/settings/settingRows.tsx
index 4fb47f4b..9f8da084 100644
--- a/apps/controller-console/src/screens/settings/settingRows.tsx
+++ b/apps/controller-console/src/screens/settings/settingRows.tsx
@@ -4,6 +4,7 @@
 import type { ReactNode } from 'react';
 import { unwrap, useClient } from '../../api/api';
 import { useLifecycle } from '../../api/lifecycle';
+import { installerLine } from './installerStatus';
 import { useLoad } from '../../api/hooks';
 import { useLook } from '../../shell/lookPreferences';
 import { Cluster, LAYOUT_WORDS, LinkButton, Section, Stack, Text } from '@crsp/ui';
@@ -203,7 +204,7 @@ export const SETTING_ROWS: readonly SettingRow[] = [
     why: 'The installers a new machine downloads from this controller.',
     effect: 'New machines get the installers you chose.',
     aside: 'Open',
-    fallback: 'Open to see',
+    fallback: 'Not read yet',
     form: () => <AgentInstallersBody />,
   },
   {
@@ -374,6 +375,7 @@ export function useSettingValues(): { values: Values; reload: () => void } {
       listen,
       webhook,
       setup,
+      installers,
     ] = await Promise.allSettled([
       unwrap(client.GET('/api/v1/settings/pool')),
       unwrap(client.GET('/api/v1/settings/queue')),
@@ -392,6 +394,7 @@ export function useSettingValues(): { values: Values; reload: () => void } {
       unwrap(client.GET('/api/v1/settings/listen-address')),
       unwrap(client.GET('/api/v1/app/webhook')),
       unwrap(client.GET('/api/v1/setup')),
+      unwrap(client.GET('/api/v1/agent-installers')),
     ]);
     const v: Values = {};
     const ok = <T,>(r: PromiseSettledResult<T>) =>
@@ -465,6 +468,8 @@ export function useSettingValues(): { values: Values; reload: () => void } {
         w.state === 'off'
           ? 'Off, crsp asks GitHub every 15 seconds'
           : `${w.state === 'failing' ? 'Failing' : 'On'}${w.address ? `, ${w.address}` : ''}`;
+    const ai = ok(installers);
+    if (ai) v['agent-installers'] = installerLine(ai.installers);
     const app = ok(setup)?.app;
     if (app) v['app-key'] = `App ${app.slug}, key in use`;
     return v;
```
