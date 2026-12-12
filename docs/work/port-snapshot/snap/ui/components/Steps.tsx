// Component 75: numbered steps. Its own class (CRSP412): it shared `.ds-steps` with the wizard step bar, so its
// one-column grid stacked the wizard's steps one to a row on a phone, and the bar's columns laid it out sideways.
// Component 75: numbered steps. The path forward of a suggestion: what the user does, in order, one step to a line.
export function Steps({ label, steps }: { label: string; steps: readonly string[] }) {
  return (
    <ol className="ds-numsteps" aria-label={label}>
      {steps.map((step, i) => (
        <li key={step} className="ds-numsteps__item">
          <span className="ds-numsteps__number" aria-hidden="true">
            {i + 1}
          </span>
          <span className="ds-numsteps__text">{step}</span>
        </li>
      ))}
    </ol>
  );
}
