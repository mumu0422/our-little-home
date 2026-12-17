import { useCallback, useEffect, useRef, useState } from 'react';
import type { Message, MessagePage } from '../../domain/models';
import { useCloudResource } from '../../hooks/useCloudResource';
import { describeSyncFailure } from '../../lib/errors';
import { newId } from '../../lib/id';
import type { Backend } from '../../services/types';
import { useToast } from '../../components/ToastProvider';

export const MESSAGE_MAX_LENGTH = 300;
export const MESSAGE_PAGE_SIZE = 12;

export interface PendingMessage {
  id: string;
  content: string;
  createdAt: string;
  status: 'sending' | 'failed';
}

function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return Array.from(byId.values()).sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
}

export function useMessages(backend: Backend, reloadKey: number) {
  const { showToast } = useToast();
  const resource = useCloudResource<MessagePage>(
    useCallback(
      () => backend.messages.list({ limit: MESSAGE_PAGE_SIZE, offset: 0 }),
      [backend],
    ),
    reloadKey,
  );
  const { data, updateData } = resource;
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // 如果刷新后云端已经出现了某条待发送留言（例如上次其实发送成功、只是响应丢了），
  // 就把对应的待发送卡片收起，避免同一条留言显示两遍。
  useEffect(() => {
    if (!data) return;
    const confirmedIds = new Set(data.items.map((message) => message.id));
    setPending((previous) => {
      const next = previous.filter((message) => !confirmedIds.has(message.id));
      return next.length === previous.length ? previous : next;
    });
  }, [data]);

  const deliver = useCallback(
    async (message: PendingMessage) => {
      setPending((previous) =>
        previous.map((item) => (item.id === message.id ? { ...item, status: 'sending' } : item)),
      );
      try {
        const saved = await backend.messages.create({ id: message.id, content: message.content });
        if (!mountedRef.current) return;
        updateData((current) => ({
          items: mergeMessages(current.items, [saved]),
          hasMore: current.hasMore,
        }));
        setPending((previous) => previous.filter((item) => item.id !== message.id));
      } catch (caught) {
        describeSyncFailure('发布留言', caught);
        if (!mountedRef.current) return;
        setPending((previous) =>
          previous.map((item) => (item.id === message.id ? { ...item, status: 'failed' } : item)),
        );
        showToast({
          kind: 'error',
          message: '留言没有发出去，内容还留着，再试一次吧。',
          actionLabel: '重试',
          onAction: () => {
            void deliver(message);
          },
        });
      }
    },
    [backend, showToast, updateData],
  );

  const sendMessage = useCallback(
    (rawContent: string): boolean => {
      const content = rawContent.trim();
      if (!content || content.length > MESSAGE_MAX_LENGTH) return false;
      const message: PendingMessage = {
        id: newId(),
        content,
        createdAt: new Date().toISOString(),
        status: 'sending',
      };
      setPending((previous) => [message, ...previous]);
      void deliver(message);
      return true;
    },
    [deliver],
  );

  const retryPending = useCallback(
    (id: string) => {
      const message = pending.find((item) => item.id === id);
      if (message && message.status === 'failed') void deliver(message);
    },
    [deliver, pending],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !data || !data.hasMore) return;
    setLoadingMore(true);
    setLoadMoreError(false);
    const offset = data.items.length;
    try {
      const page = await backend.messages.list({ limit: MESSAGE_PAGE_SIZE, offset });
      if (!mountedRef.current) return;
      updateData((current) => ({
        items: mergeMessages(current.items, page.items),
        hasMore: page.hasMore,
      }));
    } catch (caught) {
      describeSyncFailure('加载更早留言', caught);
      if (!mountedRef.current) return;
      setLoadMoreError(true);
    } finally {
      if (mountedRef.current) setLoadingMore(false);
    }
  }, [backend, data, loadingMore, updateData]);

  return {
    messages: data?.items ?? [],
    hasMore: data?.hasMore ?? false,
    pending,
    loading: resource.loading,
    refreshing: resource.refreshing,
    error: resource.error,
    hasLoaded: data !== null,
    lastSyncedAt: resource.lastSyncedAt,
    loadingMore,
    loadMoreError,
    refresh: resource.refresh,
    sendMessage,
    retryPending,
    loadMore,
  };
}
