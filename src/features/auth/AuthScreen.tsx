import { useId, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  Heart,
  LoaderCircle,
  Lock,
  Mail,
  Sparkles,
} from 'lucide-react';
import { friendlyAuthError } from '../../lib/errors';

interface AuthScreenProps {
  demoMode: boolean;
  onSignIn: (email: string, password: string) => Promise<unknown>;
}

export function AuthScreen({ demoMode, onSignIn }: AuthScreenProps) {
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState(demoMode ? 'me@demo.love' : '');
  const [password, setPassword] = useState(demoMode ? 'ourhome2026' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('请填写正确的邮箱地址。');
      return;
    }
    if (!password) {
      setError('请输入密码。');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSignIn(trimmedEmail, password);
    } catch (caught) {
      setError(friendlyAuthError(caught));
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-screen">
      <div className="auth-ambient" aria-hidden="true">
        <span className="auth-ambient__circle auth-ambient__circle--one" />
        <span className="auth-ambient__circle auth-ambient__circle--two" />
        <span className="auth-ambient__word">us.</span>
      </div>

      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-emblem" aria-hidden="true">
          <span className="auth-emblem__shape auth-emblem__shape--a">我</span>
          <span className="auth-emblem__shape auth-emblem__shape--b">你</span>
          <span className="auth-emblem__heart">
            <Heart size={17} fill="currentColor" strokeWidth={1.8} />
          </span>
        </div>
        <p className="eyebrow">ONLY US · 只属于我们</p>
        <h1 id="auth-title" className="auth-title">
          我们的小屋
        </h1>
        <p className="auth-tagline">隔着距离，也一起生活。</p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor={emailId}>邮箱</label>
            <div className="auth-input">
              <Mail size={17} aria-hidden="true" />
              <input
                id={emailId}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
                aria-invalid={error ? true : undefined}
              />
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor={passwordId}>密码</label>
            <div className="auth-input">
              <Lock size={17} aria-hidden="true" />
              <input
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="输入你们的登录密码"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={submitting}
                aria-invalid={error ? true : undefined}
              />
              <button
                type="button"
                className="auth-input__toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error ? (
            <p className="auth-error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? (
              <>
                <LoaderCircle className="spin" size={18} aria-hidden="true" />
                正在开门…
              </>
            ) : (
              <>
                进入小屋
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        {demoMode ? (
          <div className="auth-demo-note" role="note">
            <Sparkles size={15} aria-hidden="true" />
            <p>
              <strong>演示模式</strong>：已填入阿慕的演示账号，直接点“进入小屋”即可。数据只保存在此浏览器，不会同步到另一台设备。
            </p>
          </div>
        ) : null}

        <p className="auth-footnote">
          <Lock size={13} aria-hidden="true" />
          这里没有公开注册，只有被邀请的我们。
        </p>
      </section>

      <p className="auth-bottom-mark" aria-hidden="true">
        two of us · one little home
      </p>
    </main>
  );
}
