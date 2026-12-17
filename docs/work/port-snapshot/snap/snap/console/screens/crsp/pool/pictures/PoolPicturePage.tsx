// LOOK290 (owner 10 Dec): Radar and Pool map are two pages of Pool of their own (/pool/radar, /pool/map), after Runs and
// before Jobs. Each is a title line with its counts and the live mark (as Runs and Jobs), the filters (repository, machine,
// runner; no State: a picture draws the whole pool), and the picture in the one ViewFrame with Full screen. The picture is
// the same `VisualBody` the Runs views used. The page passes data only.
import {
  Button,
  FilterBar,
  Page,
  PageHeader,
  ViewFrame,
  useNow,
} from '@snap/ui';
import { useState } from 'react';
import { Load } from '../../../common';
import {
  FRAME_WORDS,
  Reloadable,
  repoDef,
  useListFilters,
  useNoCrumbs,
  useWhereDefs,
} from '../../common/listParts';
import { useLiveRuns } from '../../common/model/hooks';
import { listFilterOf, plural, useRepoNames } from '../../common/model/lists';
import { fact, liveAt } from '../../common/titleLine';
import { runsPictureOf, type PoolPictureId } from '../../common/views';
import { VisualBody } from '../../common/VisualBody';
import { TOP_WORDS, WORDS } from '../../common/words';
import { useRadarMotion } from './radarMotion';

const TITLES: Readonly<Record<PoolPictureId, string>> = {
  radar: WORDS.runsViewRadar,
  map: WORDS.runsViewMap,
};

function PoolPicture({ id, reload }: { id: PoolPictureId; reload: () => void }) {
  useNoCrumbs();
  const t = useNow() / 1000;
  const [f, setF] = useListFilters();
  const repos = useRepoNames();
  const where = useWhereDefs(f.machine ?? '', f.runner ?? '');
  const live = useLiveRuns(listFilterOf({ ...(f.repo ? { repo: f.repo } : {}) }));
  const [shown, setShown] = useState<number | undefined>(undefined);
  const picture = runsPictureOf(id);
  // LOOK315 (D546): the Radar has four motion switches in its filter line.
  const mo = useRadarMotion();
  const defs = [repoDef(f.repo ?? '', repos.state === 'ready' ? repos.data : []), ...where];
  return (
    <Page>
      <Load result={live} what="runs" reload={reload} heading={TITLES[id]}>
        {({ rows }) => (
          <>
            <PageHeader
              title={TITLES[id]}
              facts={[
                fact(rows.length, TOP_WORDS.going),
                fact(
                  rows.filter((r) => r.state === 'waiting').length,
                  TOP_WORDS.waiting,
                  'warning',
                ),
                fact(
                  rows.filter((r) => r.state === 'failing').length,
                  TOP_WORDS.failed,
                  'danger',
                ),
              ]}
              live={liveAt(t)}
            />
            <ViewFrame
              title={TITLES[id]}
              count={shown}
              filters={defs}
              words={FRAME_WORDS}
              controls={
                <FilterBar
                  label={TITLES[id]}
                  filters={id === 'radar' ? [...defs, ...mo.defs] : defs}
                  onChange={(k, v) => {
                    if (!mo.onChange(k, v)) setF(k, v);
                  }}
                  fold={false}
                  count={shown === undefined ? '' : plural(shown, 'job', 'jobs')}
                />
              }
            >
              {id === 'radar' && mo.stillOff ? (
                <p className="ds-field__help" data-motion-off>
                  {WORDS.motionIsOff} · <Button onPress={mo.turnOn}>{WORDS.motionTurnOn}</Button>
                </p>
              ) : null}
              {picture ? (
                <VisualBody
                  visual={picture.visual}
                  view={picture.inner}
                  where={{ repo: f.repo, machine: f.machine, runner: f.runner }}
                  onCount={setShown}
                  motion={id === 'radar' ? mo.motion : undefined}
                />
              ) : null}
            </ViewFrame>
          </>
        )}
      </Load>
    </Page>
  );
}

export function RadarPage() {
  return <Reloadable>{(reload) => <PoolPicture id="radar" reload={reload} />}</Reloadable>;
}
export function PoolMapPage() {
  return <Reloadable>{(reload) => <PoolPicture id="map" reload={reload} />}</Reloadable>;
}
