export type Choice<T> = Readonly<{ value: T; label: string }>;

type Props<T> = Readonly<{
  legend: string;
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  /** More of the same choices, in a row under a heading of their own. */
  group?: Readonly<{ legend: string; choices: readonly Choice<T>[] }>;
}>;

/** Buttons of which exactly one is chosen. */
export function Choices<T>(props: Props<T>) {
  const { legend, group } = props;
  const row = (choices: readonly Choice<T>[]) => (
    <div className="choices">
      {choices.map(({ value, label }) => (
        <label key={label}>
          <input
            type="radio"
            name={legend}
            checked={value === props.value}
            onChange={() => props.onChange(value)}
          />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
  return (
    <fieldset>
      <legend>{legend}</legend>
      {row(props.choices)}
      {group && (
        <fieldset className="choice-group">
          <legend>{group.legend}</legend>
          {row(group.choices)}
        </fieldset>
      )}
    </fieldset>
  );
}
