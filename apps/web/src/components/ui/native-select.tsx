'use client';

import * as React from 'react';
import { Select as Primitive } from 'radix-ui';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from 'cn';

type NativeSelectProps = Omit<React.ComponentProps<'select'>, 'size'> & { size?: 'sm' | 'default' };
type Option = { value: string; label: React.ReactNode; disabled: boolean; group?: string };
function text(children: React.ReactNode): string {
  return React.Children.toArray(children)
    .map((child) =>
      React.isValidElement<{ children?: React.ReactNode }>(child)
        ? text(child.props.children)
        : String(child),
    )
    .join('');
}
function optionsFrom(children: React.ReactNode, group?: string): Option[] {
  return React.Children.toArray(children).flatMap((child) => {
    if (
      !React.isValidElement<{
        value?: string | number;
        children?: React.ReactNode;
        disabled?: boolean;
        label?: string;
      }>(child)
    )
      return [];
    if (child.type === React.Fragment) return optionsFrom(child.props.children, group);
    if (child.type === 'optgroup' || child.type === NativeSelectOptGroup)
      return optionsFrom(child.props.children, child.props.label);
    return [
      {
        value: String(child.props.value ?? text(child.props.children)),
        label: child.props.children,
        disabled: !!child.props.disabled,
        group,
      },
    ];
  });
}

/** Shared styled select; keeps a real select for FormData, validation and reset. */
function NativeSelect({
  className,
  size = 'default',
  children,
  value,
  defaultValue,
  onChange,
  id,
  disabled,
  required,
  onInvalid,
  ...props
}: NativeSelectProps) {
  const options = optionsFrom(children);
  const initial = String(defaultValue ?? options[0]?.value ?? '');
  const [uncontrolled, setUncontrolled] = React.useState(initial);
  const [validation, setValidation] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const native = React.useRef<HTMLSelectElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const generated = React.useId();
  const controlId = id ?? generated;
  const current = value === undefined ? uncontrolled : String(value);
  const selected = options.find((option) => option.value === current);
  React.useEffect(() => {
    const form = native.current?.form;
    const reset = () => {
      setValidation('');
      setOpen(false);
      if (value === undefined) setUncontrolled(initial);
      queueMicrotask(() => {
        if (native.current) native.current.value = value === undefined ? initial : String(value);
      });
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [initial, value]);
  return (
    <div
      className={cn('uniform-select', className)}
      data-slot="native-select-wrapper"
      data-size={size}
    >
      <Primitive.Root
        value={`option:${current}`}
        disabled={disabled}
        open={open}
        onOpenChange={setOpen}
        onValueChange={(encoded) => {
          const next = encoded.slice(7);
          if (value === undefined) setUncontrolled(next);
          setValidation('');
          if (native.current) {
            native.current.value = next;
            native.current.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }}
      >
        <Primitive.Trigger
          ref={trigger}
          id={controlId}
          className="uniform-select-trigger"
          data-slot="select-trigger"
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={
            [props['aria-describedby'], validation ? `${controlId}-validation` : '']
              .filter(Boolean)
              .join(' ') || undefined
          }
          aria-invalid={validation ? true : props['aria-invalid']}
          aria-required={required || undefined}
          title={props.title}
        >
          <Primitive.Value>{selected?.label ?? (current || 'Select an option')}</Primitive.Value>
          <Primitive.Icon asChild>
            <ChevronDown size={16} aria-hidden="true" />
          </Primitive.Icon>
        </Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            className="uniform-select-content"
            position="popper"
            sideOffset={6}
            collisionPadding={12}
          >
            <Primitive.ScrollUpButton className="uniform-select-scroll">
              <ChevronUp size={16} />
            </Primitive.ScrollUpButton>
            <Primitive.Viewport className="uniform-select-viewport">
              {options.map((option) => (
                <Primitive.Item
                  key={option.value}
                  value={`option:${option.value}`}
                  disabled={option.disabled}
                  className="uniform-select-item"
                  textValue={text(option.label)}
                >
                  <Primitive.ItemText>{option.label}</Primitive.ItemText>
                  <Primitive.ItemIndicator>
                    <Check size={16} aria-hidden="true" />
                  </Primitive.ItemIndicator>
                </Primitive.Item>
              ))}
            </Primitive.Viewport>
            <Primitive.ScrollDownButton className="uniform-select-scroll">
              <ChevronDown size={16} />
            </Primitive.ScrollDownButton>
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
      <select
        {...props}
        ref={native}
        id={`${controlId}-native`}
        tabIndex={-1}
        aria-hidden="true"
        className="uniform-select-native"
        disabled={disabled}
        required={required}
        value={value === undefined ? uncontrolled : value}
        onChange={(event) => {
          if (value === undefined) setUncontrolled(event.target.value);
          onChange?.(event);
        }}
        onInvalid={(event) => {
          onInvalid?.(event);
          event.preventDefault();
          setValidation('Choose an option.');
          trigger.current?.focus();
        }}
      >
        {children}
      </select>
      {validation && (
        <p id={`${controlId}-validation`} className="field-error" role="alert">
          {validation}
        </p>
      )}
    </div>
  );
}
function NativeSelectOption(props: React.ComponentProps<'option'>) {
  return <option {...props} />;
}
function NativeSelectOptGroup(props: React.ComponentProps<'optgroup'>) {
  return <optgroup {...props} />;
}
export { NativeSelect, NativeSelectOption, NativeSelectOptGroup };
