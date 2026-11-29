// Renders the blocks of a doc, download section (site/types.ts). An empty field renders nothing.
import { CommandTabs, DiffBlock } from '../kit/parts.tsx';
import type { Block } from '../site/index.ts';
import { Inline } from './Inline.tsx';

const GLYPH = { note: '~', warning: '▲', planned: '○' } as const;

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'p':
      return b.text ? (
        <p className="c06-p">
          <Inline text={b.text} />
        </p>
      ) : null;
    case 'list':
      return b.items.length ? (
        <ul className="c06-ul">
          {b.items.map((x, i) => (
            <li key={i}>
              <span>
                <Inline text={x} />
              </span>
            </li>
          ))}
        </ul>
      ) : null;
    case 'steps':
      return b.items.length ? (
        <ol className="c06-dsteps">
          {b.items.map((s, i) => (
            <li key={i}>
              <span className="c06-dsteps__n" aria-hidden="true">
                {i + 1}
              </span>
              <div className="c06-dsteps__body">
                <p className="c06-dsteps__title">{s.title}</p>
                <p className="c06-p">
                  <Inline text={s.text} />
                </p>
                {s.commands && s.commands.length > 0 && (
                  <CommandTabs commands={s.commands} className="c06-cmd" />
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : null;
    case 'commands':
      return b.commands.length ? (
        <CommandTabs commands={b.commands} className="c06-cmd" />
      ) : null;
    case 'file':
      return b.lines.length ? (
        <DiffBlock name={b.name} lines={b.lines} className="c06-diff" />
      ) : null;
    case 'table':
      return b.head.length ? (
        <table className="c06-table c06-dtable">
          <caption>{b.caption}</caption>
          <thead>
            <tr>
              {b.head.map((h, i) => (
                <th scope="col" key={i}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) =>
                  j === 0 ? (
                    <th scope="row" key={j}>
                      <Inline text={cell} />
                    </th>
                  ) : (
                    <td key={j} data-label={b.head[j]}>
                      <Inline text={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null;
    case 'facts':
      return b.rows.length ? (
        <dl className="c06-facts">
          {b.rows.map((r, i) => (
            <div key={i}>
              <dt>{r.name}</dt>
              <dd>
                <Inline text={r.value} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null;
    case 'note':
      return (
        <aside className="c06-callout" data-tone={b.tone}>
          <p className="c06-callout__title">
            <span aria-hidden="true">{GLYPH[b.tone]}</span> {b.title}
          </p>
          {b.text && (
            <p className="c06-callout__text">
              <Inline text={b.text} />
            </p>
          )}
        </aside>
      );
  }
}
