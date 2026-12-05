// Component 122: markdown lite (LOOK149, prototype `runs7.tsx` Summary). The subset of Markdown a job summary uses:
// `### ` headings, `- ` list items and plain lines. Nothing else is read as markup, and nothing is written as HTML:
// every line is a text node, so a summary from a workflow can never inject a tag or a link.
import { Fragment } from 'react';

export function MarkdownLite({ text }: { text: string }) {
  const lines = text.split('\n');
  const out: React.ReactNode[] = [];
  let items: string[] = [];
  const flush = (at: number) => {
    if (items.length) {
      out.push(
        <ul key={`u${at}`}>
          {items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>,
      );
      items = [];
    }
  };
  lines.forEach((l, i) => {
    if (l.startsWith('- ')) {
      items.push(l.slice(2));
      return;
    }
    flush(i);
    if (l.startsWith('### ')) out.push(<h4 key={i}>{l.slice(4)}</h4>);
    else if (l.trim() !== '')
      out.push(
        <p key={i} className="ds-md__p">
          {l}
        </p>,
      );
  });
  flush(lines.length);
  return (
    <div className="ds-md">
      {out.map((n, i) => (
        <Fragment key={i}>{n}</Fragment>
      ))}
    </div>
  );
}
