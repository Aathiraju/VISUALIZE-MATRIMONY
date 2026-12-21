// app/register/ui.tsx
import type { RefItem } from "@/lib/ref-types";
import { BrandWordmark } from "@/app/ui/brand-wordmark";
import { textPrompt } from "@/app/register/prompt";

type ProgressHeaderProps = { percent: number; progressLabel: string; logoAlt?: string };

export function ProgressHeader({ percent, progressLabel, logoAlt }: ProgressHeaderProps) {
  return (
    <header className="onb-header has-progress" style={{ ["--pct" as string]: percent }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <BrandWordmark className="onb-logo" />
      <span className="onb-progress-text" data-pct={percent}>
        {progressLabel}
      </span>
      <div className="onb-progress-track">
        <div className="onb-progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </header>
  );
}

type SelectFieldProps = {
  name: string;
  label: string;
  items: RefItem[];
  defaultValue?: number | string;
  required?: boolean;
};

export function SelectField({ name, label, items, defaultValue, required }: SelectFieldProps) {
  const hasValue = defaultValue !== undefined && defaultValue !== "" && defaultValue !== 0;
  return (
    <div className="field">
      <select
        name={name}
        required={required}
        defaultValue={String(defaultValue ?? "")}
        className={hasValue ? "has-value" : ""}
      >
        <option value="" disabled />
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <label>{label}</label>
    </div>
  );
}

type TextFieldProps = {
  name: string;
  label: string;
  defaultValue?: string;
  required?: boolean;
  type?: "text" | "number";
  min?: number;
  max?: number;
};

export function TextField({ name, label, defaultValue, required, type = "text", min, max }: TextFieldProps) {
  return (
    <div className="field">
      <input
        name={name}
        type={type}
        placeholder=" "
        autoComplete="one-time-code"
        required={required}
        defaultValue={defaultValue ?? ""}
        min={min}
        max={max}
      />
      <label data-float={label}>{textPrompt(label)}</label>
    </div>
  );
}
