// LOOK446 (owner feedback 414; D812, D813): the guide bar of the First run. One Message (the shell's banner slot) on the pages of the app while the
// first repository is not on: "First run: step N of 3, <what to do>", the one button that goes to that page (none when the person is on it)
// and a link back to the checklist on /setup. It is the shared Message; this file passes words and links only.
import { LinkButton, Message, TextLink } from '@crsp/ui';
import { MACHINE_ADD_PATH, REPOSITORY_TURN_ON_PATH } from '../screens/crsp/common/paths';
import { FIRST_RUN_WORDS as W } from '../screens/setup/firstRunWords';

const CHECKLIST = '/setup?wizard=1';

export function FirstRunGuide({
  step,
  where,
  oneReady,
}: {
  step: 1 | 2 | 3;
  where: string;
  oneReady: boolean;
}) {
  // The checklist is the page itself: no second bar over it.
  if (where.startsWith('/setup')) return null;
  const page =
    step === 1 ? CHECKLIST : step === 2 ? MACHINE_ADD_PATH : REPOSITORY_TURN_ON_PATH;
  const here = step === 1 ? false : where === page || where.startsWith(`${page}/`);
  const waits = step === 3 && !oneReady;
  const what =
    step === 1
      ? W.guideConnect
      : step === 2
        ? W.guideMachine
        : waits
          ? W.guideRepoWait
          : W.guideRepo;
  const label = step === 1 ? W.lineConnect : step === 2 ? W.addMachine : W.turnOn;
  return (
    <Message
      tone="needs-you"
      action={
        <>
          {here || waits ? null : <LinkButton to={page}>{label}</LinkButton>}{' '}
          <TextLink to={CHECKLIST}>{W.guideOpenChecklist}</TextLink>
        </>
      }
    >
      {W.guide(step, what)}
    </Message>
  );
}
