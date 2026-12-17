import { useEffect, useState } from 'react';
import { Heart, Lock, Sparkles } from 'lucide-react';
import { SyncBadge } from '../../components/SyncBadge';
import {
  daysTogether,
  formatLongDate,
  greetingFor,
  todayLabel,
} from '../../lib/date';

interface HomePageProps {
  startDate: string;
  quote: string;
  myNickname: string;
  demoMode: boolean;
  sync: {
    loading: boolean;
    refreshing: boolean;
    error: string | null;
    hasData: boolean;
    lastSyncedAt: Date | null;
    onRetry: () => void;
  };
}

/** 每 30 秒以及页面重新可见时刷新“今天”，保证跨过零点后在一起的天数自动更新。 */
function useDayClock(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return now;
}

export function HomePage({ startDate, quote, myNickname, demoMode, sync }: HomePageProps) {
  const now = useDayClock();
  const days = daysTogether(startDate, now);
  const greeting = greetingFor(now);

  return (
    <div className="page page--home">
      <section className="home-greeting" aria-label="问候">
        <p className="eyebrow">OUR LITTLE HOME</p>
        <h1 className="home-greeting__title">
          {greeting}，<span className="home-greeting__name">{myNickname}</span>
        </h1>
        <p className="home-greeting__sub">{todayLabel(now)} · 欢迎回到只属于我们的小角落。</p>
      </section>

      <SyncBadge
        demoMode={demoMode}
        loading={sync.loading}
        refreshing={sync.refreshing}
        error={sync.error}
        hasData={sync.hasData}
        lastSyncedAt={sync.lastSyncedAt}
        onRetry={sync.onRetry}
      />

      <section className="hero-days" aria-label={`我们已经在一起的第 ${days} 天`}>
        <Heart className="hero-days__doodle" size={250} strokeWidth={0.75} aria-hidden="true" />
        <span className="hero-days__spark hero-days__spark--one" aria-hidden="true" />
        <span className="hero-days__spark hero-days__spark--two" aria-hidden="true" />
        <div className="hero-days__top">
          <span className="hero-days__kicker">我们在一起的第</span>
          <span className="hero-days__tag">DAY BY DAY</span>
        </div>
        <div className="hero-days__number-row">
          <span className="hero-days__number">{days}</span>
          <span className="hero-days__unit">天</span>
        </div>
        <div className="hero-days__rule" aria-hidden="true" />
        <div className="hero-days__bottom">
          <span className="hero-days__since">从 {formatLongDate(startDate)} 开始</span>
          <span className="hero-days__stamp" aria-hidden="true">
            朝暮
            <br />
            与共
          </span>
        </div>
      </section>

      <section className="quote-card" aria-label="今日寄语">
        <div className="quote-card__head">
          <span className="quote-card__label">
            <Sparkles size={14} aria-hidden="true" />
            今日寄语
          </span>
          <span className="quote-card__en" lang="en">
            a note for us
          </span>
        </div>
        <blockquote className="quote-card__quote">{quote}</blockquote>
        <div className="quote-card__foot" aria-hidden="true">
          <span />
          <Heart size={11} fill="currentColor" />
          <span />
        </div>
      </section>

      <p className="home-footnote">
        <Lock size={13} aria-hidden="true" />
        {demoMode ? '演示内容只保存在此浏览器' : '只属于我们两个人 · 所有内容以云端为准'}
      </p>
    </div>
  );
}
