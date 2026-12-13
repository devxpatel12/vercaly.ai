"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

export type ComboboxOption = { value: string; label: string };

/**
 * Searchable single-choice picker over the shadcn Combobox. Controlled by the option's
 * `value`; `name` submits it in a plain form (so GET filter forms keep working).
 */
export function OptionCombobox({
  id,
  name,
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  ariaLabel,
  className,
  disabled,
}: {
  id?: string;
  name?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  /** Needed when there is no visible <label> for the input. */
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const selected = options.find((o) => o.value === value) ?? null;
  return (
    <Combobox
      name={name}
      items={options}
      value={selected}
      onValueChange={(o) => o && onValueChange(o.value)}
      itemToStringLabel={(o) => o.label}
      itemToStringValue={(o) => o.value}
      isItemEqualToValue={(a, b) => a.value === b.value}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        aria-label={ariaLabel}
        placeholder={placeholder}
        // Select the current label on focus so typing replaces it instead of appending.
        onFocus={(e) => e.currentTarget.select()}
        className={className}
        disabled={disabled}
      />
      <ComboboxContent>
        <ComboboxEmpty>No results found.</ComboboxEmpty>
        <ComboboxList>
          {(o: ComboboxOption) => (
            <ComboboxItem key={o.value} value={o}>
              {o.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
