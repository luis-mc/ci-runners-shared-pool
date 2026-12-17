// Component 120 (LOOK219, D356): the name field with suggestions. A real, prefilled value (the default name), a theme
// choice for a random name (comics, manga, fruits, vegetables, colours), a "New name" button that draws another name
// of the theme, a "Default name" button that puts the default back, and free text that is always allowed. A name that is
// taken in the pool gets -2, -3; a runner name that holds a character GitHub does not allow shows the cleaned name.
// One shared part for "Add a machine" and for every "Add runners" form. The page passes data only.
import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { Segmented } from './Controls';
import { TextField } from './Fields';
import { checkName, randomName } from './names';
import { NAME_THEMES, type NameTheme } from './nameWords';

export interface NameFieldLabels {
  theme: string;
  themes: Readonly<Record<NameTheme, string>>;
  newName: string;
  newNameReason: string;
  defaultName: string;
  defaultNameReason: string;
  /** The typed text is not a valid runner name: say what it becomes. */
  invalid: (cleaned: string) => string;
  /** The name is taken in the pool: say what it becomes. */
  taken: (name: string) => string;
  /** Several runners are added at once: list their names. */
  names: (names: readonly string[]) => string;
}

export const DEFAULT_NAME_FIELD_LABELS: NameFieldLabels = {
  theme: 'Names from',
  themes: {
    default: 'Default',
    comics: 'Comics',
    manga: 'Manga',
    fruits: 'Fruits',
    vegetables: 'Vegetables',
    colours: 'Colours',
  },
  newName: 'New name',
  newNameReason: 'Pick Comics, Manga, Fruits, Vegetables or Colours first.',
  defaultName: 'Default name',
  defaultNameReason: 'It is the default name now.',
  invalid: (cleaned) =>
    `A runner name has letters, digits, - and _ only. It will be called ${cleaned}.`,
  taken: (name) => `That name is taken in the pool. It will be called ${name}.`,
  names: (names) => `Names: ${names.join(', ')}.`,
};

export interface NameFieldProps {
  label: string;
  help?: string | undefined;
  /** The name as typed. The page keeps it and reads the final name with `checkName` (or from `onName`). */
  value: string;
  onChange: (value: string) => void;
  /** The default name: the field shows it until the person changes it, and "Default name" puts it back. */
  defaultName: string;
  /** Names that exist in the pool (machines, or runners); a clash gets a suffix. */
  taken: readonly string[];
  /** A runner name: only letters, digits, - and _ ; a machine name is free text. */
  strict?: boolean | undefined;
  /** Runners added at once: the names that will be made are listed under the field. */
  preview?: readonly string[] | undefined;
  /** The random source (a test passes its own). */
  rand?: (() => number) | undefined;
  labels?: NameFieldLabels | undefined;
}

export function NameField({
  label,
  help,
  value,
  onChange,
  defaultName,
  taken,
  strict = false,
  preview,
  rand,
  labels = DEFAULT_NAME_FIELD_LABELS,
}: NameFieldProps) {
  const [theme, setTheme] = useState<NameTheme>('default');
  const [touched, setTouched] = useState(false);
  const last = useRef(value);
  last.current = value;
  // Until the person changes the name, the field follows the default (the system or the machine changed).
  useEffect(() => {
    if (!touched && last.current !== defaultName) onChange(defaultName);
  }, [touched, defaultName, onChange]);
  const check = checkName(value, taken, strict);
  const atDefault = theme === 'default' && value === defaultName;
  const draw = (th: NameTheme) => randomName(th, taken, rand, defaultName);
  return (
    <div className="ds-name-field">
      <TextField
        label={label}
        help={help}
        value={value}
        onChange={(v) => {
          setTouched(true);
          onChange(v);
        }}
        width="full"
      />
      <Segmented<NameTheme>
        label={labels.theme}
        allLabel={null}
        value={theme}
        onChange={(v) => {
          if (!v) return;
          setTheme(v);
          setTouched(v !== 'default');
          onChange(draw(v));
        }}
        options={NAME_THEMES.map((t) => ({ value: t, label: labels.themes[t] }))}
      />
      <div className="ds-name-field__actions">
        <Button
          disabled={theme === 'default'}
          reason={labels.newNameReason}
          reasonQuiet
          onPress={() => {
            setTouched(true);
            onChange(draw(theme));
          }}
        >
          {labels.newName}
        </Button>
        <Button
          disabled={atDefault}
          reason={labels.defaultNameReason}
          reasonQuiet
          onPress={() => {
            setTheme('default');
            setTouched(false);
            onChange(defaultName);
          }}
        >
          {labels.defaultName}
        </Button>
      </div>
      {strict && check.cleaned ? (
        <p className="ds-field__help" role="status">
          {labels.invalid(check.name)}
        </p>
      ) : check.renamed ? (
        <p className="ds-field__help" role="status">
          {labels.taken(check.name)}
        </p>
      ) : null}
      {preview && preview.length > 1 ? (
        <p className="ds-field__help">{labels.names(preview)}</p>
      ) : null}
    </div>
  );
}
