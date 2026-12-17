import { useCallback } from 'react';
import type { Task } from '../../domain/models';
import { useCloudResource } from '../../hooks/useCloudResource';
import { useMutationQueue, type QueuedAction } from '../../hooks/useMutationQueue';
import { newId } from '../../lib/id';
import type { Backend } from '../../services/types';
import { useToast } from '../../components/ToastProvider';

type TaskResult =
  | { kind: 'upsert'; task: Task }
  | { kind: 'remove'; id: string }
  | { kind: 'reorder'; ids: string[] };

type TaskAction = QueuedAction<Task, TaskResult>;

function sortTasks(tasks: Task[]): Task[] {
  return tasks
    .slice()
    .sort(
      (a, b) =>
        a.position - b.position ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

function upsertTask(tasks: Task[], task: Task): Task[] {
  const exists = tasks.some((item) => item.id === task.id);
  return sortTasks(exists ? tasks.map((item) => (item.id === task.id ? task : item)) : [...tasks, task]);
}

/**
 * 按给定顺序重排任务。位置的算法与 SQL 函数 reorder_tasks 保持一致：
 * 第 n 个（从 1 开始）任务的位置为 n * 1000。调用方传入完整列表；
 * 不存在的 id 与重复 id 会被忽略，不参与编号。
 */
export function applyTaskOrder(tasks: Task[], ids: string[]): Task[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const included = new Set<string>();
  const ordered: Task[] = [];
  ids.forEach((id) => {
    const task = byId.get(id);
    if (!task || included.has(id)) return;
    included.add(id);
    ordered.push({ ...task, position: (ordered.length + 1) * 1000 });
  });
  const rest = tasks.filter((task) => !included.has(task.id));
  return [...ordered, ...rest];
}

function nextTaskPosition(tasks: Task[]): number {
  return tasks.reduce((max, task) => Math.max(max, task.position), 0) + 1000;
}

export function useTasks(backend: Backend, reloadKey: number) {
  const { showToast } = useToast();
  const resource = useCloudResource<Task[]>(
    useCallback(() => backend.tasks.list(), [backend]),
    reloadKey,
  );

  const onFailure = useCallback(
    (retry: () => void) => {
      showToast({
        kind: 'error',
        message: '任务没有保存成功，已恢复到云端内容。',
        actionLabel: '重试',
        onAction: retry,
      });
    },
    [showToast],
  );

  const { items, enqueue, pendingCount } = useMutationQueue<Task, TaskResult>({
    base: resource.data,
    applyBase: resource.updateData,
    onFailure,
  });

  const buildAdd = useCallback(
    (id: string, title: string, position: number): TaskAction => {
      const timestamp = new Date().toISOString();
      const optimistic: Task = {
        id,
        title,
        completed: false,
        position,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return {
        key: newId(),
        apply: (tasks) => upsertTask(tasks, optimistic),
        merge: (tasks, result) => (result.kind === 'upsert' ? upsertTask(tasks, result.task) : tasks),
        run: async () => ({ kind: 'upsert', task: await backend.tasks.create({ id, title, position }) }),
        retry: () => buildAdd(id, title, position),
      };
    },
    [backend],
  );

  const buildToggle = useCallback(
    (id: string, completed: boolean): TaskAction => ({
      key: newId(),
      apply: (tasks) => tasks.map((task) => (task.id === id ? { ...task, completed } : task)),
      merge: (tasks, result) => (result.kind === 'upsert' ? upsertTask(tasks, result.task) : tasks),
      run: async () => ({ kind: 'upsert', task: await backend.tasks.setCompleted(id, completed) }),
      retry: () => buildToggle(id, completed),
    }),
    [backend],
  );

  const buildRemove = useCallback(
    (id: string): TaskAction => ({
      key: newId(),
      apply: (tasks) => tasks.filter((task) => task.id !== id),
      merge: (tasks, result) => (result.kind === 'remove' ? tasks.filter((task) => task.id !== result.id) : tasks),
      run: async () => {
        await backend.tasks.remove(id);
        return { kind: 'remove', id };
      },
      retry: () => buildRemove(id),
    }),
    [backend],
  );

  const buildReorder = useCallback(
    (ids: string[]): TaskAction => ({
      key: newId(),
      apply: (tasks) => applyTaskOrder(tasks, ids),
      merge: (tasks, result) =>
        result.kind === 'reorder' ? applyTaskOrder(tasks, result.ids) : tasks,
      run: async () => {
        await backend.tasks.reorder(ids);
        return { kind: 'reorder', ids };
      },
      retry: () => buildReorder(ids),
    }),
    [backend],
  );

  const addTask = useCallback(
    (rawTitle: string): boolean => {
      const title = rawTitle.trim();
      if (!title) return false;
      const id = newId();
      enqueue(buildAdd(id, title, nextTaskPosition(items)));
      return true;
    },
    [buildAdd, enqueue, items],
  );

  const toggleTask = useCallback(
    (id: string, completed: boolean) => {
      enqueue(buildToggle(id, completed));
    },
    [buildToggle, enqueue],
  );

  const removeTask = useCallback(
    (id: string) => {
      enqueue(buildRemove(id));
    },
    [buildRemove, enqueue],
  );

  const reorderTasks = useCallback(
    (ids: string[]) => {
      if (ids.length === 0 || ids.length !== items.length) return;
      if (ids.every((id, index) => items[index]?.id === id)) return;
      enqueue(buildReorder(ids));
    },
    [buildReorder, enqueue, items],
  );

  return {
    tasks: items,
    loading: resource.loading,
    refreshing: resource.refreshing,
    error: resource.error,
    hasLoaded: resource.data !== null,
    lastSyncedAt: resource.lastSyncedAt,
    refresh: resource.refresh,
    pendingCount,
    addTask,
    toggleTask,
    removeTask,
    reorderTasks,
  };
}
