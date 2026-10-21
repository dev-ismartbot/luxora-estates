'use client';
import type { PropertySpecifications } from '@luxora/contracts';
import { Button, Input, Select } from './ui';
export function AreaEditor({
  areas,
  onChange,
  disabled = false,
}: {
  areas: PropertySpecifications['areas'];
  disabled?: boolean;
  onChange: (areas: PropertySpecifications['areas']) => void;
}) {
  return (
    <section className="area-editor">
      <h3>Area measurements</h3>
      <p className="field-hint">Keep carpet, built-up, saleable and plot measurements separate.</p>
      {areas.map((area, index) => (
        <div className="form-grid" key={index}>
          <Input
            disabled={disabled}
            label={`Area ${index + 1}`}
            type="number"
            min="0.0001"
            step="0.0001"
            required
            value={area.amount}
            onChange={(event) =>
              onChange(
                areas.map((item, i) =>
                  i === index ? { ...item, amount: event.target.value } : item,
                ),
              )
            }
          />
          <Select
            disabled={disabled}
            label="Unit"
            value={area.unit}
            onChange={(event) =>
              onChange(
                areas.map((item, i) =>
                  i === index ? { ...item, unit: event.target.value as 'sqm' } : item,
                ),
              )
            }
          >
            {['sqft', 'sqm', 'acre', 'hectare'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </Select>
          <Select
            disabled={disabled}
            label="Measurement basis"
            value={area.basis}
            onChange={(event) =>
              onChange(
                areas.map((item, i) =>
                  i === index ? { ...item, basis: event.target.value as 'carpet' } : item,
                ),
              )
            }
          >
            {['carpet', 'built_up', 'saleable', 'plot'].map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </Select>
          <Button disabled={disabled} onClick={() => onChange(areas.filter((_, i) => i !== index))}>
            Remove measurement
          </Button>
        </div>
      ))}
      <Button
        disabled={disabled || areas.length >= 4}
        onClick={() => onChange([...areas, { amount: '', unit: 'sqm', basis: 'carpet' }])}
      >
        Add measurement
      </Button>
    </section>
  );
}
