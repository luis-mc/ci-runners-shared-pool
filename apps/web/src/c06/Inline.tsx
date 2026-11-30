// Inline text of the site pages: `code` and [label](href) only. Nothing else is parsed and nothing is set as HTML.
import type { ReactNode } from 'react';
import { SiteLink } from './router.tsx';

const TOKEN = /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    if (m[1] !== undefined) out.push(<code key={k++}>{m[1]}</code>);
    else
      out.push(
        <SiteLink key={k++} href={m[3]!}>
          {m[2]}
        </SiteLink>,
      );
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
