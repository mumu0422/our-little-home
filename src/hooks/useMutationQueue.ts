import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { describeSyncFailure } from '../lib/errors';

/**
 * 一次保存动作：先 apply 出乐观界面，云端成功后用 merge 把真实结果并入已确认数据。
 * 失败时动作出队，界面自然回到云端已确认状态，并通过 onFailure 提供“重试”。
 */
export interface QueuedAction<TItem, TResult> {
  key: string;
  apply(items: TItem[]): TItem[];
  merge(items: TItem[], result: TResult): TItem[];
  run(): Promise<TResult>;
  retry(): QueuedAction<TItem, TResult>;
}

interface UseMutationQueueOptions<TItem> {
  base: TItem[] | null;
  applyBase: (updater: (current: TItem[]) => TItem[]) => void;
  onFailure: (retry: () => void) => void;
}

/**
 * 串行执行保存队列，保证云端写入顺序与用户操作顺序一致。
 * 队列未完成的部分叠加在云端已确认数据之上，所以界面即时响应，同时不会把未保存内容当成云端数据。
 */
export function useMutationQueue<TItem, TResult>({
  base,
  applyBase,
  onFailure,
}: UseMutationQueueOptions<TItem>) {
  const [queue, setQueue] = useState<QueuedAction<TItem, TResult>[]>([]);
  const runningRef = useRef(false);
  const mountedRef = useRef(true);
  const onFailureRef = useRef(onFailure);
  onFailureRef.current = onFailure;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const items = useMemo(() => {
    if (base === null) return [];
    return queue.reduce((current, action) => action.apply(current), base);
  }, [base, queue]);

  const enqueue = useCallback((action: QueuedAction<TItem, TResult>) => {
    setQueue((previous) => [...previous, action]);
  }, []);

  useEffect(() => {
    if (runningRef.current) return;
    const action = queue[0];
    if (!action) return;
    runningRef.current = true;

    Promise.resolve()
      .then(() => action.run())
      .then((result) => {
        if (!mountedRef.current) return;
        applyBase((current) => action.merge(current, result));
      })
      .catch((caught: unknown) => {
        describeSyncFailure('保存操作', caught);
        if (!mountedRef.current) return;
        onFailureRef.current(() => enqueue(action.retry()));
      })
      .finally(() => {
        runningRef.current = false;
        if (mountedRef.current) {
          setQueue((previous) => previous.filter((item) => item.key !== action.key));
        }
      });
  }, [queue, enqueue, applyBase]);

  return { items, enqueue, pendingCount: queue.length };
}
