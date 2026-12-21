import { useEffect, useId, useRef, type ReactNode } from 'react';
import './ui.css';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Buttons at the bottom. */
  actions?: ReactNode;
  wide?: boolean;
  className?: string;
  /** A click next to the dialog closes it (for dialogs without input to lose, e.g. the search). */
  closeOnBackdrop?: boolean;
}

/** Native <dialog>: Esc closes it and focus stays inside while open (G8). */
export function Dialog({ open, onClose, title, children, actions, wide, className, closeOnBackdrop }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`dialog panel${wide ? ' dialog--wide' : ''}${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      onClose={(event) => {
        // A question on top of this dialog (nested <dialog>) closes on its own.
        if (event.target === ref.current) onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop reaches the <dialog> itself, outside its box.
        if (!closeOnBackdrop || event.target !== ref.current) return;
        const box = ref.current.getBoundingClientRect();
        const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) onClose();
      }}
      onCancel={(event) => {
        if (event.target !== ref.current) return;
        event.preventDefault();
        onClose();
      }}
    >
      {open && (
        <>
          <h2 id={titleId} className="dialog__title">
            {title}
          </h2>
          <div className="dialog__body">{children}</div>
          {actions && <div className="dialog__actions">{actions}</div>}
        </>
      )}
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel, danger, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <button type="button" className="button" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`button ${danger ? 'button--danger' : 'button--primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div>{message}</div>
    </Dialog>
  );
}

interface PromptProps {
  open: boolean;
  title: string;
  label: string;
  initial: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

/** Asks for one line of text, e.g. a new name. */
export function PromptDialog({ open, title, label, initial, confirmLabel, cancelLabel, onConfirm, onCancel }: PromptProps) {
  const formId = useId();
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <button type="button" className="button" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="submit" form={formId} className="button button--primary">
            {confirmLabel}
          </button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('value');
          if (typeof value === 'string' && value.trim()) onConfirm(value.trim());
        }}
      >
        <label className="field">
          <span className="label">{label}</span>
          <input className="input" name="value" defaultValue={initial} autoFocus required />
        </label>
      </form>
    </Dialog>
  );
}
