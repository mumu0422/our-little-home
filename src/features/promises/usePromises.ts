import { useCallback } from 'react';
import type { PromiseItem } from '../../domain/models';
import { useCloudResource } from '../../hooks/useCloudResource';
import { useMutationQueue, type QueuedAction } from '../../hooks/useMutationQueue';
import { newId } from '../../lib/id';
import type { Backend } from '../../services/types';
import { useToast } from '../../components/ToastProvider';

type PromiseResult = { kind: 'upsert'; promise: PromiseItem };
type PromiseAction = QueuedAction<PromiseItem, PromiseResult>;

function sortPromises(items: PromiseItem[]): PromiseItem[] {
  return items
    .slice()
    .sort(
      (a, b) =>
        a.position - b.position ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

function upsertPromise(items: PromiseItem[], promise: PromiseItem): PromiseItem[] {
  const exists = items.some((item) => item.id === promise.id);
  return sortPromises(exists ? items.map((item) => (item.id === promise.id ? promise : item)) : [...items, promise]);
}

export const PROMISE_MAX_LENGTH = 120;

export function usePromises(backend: Backend, reloadKey: number) {
  const { showToast } = useToast();
  const resource = useCloudResource<PromiseItem[]>(
    useCallback(() => backend.promises.list(), [backend]),
    reloadKey,
  );

  const onFailure = useCallback(
    (retry: () => void) => {
      showToast({
        kind: 'error',
        message: '约定没有保存成功，已恢复到云端内容。',
        actionLabel: '重试',
        onAction: retry,
      });
    },
    [showToast],
  );

  const { items, enqueue } = useMutationQueue<PromiseItem, PromiseResult>({
    base: resource.data,
    applyBase: resource.updateData,
    onFailure,
  });

  const buildAdd = useCallback(
    (id: string, content: string, position: number): PromiseAction => {
      const timestamp = new Date().toISOString();
      const optimistic: PromiseItem = {
        id,
        content,
        active: true,
        position,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return {
        key: newId(),
        apply: (promises) => upsertPromise(promises, optimistic),
        merge: (promises, result) => upsertPromise(promises, result.promise),
        run: async () => ({ kind: 'upsert', promise: await backend.promises.create({ id, content, position }) }),
        retry: () => buildAdd(id, content, position),
      };
    },
    [backend],
  );

  const buildEdit = useCallback(
    (id: string, content: string): PromiseAction => ({
      key: newId(),
      apply: (promises) => promises.map((item) => (item.id === id ? { ...item, content } : item)),
      merge: (promises, result) => upsertPromise(promises, result.promise),
      run: async () => ({ kind: 'upsert', promise: await backend.promises.updateContent(id, content) }),
      retry: () => buildEdit(id, content),
    }),
    [backend],
  );

  const buildSetActive = useCallback(
    (id: string, active: boolean): PromiseAction => ({
      key: newId(),
      apply: (promises) => promises.map((item) => (item.id === id ? { ...item, active } : item)),
      merge: (promises, result) => upsertPromise(promises, result.promise),
      run: async () => ({ kind: 'upsert', promise: await backend.promises.setActive(id, active) }),
      retry: () => buildSetActive(id, active),
    }),
    [backend],
  );

  const addPromise = useCallback(
    (rawContent: string): boolean => {
      const content = rawContent.trim();
      if (!content || content.length > PROMISE_MAX_LENGTH) return false;
      const position = items.reduce((max, item) => Math.max(max, item.position), 0) + 1000;
      enqueue(buildAdd(newId(), content, position));
      return true;
    },
    [buildAdd, enqueue, items],
  );

  const editPromise = useCallback(
    (id: string, rawContent: string): boolean => {
      const content = rawContent.trim();
      if (!content || content.length > PROMISE_MAX_LENGTH) return false;
      enqueue(buildEdit(id, content));
      return true;
    },
    [buildEdit, enqueue],
  );

  const setPromiseActive = useCallback(
    (id: string, active: boolean) => {
      enqueue(buildSetActive(id, active));
    },
    [buildSetActive, enqueue],
  );

  return {
    promises: items,
    loading: resource.loading,
    refreshing: resource.refreshing,
    error: resource.error,
    hasLoaded: resource.data !== null,
    lastSyncedAt: resource.lastSyncedAt,
    refresh: resource.refresh,
    addPromise,
    editPromise,
    setPromiseActive,
  };
}
