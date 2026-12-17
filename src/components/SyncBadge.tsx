import { Cloud, CloudOff, LoaderCircle, Sparkles } from 'lucide-react';
import { formatClockTime } from '../lib/date';

interface SyncBadgeProps {
  demoMode: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  hasData: boolean;
  lastSyncedAt: Date | null;
  onRetry: () => void;
}

/** 页面内的同步状态条：明确告诉用户当前看到的是云端数据、正在同步，还是需要重试。 */
export function SyncBadge({ demoMode, loading, refreshing, error, hasData, lastSyncedAt, onRetry }: SyncBadgeProps) {
  if (demoMode) {
    return (
      <p className="sync-badge sync-badge--demo" role="note">
        <Sparkles size={13} aria-hidden="true" />
        <span>演示模式 · 数据只保存在此浏览器，不会同步到其他设备</span>
      </p>
    );
  }

  if (error && hasData) {
    return (
      <button type="button" className="sync-badge sync-badge--error" onClick={onRetry}>
        <CloudOff size={14} aria-hidden="true" />
        <span>同步失败 · 正在显示上次的云端内容，点此重试</span>
      </button>
    );
  }

  if (error && !hasData) return null;

  if (loading || refreshing) {
    return (
      <p className="sync-badge" role="status">
        <LoaderCircle className="spin" size={13} aria-hidden="true" />
        <span>正在同步云端…</span>
      </p>
    );
  }

  return (
    <p className="sync-badge" role="status">
      <Cloud size={14} aria-hidden="true" />
      <span>云端已同步{lastSyncedAt ? ` · ${formatClockTime(lastSyncedAt)}` : ''}</span>
    </p>
  );
}
