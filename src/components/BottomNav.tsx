import { HeartHandshake, Home, ListChecks, MessageCircle, type LucideIcon } from 'lucide-react';
import type { TabId } from '../app/tabs';

interface BottomNavProps {
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
}

const NAV_ITEMS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: '首页', icon: Home },
  { id: 'tasks', label: '任务', icon: ListChecks },
  { id: 'messages', label: '留言', icon: MessageCircle },
  { id: 'promises', label: '约定', icon: HeartHandshake },
];

export function BottomNav({ activeTab, onNavigate }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="主要导航">
      <div className="bottom-nav__inner">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              className={`nav-item${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(id)}
            >
              <Icon size={21} strokeWidth={active ? 2.15 : 1.75} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
