// The home page (approved version E): the hero, the before and after picture, the tabbed explorer, the places table with
// the workflow diff, then the install wizard. No questions and no closing band.
import type { ConceptProps } from './props.ts';
import { homeE } from '../site/homeE.ts';
import { FileView, InstallWizard, Places } from './Home.tsx';
import { HeroB } from './HomeB.tsx';
import { Explorer } from './HomeC.tsx';
import { PoolPicture } from './HomeD.tsx';
import './home-e.css';

/** The places table below says this, so the tab is left out. */
const SKIP = ['where'];

export function HomeE(props: ConceptProps) {
  return (
    <div className="c06-page c06b c06e">
      <HeroB />
      <section className="c06d c06e-part" aria-labelledby="d-h-problem">
        <PoolPicture />
      </section>
      <section className="c06c c06e-part" id="see" aria-labelledby="c06e-see">
        <h2 id="c06e-see">{homeE.seeTitle}</h2>
        <Explorer c={props.content} skip={SKIP} />
      </section>
      <div className="c06e-places">
        <Places {...props} />
        {/* Owner, 29 Nov: the workflow change sits with the places a job can run, not in the hero. */}
        <div className="c06b-visual c06e-diff">
          <FileView
            name={props.content.workflow.fileName}
            lines={props.content.workflow.diff}
            view="diff"
          />
        </div>
      </div>
      <div className="c06e-places c06e-install">
        <InstallWizard {...props} />
      </div>
    </div>
  );
}
