// LOOK304 (owner decisions D532, D533, D534): Timeline, Board and History of Pool each show Runs or Jobs. The switch is
// the shared `Segmented` part; the choice lives in the address as `?show=jobs` (Runs is the default and has no param).
import { Segmented } from '@crsp/ui';
import { useSearchParams } from 'react-router-dom';
import { TAB_WORDS } from './words';

export type Show = 'runs' | 'jobs';

/** What the page shows: Jobs when the address says `?show=jobs`, else Runs. */
export function useShow(): Show {
  const [p] = useSearchParams();
  return p.get('show') === 'jobs' ? 'jobs' : 'runs';
}

/** The Runs | Jobs switch. The other filters stay in the address; the State filter keeps its value (Runs and Jobs share the words). */
export function ShowSwitch({ value }: { value: Show }) {
  const [, setP] = useSearchParams();
  return (
    <Segmented<Show>
      label={TAB_WORDS.show}
      allLabel={null}
      options={[
        { value: 'runs', label: TAB_WORDS.showRuns },
        { value: 'jobs', label: TAB_WORDS.showJobs },
      ]}
      value={value}
      onChange={(v) =>
        setP(
          (old) => {
            const n = new URLSearchParams(old);
            if (v === 'jobs') n.set('show', 'jobs');
            else n.delete('show');
            return n;
          },
          { replace: false },
        )
      }
    />
  );
}
