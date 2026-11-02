'use client';
import { useId, useState } from 'react';
import { propertyTypeOptions } from '@luxora/contracts';
import { NativeSelect } from './ui/native-select';
import { Input } from './ui/input';

export function PropertyTypeSelect({
  value,
  onValueChange,
  id,
  required,
  disabled,
  invalid,
  describedBy,
  options = [],
}: {
  value: string;
  onValueChange: (value: string) => void;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  options?: string[];
}) {
  const generated = useId();
  const [customChosen, setCustomChosen] = useState(false);
  const known = [...new Set([...propertyTypeOptions, ...options])].sort();
  const custom = customChosen || (!!value && !known.includes(value));
  return (
    <div className="property-type-select">
      <NativeSelect
        id={id ?? generated}
        value={custom ? '__custom_type__' : value}
        required={required}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const next = event.target.value;
          setCustomChosen(next === '__custom_type__');
          onValueChange(next === '__custom_type__' ? '' : next);
        }}
      >
        <option value="" disabled={required}>
          {required ? 'Choose a property type' : 'Any type'}
        </option>
        {known.map((type) => (
          <option key={type} value={type}>
            {type}
          </option>
        ))}
        <option value="__custom_type__">Other property type…</option>
      </NativeSelect>
      {custom && (
        <Input
          className="custom-property-type"
          aria-label="Custom property type"
          placeholder="Enter property type"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          required={required}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
      )}
    </div>
  );
}
