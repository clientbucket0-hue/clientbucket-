/*
 * From Uiverse.io by Cksunandh - https://uiverse.io/Cksunandh/empty-duck-87
 * MIT License, Copyright (c) Cksunandh (Sunandh ck)
 */

interface CategoryRadioStripProps {
  allLabel: string;
  categories: readonly string[];
  value: string;
  onChange: (value: string) => void;
}

export function CategoryRadioStrip({
  allLabel,
  categories,
  value,
  onChange,
}: CategoryRadioStripProps) {
  const options = [
    { value: 'ALL', label: allLabel },
    ...categories.map((cat) => ({ value: cat, label: cat })),
  ];

  return (
    <div className="cb-uiverse-radio-group" role="radiogroup" aria-label="Store categories">
      <form
        className="cb-uiverse-radio-form"
        onSubmit={(e) => e.preventDefault()}
      >
        {options.map((opt) => (
          <label key={opt.value} className="cb-uiverse-radio-label">
            <input
              type="radio"
              name="cb-category-band"
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
              className="cb-uiverse-radio-input"
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </form>
    </div>
  );
}
