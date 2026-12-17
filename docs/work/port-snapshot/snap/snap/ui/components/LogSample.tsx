// LOOK296: the few log lines a step row shows under itself in a timeline: a failed step's error and the lines before
// it, a running step's last three lines. Lines are plain text; an error line is marked by its tone.
export interface LogSampleLine {
  text: string;
  error?: boolean | undefined;
}

export function LogSample({
  lines,
  label,
}: {
  lines: readonly LogSampleLine[];
  label: string;
}) {
  return (
    <ol className="ds-log-sample" aria-label={label}>
      {lines.map((l, i) => (
        <li key={i} className="ds-log-sample__line" data-error={l.error || undefined}>
          {l.text}
        </li>
      ))}
    </ol>
  );
}
