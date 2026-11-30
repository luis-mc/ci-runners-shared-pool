// The content model of the site's inner pages (CRSP429 round 2): Download, the Docs index and every doc
// page, in the "Diff first" look. Words live in pages.ts and features.ts; the layout (concepts/c06) holds none.
// Inline text may use `code` in backticks and [label](href) links; nothing else. An href is a site path
// (`/docs/guides/install`, `/download`, `/#install`) or a full https URL.
import type { Command, DiffLine, Link } from '../content.ts';

export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[] }
  /** Numbered steps; a step may carry commands per system. */
  | { kind: 'steps'; items: { title: string; text: string; commands?: Command[] }[] }
  | { kind: 'commands'; commands: Command[] }
  | { kind: 'file'; name: string; lines: DiffLine[] }
  | { kind: 'table'; caption: string; head: string[]; rows: string[][] }
  /** A name and value list (settings, limits, ports). */
  | { kind: 'facts'; rows: { name: string; value: string }[] }
  | { kind: 'note'; tone: 'note' | 'warning' | 'planned'; title: string; text: string };

export interface DocSection {
  /** The anchor id, unique in the page. */
  id: string;
  title: string;
  blocks: Block[];
}

export type DocGroup = 'start' | 'guides' | 'features' | 'reference';

export interface DocPage {
  /** The site path, e.g. `/docs/features/machines`. */
  path: string;
  group: DocGroup;
  title: string;
  /** One or two sentences under the title; also the line in the docs index. */
  lead: string;
  /** "Available", or "Planned" when the feature is not built yet; a partly built page says which parts in its text. */
  status: 'available' | 'partly' | 'planned';
  sections: DocSection[];
  /** Where to go next. */
  next: Link[];
}

/** One installer of the latest release, read from the release at build time (never typed by hand). */
export interface DownloadAsset {
  os: 'windows' | 'macos' | 'linux';
  arch: 'x64' | 'arm64';
  /** `.msi`, `.pkg`, `.deb`, `.rpm` */
  format: string;
  file: string;
  size: string;
  sha256: string;
  href: string;
}

export interface SitePages {
  /** Words the inner pages share. */
  ui: {
    docs: string;
    onThisPage: string;
    nextSteps: string;
    status: { available: string; partly: string; planned: string };
    groups: Record<DocGroup, string>;
    breadcrumbHome: string;
    notFoundTitle: string;
    notFoundText: string;
    notFoundAction: string;
    filterDocs: string;
    filterEmpty: string;
    file: string;
    system: string;
    cpu: string;
    format: string;
    size: string;
    sha256: string;
    yourSystem: string;
    otherSystems: string;
    installer: string;
    archive: string;
  };
  download: {
    path: '/download';
    title: string;
    lead: string;
    /** After the table: verifying, the unsigned note, what happens next. */
    sections: DocSection[];
    older: { title: string; text: string; link: Link };
    next: Link[];
  };
  docsIndex: {
    path: '/docs';
    title: string;
    lead: string;
  };
  /** The doc pages that are not feature pages (start, guides, reference). */
  docs: DocPage[];
}
