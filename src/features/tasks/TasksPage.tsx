import { useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DndContextProps,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical, ListTodo, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { PageHeading } from '../../components/PageHeading';
import { SyncBadge } from '../../components/SyncBadge';
import type { Task } from '../../domain/models';
import type { Backend } from '../../services/types';
import { useTasks } from './useTasks';

const TASK_MAX_LENGTH = 100;

interface TasksPageProps {
  backend: Backend;
  reloadKey: number;
  demoMode: boolean;
}

const ACCESSIBILITY: NonNullable<DndContextProps['accessibility']> = {
  screenReaderInstructions: {
    draggable: '按空格键拿起任务，用上下方向键移动位置，再按空格键放下；按 Esc 取消拖动。',
  },
  announcements: {
    onDragStart: ({ active }) => `已拿起任务：${String(active.data.current?.title ?? '')}`,
    onDragOver: ({ active, over }) =>
      over ? `任务“${String(active.data.current?.title ?? '')}”正在移动到“${String(over.data.current?.title ?? '')}”附近` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `已放下任务“${String(active.data.current?.title ?? '')}”，新的顺序稍后保存到云端`
        : `已放下任务“${String(active.data.current?.title ?? '')}”`,
    onDragCancel: ({ active }) => `已取消拖动任务“${String(active.data.current?.title ?? '')}”`,
  },
};

function CompletionRing({ completed, total }: { completed: number; total: number }) {
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const ratio = total === 0 ? 0 : completed / total;
  return (
    <div className="progress-ring" role="img" aria-label={`已完成 ${completed} 件，共 ${total} 件`}>
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle className="progress-ring__track" cx="26" cy="26" r={radius} />
        <circle
          className="progress-ring__value"
          cx="26"
          cy="26"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <span aria-hidden="true">
        {completed}
        <small>/{total}</small>
      </span>
    </div>
  );
}

interface TaskRowProps {
  task: Task;
  onToggle: (id: string, completed: boolean) => void;
  onRequestDelete: (task: Task) => void;
}

function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span className={`task-check__box${checked ? ' is-checked' : ''}`} aria-hidden="true">
      <Check size={16} strokeWidth={3} />
    </span>
  );
}

function SortableTaskRow({ task, onToggle, onRequestDelete }: TaskRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id, data: { title: task.title } });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 2 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`task-card${task.completed ? ' is-done' : ''}${isDragging ? ' is-dragging' : ''}`}
      data-testid={`task-${task.id}`}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="drag-handle"
        aria-label={`按住拖动排序：${task.title}`}
        title="按住拖动排序"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={task.completed ? `把“${task.title}”标记为未完成` : `勾选完成“${task.title}”`}
        className="task-check"
        onClick={() => onToggle(task.id, !task.completed)}
      >
        <CheckMark checked={task.completed} />
      </button>
      <span className="task-title">{task.title}</span>
      <button
        type="button"
        className="icon-button task-delete"
        onClick={() => onRequestDelete(task)}
        aria-label={`删除任务：${task.title}`}
        title="删除任务"
      >
        <Trash2 size={17} aria-hidden="true" />
      </button>
    </li>
  );
}

function TaskRowOverlay({ task }: { task: Task }) {
  return (
    <div className={`task-card task-card--overlay${task.completed ? ' is-done' : ''}`}>
      <span className="drag-handle drag-handle--ghost" aria-hidden="true">
        <GripVertical size={18} />
      </span>
      <span className="task-check">
        <CheckMark checked={task.completed} />
      </span>
      <span className="task-title">{task.title}</span>
      <span className="icon-button task-delete task-delete--ghost" aria-hidden="true">
        <Trash2 size={17} />
      </span>
    </div>
  );
}

export function TasksPage({ backend, reloadKey, demoMode }: TasksPageProps) {
  const {
    tasks,
    loading,
    refreshing,
    error,
    hasLoaded,
    lastSyncedAt,
    refresh,
    addTask,
    toggleTask,
    removeTask,
    reorderTasks,
  } = useTasks(backend, reloadKey);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const completedCount = tasks.filter((task) => task.completed).length;
  const activeTask = activeId ? tasks.find((task) => task.id === activeId) ?? null : null;

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    if (addTask(title)) {
      setTitle('');
      inputRef.current?.focus();
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = tasks.findIndex((task) => task.id === active.id);
    const newIndex = tasks.findIndex((task) => task.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    reorderTasks(arrayMove(tasks, oldIndex, newIndex).map((task) => task.id));
  };

  return (
    <div className="page page--tasks">
      <PageHeading
        eyebrow="OUR LITTLE THINGS"
        title="共同任务"
        subtitle="把想一起做的事，一件件划掉。"
        aside={hasLoaded && tasks.length > 0 ? <CompletionRing completed={completedCount} total={tasks.length} /> : undefined}
      />

      <SyncBadge
        demoMode={demoMode}
        loading={loading}
        refreshing={refreshing}
        error={error}
        hasData={hasLoaded}
        lastSyncedAt={lastSyncedAt}
        onRetry={() => void refresh()}
      />

      {loading && !hasLoaded ? (
        <div className="skeleton-stack" role="status" aria-label="正在从云端加载任务">
          <div className="skeleton skeleton--composer" />
          <div className="skeleton skeleton--row" />
          <div className="skeleton skeleton--row" />
          <div className="skeleton skeleton--row skeleton--short" />
        </div>
      ) : error && !hasLoaded ? (
        <ErrorState onRetry={() => void refresh()} />
      ) : (
        <>
          <form className="composer" onSubmit={handleAdd}>
            <label className="sr-only" htmlFor={inputId}>
              下一件想一起做的事
            </label>
            <input
              ref={inputRef}
              id={inputId}
              className="composer__input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="下一件想一起做的事…"
              maxLength={TASK_MAX_LENGTH}
              autoComplete="off"
              enterKeyHint="done"
              aria-label="下一件想一起做的事"
            />
            <button
              type="submit"
              className="composer__submit"
              disabled={!title.trim()}
              aria-label="添加任务"
              title="添加任务"
            >
              <Plus size={21} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </form>

          <div className="section-caption">
            <span>TO DO · 一起完成</span>
            {tasks.length > 0 ? (
              <span>
                已完成 {completedCount} / {tasks.length}
              </span>
            ) : null}
          </div>

          {tasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title="清单还是空的"
              description="写下第一件想和 TA 一起完成的小事吧。"
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveId(null)}
              accessibility={ACCESSIBILITY}
            >
              <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
                <ul className="task-list" aria-label="共同任务列表">
                  {tasks.map((task) => (
                    <SortableTaskRow
                      key={task.id}
                      task={task}
                      onToggle={toggleTask}
                      onRequestDelete={setPendingDelete}
                    />
                  ))}
                </ul>
              </SortableContext>
              <DragOverlay>{activeTask ? <TaskRowOverlay task={activeTask} /> : null}</DragOverlay>
            </DndContext>
          )}
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        eyebrow="REMOVE TASK"
        title="删掉这件小事？"
        confirmLabel="删除"
        cancelLabel="先留着"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) removeTask(pendingDelete.id);
          setPendingDelete(null);
        }}
      >
        <p>
          “<strong>{pendingDelete?.title}</strong>”会从你们两个的清单里消失，而且不能撤销。
        </p>
      </ConfirmDialog>
    </div>
  );
}
