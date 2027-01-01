interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="portal-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="portal-modal confirm-dialog"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 440, padding: '24px 26px' }}
      >
        <h3 id="confirm-dialog-title" style={{ margin: 0, fontSize: 20 }}>
          {title}
        </h3>
        <p style={{ margin: '10px 0 22px', fontSize: 14.5, lineHeight: 1.55, color: 'var(--soc-muted)' }}>
          {message}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="society-button society-button--secondary"
            style={{ padding: '8px 16px', fontSize: 13.5 }}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`society-button${danger ? ' confirm-dialog__btn--danger' : ''}`}
            style={{ padding: '8px 16px', fontSize: 13.5 }}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
