// Dates, times and numbers, written one way (design system v1 content.md, component 28, UX-18, R5.32).
const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

function toDate(v: string | number | Date): Date {
  return v instanceof Date ? v : new Date(v);
}

export function formatDate(v: string | number | Date): string {
  const d = toDate(v);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatTime(v: string | number | Date): string {
  const d = toDate(v);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The day a moment falls on, next to `now`: today, yesterday, or neither. */
function dayWord(
  v: string | number | Date,
  now: number | Date,
): 'Today' | 'Yesterday' | null {
  const d = toDate(v);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(toDate(now)) - day(d)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return null;
}

/** "Today 14:05", "Yesterday 09:10", else "2026-11-21 14:08" (D202, UX-18). */
export function formatDateTime(
  v: string | number | Date,
  now: number | Date = Date.now(),
): string {
  const word = dayWord(v, now);
  return word ? `${word} ${formatTime(v)}` : `${formatDate(v)} ${formatTime(v)}`;
}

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

/** A date and time short enough for one table line: "Today 13:28", "Yesterday 09:10", else "18 Nov 13:28". The detail shows the full date (UX-72). */
export function formatShortDateTime(
  v: string | number | Date,
  now: number | Date = Date.now(),
): string {
  const word = dayWord(v, now);
  if (word) return `${word} ${formatTime(v)}`;
  const d = toDate(v);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${formatTime(d)}`;
}

export function formatFileStamp(v: string | number | Date): string {
  const d = toDate(v);
  return `${formatDate(d)}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

/** Digits with a space for thousands and a dot for decimals: 12 345.5 */
export function formatNumber(n: number, decimals = 0): string {
  const fixed = Math.abs(n).toFixed(decimals);
  const [whole = '0', frac] = fixed.split('.');
  const spaced = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${n < 0 ? '-' : ''}${spaced}${frac ? `.${frac}` : ''}`;
}

export function formatCount(n: number, one: string, many = `${one}s`): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];
export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${formatNumber(value, unit === 0 || value >= 100 ? 0 : 1)} ${UNITS[unit] ?? 'B'}`;
}

export function formatPercent(n: number): string {
  return `${Math.round(n)}%`;
}

/** "5 min ago", never seconds. */
export function formatAgo(v: string | number | Date, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - toDate(v).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/** The exact time first, then how long ago. */
export function formatPast(v: string | number | Date, now: number = Date.now()): string {
  return `${formatDateTime(v)} (${formatAgo(v, now)})`;
}

/** "about 2 min left", never seconds. */
export function formatTimeLeft(ms: number): string {
  const minutes = Math.ceil(Math.max(0, ms) / 60000);
  if (minutes <= 1) return 'less than 1 min left';
  if (minutes < 60) return `about ${minutes} min left`;
  return `about ${Math.round(minutes / 60)} h left`;
}

/** A length of time in short words: "45 s", "4 min 12 s", "1 h 5 min". Never negative. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total} s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60)
    return total % 60 ? `${minutes} min ${total % 60} s` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}
