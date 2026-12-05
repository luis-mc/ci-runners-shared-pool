// The lifecycle words table (install, update, remove). Every word a lifecycle part shows comes from here and
// nowhere else; a part calls `lw(key, values)`. Source: the dev-standards lifecycle words table
// (design-system/lifecycle/words.json). Banned: OK, Yes, No, Install now, Later, daemon, binary, payload.
export const LIFECYCLE_WORDS = {
  check: 'Look for updates',
  checking: 'Looking for updates',
  'available.title': 'Version {version} is ready.',
  'available.primary': 'Update to version {version}',
  'available.secondary': 'Not now',
  'step.downloading': 'Downloading',
  'step.verifying': 'Checking the download',
  'step.installing': 'Installing',
  'step.testing': 'Testing',
  'updated.title': 'Updated to version {version}.',
  'updated.action': "What's new",
  'updated.notes': 'What is new in version {version}',
  'rolled_back.title':
    'The update to {version} failed its test. Version {previous} is running again. We try again at {time}.',
  'rolled_back.skipped':
    'The update to {version} failed its test three times. Version {previous} keeps running until a newer version is out.',
  'refused.title':
    'The download for {version} did not pass its signature check. Nothing changed.',
  'waiting.title': 'Version {version} waits for running work to finish.',
  'refused.busy':
    'The update did not start. Another update or restart is already running. Nothing was installed. Wait for it to end, or cancel it.',
  'refused.no_update':
    'The update did not start. Version {version} is already the newest. Nothing was installed.',
  'refused.locked':
    'The update did not start. Another install holds the update lock. Nothing was installed. If none runs, restart the service.',
  'refused.drain_refused':
    'The update did not start. The machine would not stop taking jobs. Nothing changed. Try again from the machine page.',
  'refused.no_drain':
    'The update did not start. This machine has not joined the pool. Nothing changed.',
  'cause.title': 'Why it failed',
  'cause.title_not_started': 'Why it did not start',
  'log.title': 'Last lines of the log',
  'log.label': 'Last lines of the log of the update',
  up_to_date: 'Up to date. Version {version} is the newest.',
  not_looked: 'Not looked for yet.',
  required: 'This update is required. It installs even when you choose Ask first.',
  'state.idle': 'Up to date',
  'state.checking': 'Looking for updates',
  'state.available': 'Update ready',
  'state.waiting_for_jobs': 'Waiting',
  'state.downloading': 'Downloading',
  'state.verifying': 'Checking the download',
  'state.installing': 'Installing',
  'state.testing': 'Testing',
  'state.updated': 'Updated',
  'state.restarting': 'Restarting, back in a moment.',
  'state.rolled_back': 'Update failed',
  'state.refused': 'Update failed',
  'state.failed': 'Update failed',
  'state.not_started': 'Update did not start',
  'progress.waiting_for_jobs': 'Waiting for jobs to end',
  'progress.downloading': 'Downloading',
  'progress.downloading_pct': 'Downloading {percent}%',
  'progress.installing': 'Installing',
  'progress.restarting': 'Restarting',
  'progress.from_to': 'Updating {from} → {to}',
  'progress.jobs_one': 'Waiting for 1 running job to end. It is never stopped.',
  'progress.jobs_many': 'Waiting for {n} running jobs to end. They are never stopped.',
  'progress.no_jobs': 'Nothing runs now. The update goes on in a moment.',
  'progress.no_answer':
    'Waiting for the machine to answer since {time}. crsp asks it again every 30 seconds.',
  'progress.cancel': 'Cancel the update',
  'progress.cancelling': 'Cancelling',
  'banner.ready': 'Update ready',
  'banner.running': 'Updating',
  'banner.running_line': 'An update is running.',
  'banner.open': 'See the update',
  'banner.done': 'Updated',
  'banner.failed': 'Update failed',
  'action.retry': 'Try again',
  'action.close': 'Close',
  'action.cancel': 'Cancel',
  'policy.title': 'When to update',
  'policy.automatic_when_idle': 'Automatic when idle',
  'policy.automatic_when_idle.detail': 'Installs when no job is running on this machine.',
  'policy.ask_first': 'Ask first',
  'policy.ask_first.detail': 'Tells you and waits for you to start it.',
  'policy.window': 'Only between',
  'policy.window_from': 'From',
  'policy.window_to': 'Until',
  'policy.window_none': 'Any time',
  'policy.window_help': 'Leave both on Any time to allow any time.',
  'policy.window_choose': 'Choose the {name} time',
  'policy.window_clear': 'Clear {name}',
  'policy.window_need_to': 'Choose an Until time too, or clear both.',
  'policy.window_need_from': 'Choose a From time too, or clear both.',
  'updates.title': 'Updates',
  'updates.current': 'Version',
  'updates.state': 'State',
  'updates.installed': 'Installed',
  'updates.installed_unknown': 'Not recorded',
  'updates.next_check': 'Next check',
  'updates.last_check.manual': 'Last checked {time}, by {who} (manual).',
  'updates.last_check.automatic': 'Last checked {time} (automatic).',
  'updates.audit_link': 'See all in the Audit log',
  'updates.locked_by': 'Set by {who}. You cannot change it here.',
  'history.title': 'Update history',
  'history.empty': 'Nothing has been updated yet.',
  'history.when': 'When',
  'history.who': 'Who',
  'history.what': 'What',
  'history.version': 'Version',
  'history.result': 'Result',
  'audit.check': 'Checked for updates',
  'audit.install': 'Installed',
  'audit.rollback': 'Rolled back',
  'audit.remove': 'Removed',
  'result.ok': 'Done',
  'result.failed': 'Failed',
  'result.skipped': 'Skipped',
  'remote.title': 'Update {machine}',
  'remote.from_to': 'Version {from} to version {to}',
  'remote.start': 'Update {machine}',
  'remote.running': 'Updating {machine}',
  'remote.done': '{machine} is on version {to}.',
  'remote.failed': 'The update of {machine} failed. It still runs version {from}.',
  'remove.title': 'Remove {product}',
  'remove.choose': 'Choose what happens to your data.',
  'remove.keep': 'Keep my data',
  'remove.keep.detail':
    'Removes the program and the service. Your settings and data stay.',
  'remove.purge': 'Delete my data too ({size} in {path})',
  'remove.purge_short': 'Delete my data too',
  'remove.purge.detail':
    'Also deletes your settings, database, logs, caches, runner images, containers and the crsp WSL distro.',
  'remove.cancel': 'Cancel',
  'remove.confirm': 'Remove {product}',
  'remove.confirm_disabled_until': 'Choose what happens to your data first.',
  'remove.busy': 'Removing',
  'remove.started': 'Removing {product}. This page stops working when it is done.',
  'remove.runners': 'Both choices unregister the runners from GitHub.',
  'fleet.title': 'Machines',
  'fleet.up_to_date': 'Up to date',
  'fleet.waiting': 'Waiting',
  'fleet.needs_you': 'Needs you',
  'fleet.updating': 'Updating',
  'fleet.failed': 'Update failed',
  'fleet.version': 'Version {version}',
  'fleet.empty': 'This is the only machine.',
} as const;

export type LifecycleWord = keyof typeof LIFECYCLE_WORDS;

/** The words of the table that a user may never see. */
export const BANNED_WORDS = [
  'OK',
  'Yes',
  'No',
  'Install now',
  'Later',
  'daemon',
  'binary',
  'payload',
] as const;

const warnedKeys = new Set<string>();

/** A lifecycle word with its `{values}` filled in. */
export function lw(
  key: LifecycleWord,
  values: Readonly<Record<string, string | number>> = {},
): string {
  const word: string | undefined = Object.hasOwn(LIFECYCLE_WORDS, key)
    ? LIFECYCLE_WORDS[key]
    : undefined;
  if (word === undefined) {
    // A missing word must never crash a page: show the key and say so once.
    if (!warnedKeys.has(key)) {
      warnedKeys.add(key);
      console.warn(`lifecycle word missing: ${key}`);
    }
    return key;
  }
  return word.replace(/\{(\w+)\}/g, (m, k: string) =>
    k in values ? String(values[k]) : m,
  );
}
