'use client';

import { Button as ShadcnButton } from './ui/button';
import { Textarea as ShadcnTextarea } from './ui/textarea';
import { NativeSelect } from './ui/native-select';
import { Input as ShadcnInput } from './ui/input';
import { Dialog as DialogPrimitive } from 'radix-ui';
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type Ref,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

export function Button({
  variant = 'secondary',
  loading = false,
  children,
  className = '',
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <ShadcnButton
      variant={
        variant === 'primary'
          ? 'default'
          : variant === 'danger'
            ? 'destructive'
            : variant === 'quiet'
              ? 'ghost'
              : 'outline'
      }
      type="button"
      {...props}
      className={`button button-${variant} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </ShadcnButton>
  );
}

type FieldProps = { label: string; hint?: string; error?: string };
export function Input({
  label,
  hint,
  error,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <ShadcnInput
        {...props}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [props['aria-describedby'], hint && `${fieldId}-hint`, error && `${fieldId}-error`]
            .filter(Boolean)
            .join(' ') || undefined
        }
      />
      {hint && (
        <p className="field-hint" id={`${fieldId}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${fieldId}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
export function Select({
  label,
  hint,
  error,
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & FieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <NativeSelect
        {...props}
        size="default"
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [props['aria-describedby'], hint && `${fieldId}-hint`, error && `${fieldId}-error`]
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        {children}
      </NativeSelect>
      {hint && (
        <p className="field-hint" id={`${fieldId}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${fieldId}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
export function Textarea({
  label,
  hint,
  error,
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <ShadcnTextarea
        {...props}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [props['aria-describedby'], hint && `${fieldId}-hint`, error && `${fieldId}-error`]
            .filter(Boolean)
            .join(' ') || undefined
        }
      />
      {hint && (
        <p className="field-hint" id={`${fieldId}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${fieldId}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
export function Checkbox({
  label,
  id,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string }) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <label className="checkbox" htmlFor={fieldId}>
      <input {...props} type="checkbox" id={fieldId} />
      <span>{label}</span>
    </label>
  );
}
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'error' | 'pending';
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {tone !== 'neutral' && (
        <span aria-hidden="true">{tone === 'success' ? '✓' : tone === 'error' ? '!' : '◷'}</span>
      )}
      {children}
    </span>
  );
}
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}
export function Skeleton({ label = 'Loading', lines = 3 }: { label?: string; lines?: number }) {
  return (
    <div role="status" className="skeleton-group">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div aria-hidden="true" className="skeleton" key={i} />
      ))}
    </div>
  );
}
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-mark" aria-hidden="true">
        —
      </span>
      <h3>{title}</h3>
      <div className="state-description">{children}</div>
      {action}
    </div>
  );
}
export function ErrorState({
  title = 'Something went wrong',
  children,
  onRetry,
}: {
  title?: string;
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className="error-state" role="alert">
      <h3>{title}</h3>
      <div className="state-description">{children}</div>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export type TableColumn<T> = { key: string; label: string; render: (row: T) => ReactNode };
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  return (
    <div className="table-frame">
      <table className="data-table" role="table">
        <caption>{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((col) => (
              <th scope="col" role="columnheader" key={col.key}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr role="row" key={rowKey(row)}>
              {columns.map((col) => (
                <td role="cell" key={col.key}>
                  <span className="cell-label" aria-hidden="true">
                    {col.label}
                  </span>
                  <span>{col.render(row)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="table-empty">No records to display.</p>}
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  drawer = false,
  className = '',
  initialFocus,
  restoreFocus,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  drawer?: boolean;
  className?: string;
  initialFocus?: string;
  restoreFocus?: () => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="modal-backdrop" />
        <DialogPrimitive.Content
          className={`${drawer ? 'dialog drawer' : 'dialog'} ${className}`.trim()}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          onCloseAutoFocus={(event) => {
            if (restoreFocus) {
              event.preventDefault();
              restoreFocus();
            } else if (opener.current?.isConnected) {
              event.preventDefault();
              opener.current.focus();
            }
          }}
          onOpenAutoFocus={(event) => {
            opener.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            if (initialFocus) {
              const target = event.currentTarget;
              if (target instanceof HTMLElement) {
                event.preventDefault();
                target.querySelector<HTMLElement>(initialFocus)?.focus();
              }
            }
          }}
        >
          <div className="dialog-head">
            <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="quiet" aria-label={`Close ${title}`}>
                ✕
              </Button>
            </DialogPrimitive.Close>
          </div>
          {description && (
            <DialogPrimitive.Description className="muted">
              {description}
            </DialogPrimitive.Description>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export function Drawer(props: Omit<Parameters<typeof Dialog>[0], 'drawer'>) {
  return <Dialog {...props} drawer />;
}

type Toast = { id: number; message: string; tone: 'success' | 'error' };
const ToastContext = createContext<(message: string, tone?: Toast['tone']) => void>(
  () => undefined,
);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  return (
    <ToastContext.Provider
      value={(message, tone = 'success') => {
        const toast = { id: ++next.current, message, tone };
        setToasts((previous) => [...previous.slice(-3), toast]);
      }}
    >
      {children}
      <div className="toast-region" aria-label="Notifications">
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {toasts.at(-1)?.message}
        </div>
        {toasts.map((toast) => (
          <div className="toast" key={toast.id}>
            <Badge tone={toast.tone}>{toast.tone === 'success' ? 'Success' : 'Error'}</Badge>
            <p>{toast.message}</p>
            <Button
              variant="quiet"
              aria-label={`Dismiss ${toast.message}`}
              onClick={() =>
                setToasts((previous) => previous.filter((item) => item.id !== toast.id))
              }
            >
              ✕
            </Button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export function useToast() {
  return useContext(ToastContext);
}
