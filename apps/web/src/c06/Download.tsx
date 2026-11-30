// /download: version, the installer for this system, every file with its SHA-256, then the sections.
import { content } from '../content.ts';
import { pages, type DownloadAsset } from '../site/index.ts';
import { installersOf, publishedOn } from '../lib/installers.ts';
import type { ReleaseData } from '../lib/release.ts';
import { CopyButton, DEFAULT_OS, SystemPicker } from '../kit/parts.tsx';
import { NextLinks, Sections } from './parts.tsx';

const osLabel = (os: DownloadAsset['os']) =>
  content.download.systems.find((s) => s.os === os)?.label ?? os;
const short = (h: string) => (h.length > 16 ? `${h.slice(0, 8)}…${h.slice(-8)}` : h);
const d = pages.download;
const OSES: DownloadAsset['os'][] = ['windows', 'macos', 'linux'];

export function Download({ release }: { release: ReleaseData }) {
  const assets = installersOf(release);
  return (
    <section className="c06-page" aria-labelledby="c06-dl-h">
      <h1 id="c06-dl-h" className="c06-h1">
        {d.title}
      </h1>
      {d.lead && <p className="c06-dlead">{d.lead}</p>}
      <p className="c06-statusrow">
        <span className="c06-status">{release.version}</span>
        <span className="c06-fine">{publishedOn(release.date)}</span>
      </p>

      <section className="c06-dsec kit-js" aria-labelledby="c06-dl-mine">
        <h2 id="c06-dl-mine" className="c06-dsec__h">
          <span className="c06-dsec__mark" aria-hidden="true">
            +
          </span>
          <span>
            {pages.ui.yourSystem}:{' '}
            {OSES.map((os) => (
              <span key={os} data-os-only={os} data-off={os !== DEFAULT_OS || undefined}>
                {osLabel(os)}
              </span>
            ))}
          </span>
        </h2>
        {OSES.map((os) => {
          const mine = assets.filter((a) => a.os === os);
          return (
            mine.length > 0 && (
              <ul
                key={os}
                className="c06-pick"
                data-os-only={os}
                data-off={os !== DEFAULT_OS || undefined}
              >
                {mine.map((a) => (
                  <li key={a.file}>
                    <a className="c06-btn c06-btn--primary" href={a.href} download>
                      {a.file}
                    </a>
                    <span className="c06-fine">
                      {a.arch} · {a.format} · {a.size}
                    </span>
                  </li>
                ))}
              </ul>
            )
          );
        })}
      </section>

      <section className="c06-dsec" aria-labelledby="c06-dl-all">
        <h2 id="c06-dl-all" className="c06-dsec__h">
          <span className="c06-dsec__mark" aria-hidden="true">
            ~
          </span>
          <span>{pages.ui.otherSystems}</span>
        </h2>
        {assets.length > 0 && (
          <table className="c06-table c06-assets">
            <thead>
              <tr>
                <th scope="col">{pages.ui.system}</th>
                <th scope="col">{pages.ui.cpu}</th>
                <th scope="col">{pages.ui.format}</th>
                <th scope="col">{pages.ui.file}</th>
                <th scope="col">{pages.ui.size}</th>
                <th scope="col">{pages.ui.sha256}</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr
                  key={a.file}
                  data-os={a.os}
                  data-mine={a.os === DEFAULT_OS || undefined}
                >
                  <th scope="row">{osLabel(a.os)}</th>
                  <td data-label={pages.ui.cpu}>{a.arch}</td>
                  <td data-label={pages.ui.format}>
                    <code>{a.format}</code>
                  </td>
                  <td data-label={pages.ui.file} data-file>
                    <a href={a.href} download className="c06-file-link">
                      {a.file}
                    </a>
                  </td>
                  <td data-label={pages.ui.size} className="c06-num">
                    {a.size}
                  </td>
                  <td data-label={pages.ui.sha256}>
                    <span className="c06-hash">
                      <code className="kit-js" title={a.sha256}>
                        {short(a.sha256)}
                      </code>
                      {/* Without script there is no Copy and no tooltip, so the whole checksum is written out. */}
                      <code className="kit-nojs">{a.sha256}</code>
                      <CopyButton text={a.sha256} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* One system choice for every command of the page (owner, 29 Nov): the blocks below follow it. */}
      <div className="c06-onepick">
        <SystemPicker
          commands={content.how.steps[0]!.commands ?? []}
          label={content.ui.yourSystem}
        />
        <Sections sections={d.sections} />
      </div>

      <NextLinks links={d.next} />
    </section>
  );
}
