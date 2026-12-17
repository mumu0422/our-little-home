import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <section className="empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        <Icon size={27} strokeWidth={1.65} />
      </div>
      <h2 className="empty-state__title">{title}</h2>
      <p className="empty-state__text">{description}</p>
    </section>
  );
}
