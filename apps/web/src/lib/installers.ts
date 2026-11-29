// The Download page's rows, read from the latest release (website R5.7, R5.8): the Controller installers only
// (`.msi`, `.pkg`, `.deb`, `.rpm`), each with its real size and SHA-256 from `SHA256SUMS`. The archives of a release are for the
// console's own update import and are not offered here. Nothing on this page is typed by hand.
import type { DownloadAsset } from '../site/types.ts';
import type { Asset, Format, ReleaseData } from './release.ts';

/** The order of the list: Windows, macOS, then Linux; `.deb` before `.rpm`. */
const ORDER: readonly { os: Asset['os']; arch: Asset['arch']; format: Format }[] = [
  { os: 'windows', arch: 'x64', format: 'msi' },
  { os: 'windows', arch: 'arm64', format: 'msi' },
  { os: 'macos', arch: 'arm64', format: 'pkg' },
  { os: 'macos', arch: 'x64', format: 'pkg' },
  { os: 'linux', arch: 'x64', format: 'deb' },
  { os: 'linux', arch: 'x64', format: 'rpm' },
  { os: 'linux', arch: 'arm64', format: 'deb' },
  { os: 'linux', arch: 'arm64', format: 'rpm' },
];

/** `18.6 MB`: megabytes of 1,000,000 bytes, one decimal. */
export const fileSize = (bytes: number): string => `${(bytes / 1_000_000).toFixed(1)} MB`;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** `2026-11-29` as `29 Nov 2026`. */
export function publishedOn(date: string): string {
  const [y, m, d] = date.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function installersOf(release: ReleaseData): DownloadAsset[] {
  return ORDER.map((o) => {
    const a = release.assets.find(
      (x) => x.os === o.os && x.arch === o.arch && x.format === o.format,
    );
    if (!a)
      throw new Error(
        `The release has no Crsp-${release.version}-${o.os}-${o.arch}.${o.format}`,
      );
    return {
      os: a.os,
      arch: a.arch,
      format: `.${a.format}`,
      file: a.name,
      size: fileSize(a.size),
      sha256: a.sha256,
      href: a.url,
    };
  });
}
