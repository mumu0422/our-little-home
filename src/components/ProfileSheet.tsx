import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Heart, LoaderCircle, LogOut, ShieldCheck } from 'lucide-react';
import type { Member } from '../domain/models';
import { describeSyncFailure } from '../lib/errors';
import { Sheet } from './Sheet';
import { useToast } from './ToastProvider';

interface ProfileSheetProps {
  open: boolean;
  onClose: () => void;
  me: Member;
  partner?: Member;
  email: string;
  demoMode: boolean;
  onSaveNickname: (nickname: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

const NICKNAME_MAX_LENGTH = 12;

function initialOf(nickname: string): string {
  return Array.from(nickname.trim())[0] ?? '♡';
}

export function ProfileSheet({
  open,
  onClose,
  me,
  partner,
  email,
  demoMode,
  onSaveNickname,
  onSignOut,
}: ProfileSheetProps) {
  const inputId = useId();
  const { showToast } = useToast();
  const [draft, setDraft] = useState(me.nickname);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (open) {
      setDraft(me.nickname);
      setError(null);
    }
  }, [open, me.nickname]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || signingOut) return;
    const nickname = draft.trim();
    const length = Array.from(nickname).length;
    if (!nickname) {
      setError('昵称不能是空的。');
      return;
    }
    if (length > NICKNAME_MAX_LENGTH) {
      setError(`昵称最多 ${NICKNAME_MAX_LENGTH} 个字。`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveNickname(nickname);
      if (!mountedRef.current) return;
      showToast({ kind: 'success', message: '昵称已经更新，TA 那边也会看到。' });
      onClose();
    } catch (caught) {
      describeSyncFailure('修改昵称', caught);
      if (!mountedRef.current) return;
      setError('昵称没有保存成功，请检查网络后再点一次“保存昵称”。');
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut || saving) return;
    setSigningOut(true);
    setError(null);
    try {
      await onSignOut();
      onClose();
    } catch (caught) {
      describeSyncFailure('退出登录', caught);
      if (!mountedRef.current) return;
      setError('退出登录没有成功，请检查网络后再试一次。');
      setSigningOut(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} eyebrow="PROFILE" title="我的小屋名片">
      <div className="profile-pair">
        <div className="profile-person">
          <span className={`avatar avatar--slot-${me.slot}`} aria-hidden="true">
            {initialOf(me.nickname)}
          </span>
          <span className="profile-person__copy">
            <span className="profile-person__role">我</span>
            <strong>{me.nickname}</strong>
            <span className="profile-person__email">{email || '已登录'}</span>
          </span>
        </div>
        {partner ? (
          <>
            <span className="profile-pair__heart" aria-hidden="true">
              <Heart size={14} fill="currentColor" />
            </span>
            <div className="profile-person profile-person--partner">
              <span className={`avatar avatar--slot-${partner.slot}`} aria-hidden="true">
                {initialOf(partner.nickname)}
              </span>
              <span className="profile-person__copy">
                <span className="profile-person__role">TA</span>
                <strong>{partner.nickname}</strong>
                <span className="profile-person__email">另一个人</span>
              </span>
            </div>
          </>
        ) : null}
      </div>

      <form className="profile-form" onSubmit={handleSave} noValidate>
        <label className="field-label" htmlFor={inputId}>
          我的昵称
        </label>
        <input
          id={inputId}
          className="text-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={24}
          autoComplete="nickname"
          disabled={saving || signingOut}
          aria-invalid={error ? true : undefined}
        />
        <p className="field-hint">留言时会显示这个名字，TA 也会看到。</p>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="primary-button primary-button--full" disabled={saving || signingOut}>
          {saving ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : null}
          {saving ? '正在保存…' : '保存昵称'}
        </button>
      </form>

      <div className="profile-note">
        <ShieldCheck size={19} aria-hidden="true" />
        <div>
          <strong>只属于你们两个人</strong>
          <p>
            {demoMode
              ? '当前是演示模式，内容只保存在这台设备的浏览器里，不会同步到另一台手机。'
              : '内容保存在云端，只有名单里的两个账号能看到。回到页面会自动取回最新内容；如果提示保存失败，内容会恢复到云端版本，点“重试”就好。'}
          </p>
        </div>
      </div>

      <button
        type="button"
        className="signout-button"
        onClick={handleSignOut}
        disabled={signingOut || saving}
      >
        {signingOut ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <LogOut size={17} aria-hidden="true" />}
        {signingOut ? '正在退出…' : '退出登录'}
      </button>
    </Sheet>
  );
}
