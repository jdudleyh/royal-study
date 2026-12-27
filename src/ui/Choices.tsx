export type Choice<T> = Readonly<{ value: T; label: string }>;

type Props<T> = Readonly<{
  legend: string;
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}>;

/** A row of buttons of which exactly one is chosen. */
export function Choices<T>(props: Props<T>) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="choices">
        {props.choices.map(({ value, label }) => (
          <label key={label}>
            <input
              type="radio"
              name={props.legend}
              checked={value === props.value}
              onChange={() => props.onChange(value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
