import { useState } from 'react';
import { KeyRound, LoaderCircle, RotateCw } from 'lucide-react';
import { BrandMark } from '../../components/Brand';
import type { ConfigIssue } from '../../config/appConfig';
import { describeSyncFailure } from '../../lib/errors';

export function SplashScreen({ message = '正在打开我们的小屋…' }: { message?: string }) {
  return (
    <main className="state-screen">
      <div className="splash-mark">
        <BrandMark size="lg" />
        <span className="splash-mark__pulse" aria-hidden="true" />
      </div>
      <p className="eyebrow">ONLY US · OUR LITTLE HOME</p>
      <h1 className="state-screen__brand-title">我们的小屋</h1>
      <p className="state-screen__loading" role="status">
        <LoaderCircle className="spin" size={15} aria-hidden="true" />
        {message}
      </p>
    </main>
  );
}

export function ConfigScreen({ issues }: { issues: ConfigIssue[] }) {
  return (
    <main className="state-screen state-screen--setup">
      <section className="setup-card">
        <BrandMark size="lg" />
        <p className="eyebrow">ALMOST THERE</p>
        <h1>小屋还差一点点布置</h1>
        <p className="setup-card__lead">把下面的配置补齐，再重新发布就好：</p>
        <ul className="setup-list">
          {issues.map((issue) => (
            <li key={`${issue.field}-${issue.message}`}>
              <code>{issue.field}</code>
              <span>{issue.message}</span>
            </li>
          ))}
        </ul>
        <p className="setup-card__hint">
          这些都是公开的前端配置，不会写入数据库密码。请按照 README 的“部署到 GitHub Pages”步骤设置仓库
          Variables；千万不要把 <code>service_role</code> 或 Secret key 填进来。
        </p>
      </section>
    </main>
  );
}

export function AuthTroubleScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="state-screen">
      <div className="state-card state-card--plain">
        <span className="state-card__icon state-card__icon--error" aria-hidden="true">
          <RotateCw size={27} strokeWidth={1.7} />
        </span>
        <h1 className="state-card__title">暂时连不上云端</h1>
        <p className="state-card__text">{message} 请检查网络后再试一次。</p>
        <button type="button" className="secondary-button" onClick={onRetry}>
          <RotateCw size={16} aria-hidden="true" />
          重新连接
        </button>
      </div>
    </main>
  );
}

export function NoAccessScreen({ email, onSignOut }: { email: string; onSignOut: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSignOut();
    } catch (caught) {
      describeSyncFailure('退出登录', caught);
      setError('退出没有成功，请检查网络后再试一次。');
      setBusy(false);
    }
  };

  return (
    <main className="state-screen">
      <div className="state-card state-card--plain">
        <span className="state-card__icon state-card__icon--locked" aria-hidden="true">
          <KeyRound size={27} strokeWidth={1.7} />
        </span>
        <p className="eyebrow">PRIVATE &amp; INVITE ONLY</p>
        <h1 className="state-card__title">这把钥匙还打不开门</h1>
        <p className="state-card__text">
          当前账号 <strong className="state-card__email">{email || '（未显示邮箱）'}</strong>{' '}
          不在小屋的两位成员名单里。这里只对白名单里的两个账号开放。
          {error ? <span className="form-error state-card__inline-error" role="alert">{error}</span> : null}
        </p>
        <button type="button" className="secondary-button" onClick={handleSignOut} disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : null}
          {busy ? '正在退出…' : '退出，换一个账号登录'}
        </button>
      </div>
    </main>
  );
}
