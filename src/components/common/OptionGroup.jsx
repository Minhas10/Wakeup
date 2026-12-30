import { useId } from 'react';

/** One-of-many choice built on native radio buttons, so keyboard and TalkBack work. */
export default function OptionGroup({ label, options, value, onChange }) {
  const name = useId();
  return (
    <fieldset className="card p-5">
      <legend className="sr-only">{label}</legend>
      <p aria-hidden className="mb-3 font-semibold">{label}</p>
      <div className="flex gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-line px-2 text-center text-sm font-medium text-muted has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span lang={option.lang}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
