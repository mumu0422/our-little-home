import type { ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Sheet } from './Sheet';

interface ConfirmDialogProps {
  open: boolean;
  eyebrow?: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  eyebrow = 'PLEASE CONFIRM',
  title,
  children,
  confirmLabel,
  cancelLabel = '先留着',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Sheet open={open} onClose={onCancel} eyebrow={eyebrow} title={title}>
      <div className="confirm-copy">{children}</div>
      <div className="confirm-actions">
        <button type="button" className="secondary-button" onClick={onCancel} disabled={busy} autoFocus>
          {cancelLabel}
        </button>
        <button type="button" className="danger-button" onClick={onConfirm} disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : null}
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
