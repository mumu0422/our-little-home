import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { startYear } from '../lib/date';
import { BrandMark } from './Brand';

interface TopBarProps {
  startDate: string;
  myNickname: string;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenProfile: () => void;
  onGoHome: () => void;
}

export function TopBar({ startDate, myNickname, refreshing, onRefresh, onOpenProfile, onGoHome }: TopBarProps) {
  const [justClicked, setJustClicked] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  const handleRefresh = () => {
    setJustClicked(true);
    onRefresh();
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setJustClicked(false);
      timerRef.current = null;
    }, 800);
  };

  return (
    <header className="topbar">
      <button type="button" className="brand-button" onClick={onGoHome} aria-label="我们的小屋 · 回到首页">
        <BrandMark />
        <span className="brand-copy">
          <span className="brand-copy__name">我们的小屋</span>
          <span className="brand-copy__sub">ONLY US · SINCE {startYear(startDate)}</span>
        </span>
      </button>
      <div className="topbar__actions">
        <button
          type="button"
          className="icon-button"
          onClick={handleRefresh}
          aria-label="刷新云端数据"
          title="刷新云端数据"
        >
          <RefreshCw size={18} className={refreshing || justClicked ? 'spin' : undefined} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="profile-trigger"
          onClick={onOpenProfile}
          aria-label="打开我的名片与设置"
          title="我的名片"
        >
          <span className="profile-trigger__initial" aria-hidden="true">
            {Array.from(myNickname.trim())[0] ?? '♡'}
          </span>
          <span className="profile-trigger__dot" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
