import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: ReactNode;
}

/**
 * 移动端底部抽屉 / 桌面端居中卡片，使用原生 <dialog> 获得焦点圈定、Esc 关闭和顶层显示。
 * 通过 portal 挂到 body，不会被困在桌面预览的圆角滚动容器里。
 */
export function Sheet({ open, onClose, eyebrow, title, children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onCloseRef.current();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet__panel">
        <div className="sheet__handle" aria-hidden="true" />
        <header className="sheet__header">
          <div>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 id={titleId} className="sheet__title">
              {title}
            </h2>
          </div>
          <button type="button" className="icon-button sheet__close" onClick={onClose} aria-label="关闭">
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="sheet__content">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
