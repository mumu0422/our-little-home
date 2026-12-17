import { CloudOff, RotateCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title = '暂时没连上云端',
  description = '请检查网络后再试一次。这里没有离线副本，你们看到的内容始终以云端为准。',
  onRetry,
  retryLabel = '重新加载',
}: ErrorStateProps) {
  return (
    <section className="state-card" role="alert">
      <div className="state-card__icon state-card__icon--error" aria-hidden="true">
        <CloudOff size={28} strokeWidth={1.7} />
      </div>
      <h2 className="state-card__title">{title}</h2>
      <p className="state-card__text">{description}</p>
      <button type="button" className="secondary-button" onClick={onRetry}>
        <RotateCw size={16} aria-hidden="true" />
        {retryLabel}
      </button>
    </section>
  );
}
