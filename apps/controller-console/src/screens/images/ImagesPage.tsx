// Setup > Shared services > Images (CRSP768, prototype LOOK145-review-1207 `ImagesScreen`, owner decision D346): one
// Images page. The stored image versions (the registry) and their builds are one list; the registry's Mirror,
// Retention, Scans and Settings and the builds' Builds, Profiles and Caches are its tabs, each its own address
// (`?tab=`). The old Image registry screen is folded in: its addresses open the matching tab (routes.tsx). The page
// passes data; the shared parts draw it.
import { Button, Message, Page, PageHeader, Tabs, formatTime } from '@crsp/ui';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { registryNext } from '../registry/words';
import { IMAGE_TABS, IMAGE_TAB_LABEL, type ImageTab } from './imagesWords';
import { imageTitle } from './labels';
import { useRebuilds } from './rebuild';
import { BuildsTab } from './tabs/BuildsTab';
import { CachesTab } from './tabs/CachesTab';
import { ImagesTab } from './tabs/ImagesTab';
import { MirrorTab } from './tabs/MirrorTab';
import { ProfilesTab } from './tabs/ProfilesTab';
import { RetentionTab } from './tabs/RetentionTab';
import { ScansTab } from './tabs/ScansTab';
import { SettingsTab } from './tabs/SettingsTab';

type Image = Schemas['Image'];

/** The tab in the address; an unknown or missing one is the first tab. */
function useTab(): [ImageTab, (id: string) => void] {
  const [q, setQ] = useSearchParams();
  const asked = q.get('tab');
  const tab = IMAGE_TABS.find((x) => x === asked) ?? 'images';
  return [tab, (id) => setQ(id === 'images' ? {} : { tab: id }, { replace: true })];
}

/** Up to date: built and not waiting for a rebuild (the word of `imageState`). */
const upToDate = (i: Image): boolean => i.state === 'ready' && !i.needs_rebuild;

export function ImagesPage() {
  const client = useClient();
  const [tab, setTab] = useTab();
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
  const ok = images.filter(upToDate).length;
  const next =
    overview.result.state === 'ready'
      ? registryNext(overview.result.data.recommendations)
      : undefined;
  const reload = () => {
    machines.reload();
    overview.reload();
  };
  const at = formatTime(Date.now());
  return (
    <Page>
      <PageHeader
        title="Images"
        facts={
          machines.result.state === 'ready'
            ? [
                {
                  count: ok,
                  word: `of ${images.length} images up to date`,
                },
                ...(failed.length > 0
                  ? [{ count: failed.length, word: 'failed', tone: 'danger' as const }]
                  : []),
              ]
            : undefined
        }
        live={{
          at,
          text: `${failed.length > 0 || next ? 'Needs you' : 'Working'} · ${ok} of ${images.length} images up to date (${at})`,
        }}
      />
      {failed.length > 0 ? (
        <FailedImages images={failed} nameOf={nameOf} onChanged={reload} />
      ) : null}
      {next ? <NextStep next={next} /> : null}
      <Tabs
        label="Images tabs"
        tabs={IMAGE_TABS.map((id) => ({ id, label: IMAGE_TAB_LABEL[id] }))}
        current={tab}
        onChange={setTab}
        scroll
      />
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
    </Page>
  );
}

/** A recommendation that waits for the owner (a newer image found: Replace) is the page's next step (UX-4). */
function NextStep({ next }: { next: { label: string; reason: string; to: string } }) {
  const navigate = useNavigate();
  return (
    <Message
      tone="needs-you"
      action={<Button onPress={() => void navigate(next.to)}>{next.label}</Button>}
    >
      {`${next.reason}.`}
    </Message>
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
