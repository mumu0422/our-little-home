import { useCallback, useEffect, useRef, useState } from 'react';
import { describeSyncFailure } from '../lib/errors';

export interface CloudResource<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastSyncedAt: Date | null;
  /** 手动刷新；挂载、传入新的 reloadKey、页面重新可见或窗口重获焦点时也会自动调用。 */
  refresh: () => Promise<boolean>;
  /** 仅用于把“云端刚返回的成功结果”合并进当前数据，同时避免旧请求覆盖它。 */
  updateData: (updater: (current: T) => T) => void;
}

export function useCloudResource<T>(loader: () => Promise<T>, reloadKey = 0): CloudResource<T> {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const [data, setDataState] = useState<T | null>(null);
  const dataRef = useRef<T | null>(null);
  const revisionRef = useRef(0);
  const requestRef = useRef(0);
  const mountedRef = useRef(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async (): Promise<boolean> => {
    const requestId = ++requestRef.current;
    const revisionAtStart = revisionRef.current;
    const hasData = dataRef.current !== null;

    if (hasData) setRefreshing(true);
    else setLoading(true);

    try {
      const next = await loaderRef.current();
      if (!mountedRef.current || requestId !== requestRef.current) return false;

      // 若请求期间有保存操作已成功返回，不用这份可能较旧的读取结果覆盖它。
      if (revisionRef.current === revisionAtStart) {
        dataRef.current = next;
        setDataState(next);
      }
      setError(null);
      setLastSyncedAt(new Date());
      setLoading(false);
      setRefreshing(false);
      return true;
    } catch (caught) {
      if (!mountedRef.current || requestId !== requestRef.current) return false;
      describeSyncFailure('读取云端数据', caught);
      setError('暂时没能同步云端数据');
      setLoading(false);
      setRefreshing(false);
      return false;
    }
  }, []);

  const updateData = useCallback((updater: (current: T) => T) => {
    revisionRef.current += 1;
    setDataState((current) => {
      if (current === null) return current;
      const next = updater(current);
      dataRef.current = next;
      return next;
    });
  }, []);

  // 首次进入页面，以及父级点击“刷新云端数据”导致 reloadKey 改变时，都重新读取。
  useEffect(() => {
    void refresh();
  }, [refresh, reloadKey]);

  // 不做实时推送：切回页面或窗口重新获得焦点时再拉取，符合免费版方案。
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [refresh]);

  return { data, loading, refreshing, error, lastSyncedAt, refresh, updateData };
}
