import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';

export type ToastKind = 'error' | 'success' | 'info';

export interface ToastOptions {
  kind?: ToastKind;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** 毫秒；传 null 表示一直显示到用户操作或关闭。 */
  duration?: number | null;
}

interface ToastItem extends Required<Pick<ToastOptions, 'kind' | 'message'>> {
  id: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
  dismissToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS = {
  error: CircleAlert,
  success: CircleCheck,
  info: Info,
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      const kind = options.kind ?? 'info';
      const item: ToastItem = {
        id: Date.now() + Math.random(),
        kind,
        message: options.message,
        actionLabel: options.actionLabel,
        onAction: options.onAction,
      };
      setToast(item);

      // 带“重试”的错误提示不自动消失，避免用户还没看清就错过重试机会。
      const duration =
        options.duration !== undefined
          ? options.duration
          : kind === 'error'
            ? 7000
            : kind === 'success'
              ? 2400
              : 3600;
      if (duration !== null) {
        timerRef.current = setTimeout(() => {
          setToast((current) => (current?.id === item.id ? null : current));
          timerRef.current = null;
        }, duration);
      }
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const Icon = toast ? ICONS[toast.kind] : null;

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast && Icon ? (
          <div
            key={toast.id}
            className={`toast toast--${toast.kind}`}
            role={toast.kind === 'error' ? 'alert' : 'status'}
          >
            <Icon className="toast__icon" size={19} aria-hidden="true" />
            <p className="toast__message">{toast.message}</p>
            {toast.actionLabel && toast.onAction ? (
              <button
                type="button"
                className="toast__action"
                onClick={() => {
                  const action = toast.onAction;
                  dismissToast();
                  action?.();
                }}
              >
                {toast.actionLabel}
              </button>
            ) : null}
            <button type="button" className="toast__close" onClick={dismissToast} aria-label="关闭提示">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast 必须在 ToastProvider 内使用');
  return context;
}
