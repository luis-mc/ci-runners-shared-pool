// Setup > Pool configuration > Images tab (LOOK329; CRSP768, prototype LOOK145-review-1207 `ImagesScreen`, owner decision D346): one
// Images page. The stored image versions (the registry) and their builds are one list; the registry's Mirror,
// Retention, Scans and Settings and the builds' Builds, Profiles and Caches are its tabs, each its own address
// (`?tab=`). The old Image registry screen is folded in: its addresses open the matching tab (routes.tsx). The page
// passes data; the shared parts draw it.
import { ActionBar, Button, Message } from '@crsp/ui';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { registryNext } from '../registry/words';
import { imageTitle } from './labels';
import { useRebuilds } from './rebuild';
import { IMAGE_TABS, type ImageTab } from './imagesWords';
import { BuildsTab } from './tabs/BuildsTab';
import { CachesTab } from './tabs/CachesTab';
import { ImagesTab } from './tabs/ImagesTab';
import { MirrorTab } from './tabs/MirrorTab';
import { ProfilesTab } from './tabs/ProfilesTab';
import { RetentionTab } from './tabs/RetentionTab';
import { ScansTab } from './tabs/ScansTab';
import { SettingsTab } from './tabs/SettingsTab';

type Image = Schemas['Image'];

/** LOOK428 (D784): no tab row. A link that still names a tab (`?tab=mirror`, from Doctor or an old bookmark) opens that body
 * alone, so no feature loses its only way in until the owner says they go; the page itself is the one table. */
function useAddressedTab(): ImageTab {
  const [q] = useSearchParams();
  const asked = q.get('tab');
  return IMAGE_TABS.find((x) => x === asked) ?? 'images';
}

/** The tabs whose own form has the screen's one action bar (UX-71): the next step is a message button there. */
const OWN_BAR: ReadonlySet<ImageTab> = new Set(['profiles', 'mirror', 'retention']);

export function ImagesPage() {
  const client = useClient();
  const tab = useAddressedTab();
  const imagesV = useVersion('images');
  const machinesV = useVersion('machines');
  const registryV = useVersion('registry');
  const machines = useLoad(
    (signal) =>
      Promise.all([
        unwrap(client.GET('/api/v1/images', { signal })),
        unwrap(client.GET('/api/v1/machines', { signal })),
      ]),
    [],
    [imagesV, machinesV],
  );
  const overview = useLoad(
    (signal) => unwrap(client.GET('/api/v1/registry/overview', { signal })),
    [],
    [registryV],
  );
  const images = machines.result.state === 'ready' ? machines.result.data[0].items : [];
  const names = new Map(
    machines.result.state === 'ready'
      ? machines.result.data[1].items.map((m) => [m.id, m.name])
      : [],
  );
  const nameOf = (id: string) => names.get(id) ?? id;
  const failed = images.filter((i) => i.state === 'failed');
  const next =
    overview.result.state === 'ready'
      ? registryNext(overview.result.data.recommendations)
      : undefined;
  const reload = () => {
    machines.reload();
    overview.reload();
  };
  // LOOK416 (D784): one page, one table. The sub-tabs (Builds, Profiles, Caches, Mirror, Retention, Scans, Settings) are gone;
  // their facts are row details, Clean up and Wipe are in the row menus, and the count in the line is the table's own.
  return (
    <>
      {failed.length > 0 ? (
        <FailedImages images={failed} nameOf={nameOf} onChanged={reload} />
      ) : null}
      {next ? <NextStep next={next} bar={!OWN_BAR.has(tab)} /> : null}
      {tab === 'images' ? <ImagesTab /> : null}
      {tab === 'builds' ? (
        <BuildsTab images={images} nameOf={nameOf} onChanged={reload} />
      ) : null}
      {tab === 'profiles' ? <ProfilesTab /> : null}
      {tab === 'caches' ? <CachesTab nameOf={nameOf} /> : null}
      {tab === 'mirror' ? <MirrorTab /> : null}
      {tab === 'retention' ? <RetentionTab /> : null}
      {tab === 'scans' ? <ScansTab /> : null}
      {tab === 'settings' ? <SettingsTab /> : null}
    </>
  );
}

/** A recommendation that waits for the owner (a newer image found) is the page's one primary, at the foot of the
 * window (UX-73, UX-71); the needs-you message above the tabs says it in words (prototype `registryNeeds`). */
function NextStep({
  next,
  bar,
}: {
  next: { label: string; reason: string; to: string };
  bar: boolean;
}) {
  const navigate = useNavigate();
  return (
    <>
      <Message
        tone="needs-you"
        action={
          bar ? undefined : (
            <Button onPress={() => void navigate(next.to)}>{next.label}</Button>
          )
        }
      >{`${next.reason}.`}</Message>
      {bar ? (
        <ActionBar
          status={next.reason}
          primary={
            <Button kind="primary" onPress={() => void navigate(next.to)}>
              {next.label}
            </Button>
          }
        />
      ) : null}
    </>
  );
}

/** A failed build waits for the owner: one message each, with Build again (UX-62 asks first). */
function FailedImages({
  images,
  nameOf,
  onChanged,
}: {
  images: readonly Image[];
  nameOf: (id: string) => string;
  onChanged: () => void;
}) {
  const session = useSession();
  const rebuild = useRebuilds(nameOf, onChanged);
  const admin = session.can('admin');
  return (
    <>
      {images.map((image) => {
        const error = rebuild.errorFor(image.id);
        return (
          <Message
            key={image.id}
            tone="problem"
            action={
              <Button
                onPress={() => rebuild.start(image, 'Build again')}
                busy={rebuild.busyFor(image.id)}
                busyLabel="Building"
                disabled={!admin || image.can_act === false}
                reason={
                  !admin
                    ? session.whyNot('admin')
                    : 'The machine is offline or its agent is too old to do this.'
                }
              >
                Build again
              </Button>
            }
          >
            {`Build failed: ${imageTitle(nameOf(image.machine_id), image)}.${image.error ? ` ${image.error}` : ''} ${
              image.built_at
                ? 'The last good image is still used.'
                : 'No good image exists yet.'
            }${error ? ` Could not build. ${error}` : ''}`}
          </Message>
        );
      })}
      {rebuild.dialog}
    </>
  );
}
