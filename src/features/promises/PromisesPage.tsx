import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { HeartHandshake, Pencil, Plus } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { PageHeading } from '../../components/PageHeading';
import { Sheet } from '../../components/Sheet';
import { SyncBadge } from '../../components/SyncBadge';
import type { PromiseItem } from '../../domain/models';
import type { Backend } from '../../services/types';
import { PROMISE_MAX_LENGTH, usePromises } from './usePromises';

interface PromisesPageProps {
  backend: Backend;
  reloadKey: number;
  demoMode: boolean;
}

function EditPromiseSheet({
  promise,
  onClose,
  onSave,
}: {
  promise: PromiseItem;
  onClose: () => void;
  onSave: (id: string, content: string) => boolean;
}) {
  const fieldId = useId();
  const [draft, setDraft] = useState(promise.content);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(promise.content);
    setError(null);
  }, [promise]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content) {
      setError('约定不能是空的。');
      return;
    }
    if (Array.from(content).length > PROMISE_MAX_LENGTH) {
      setError(`小约定请控制在 ${PROMISE_MAX_LENGTH} 个字以内。`);
      return;
    }
    if (onSave(promise.id, content)) onClose();
  };

  return (
    <Sheet open onClose={onClose} eyebrow="EDIT PROMISE" title="修改这条小约定">
      <form className="edit-form" onSubmit={handleSubmit} noValidate>
        <label className="field-label" htmlFor={fieldId}>
          约定内容
        </label>
        <textarea
          id={fieldId}
          className="text-area"
          rows={3}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(null);
          }}
          maxLength={PROMISE_MAX_LENGTH}
          autoFocus
          aria-invalid={error ? true : undefined}
        />
        <div className="field-row">
          <span className="field-hint">清楚、具体，也别忘了温柔一点。</span>
          <span className="field-count">
            {draft.length} / {PROMISE_MAX_LENGTH}
          </span>
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="confirm-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="primary-button">
            保存修改
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export function PromisesPage({ backend, reloadKey, demoMode }: PromisesPageProps) {
  const {
    promises,
    loading,
    refreshing,
    error,
    hasLoaded,
    lastSyncedAt,
    refresh,
    addPromise,
    editPromise,
    setPromiseActive,
  } = usePromises(backend, reloadKey);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState('');
  const [editing, setEditing] = useState<PromiseItem | null>(null);
  const activeCount = promises.filter((promise) => promise.active).length;

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    if (addPromise(content)) {
      setContent('');
      inputRef.current?.focus();
    }
  };

  return (
    <div className="page page--promises">
      <PageHeading
        eyebrow="OUR PROMISES"
        title="小约定"
        subtitle="不用很多，做到就好。"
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
        <div className="skeleton-stack" role="status" aria-label="正在从云端加载约定">
          <div className="skeleton skeleton--composer" />
          <div className="skeleton skeleton--promise" />
          <div className="skeleton skeleton--promise skeleton--short" />
        </div>
      ) : error && !hasLoaded ? (
        <ErrorState onRetry={() => void refresh()} />
      ) : (
        <>
          <form className="composer" onSubmit={handleAdd}>
            <label className="sr-only" htmlFor={inputId}>
              写下一件想一起守住的小事
            </label>
            <input
              ref={inputRef}
              id={inputId}
              className="composer__input"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="写下一件想一起守住的小事…"
              maxLength={PROMISE_MAX_LENGTH}
              autoComplete="off"
              enterKeyHint="done"
              aria-label="写下一件想一起守住的小事"
            />
            <button
              type="submit"
              className="composer__submit"
              disabled={!content.trim()}
              aria-label="添加约定"
              title="添加约定"
            >
              <Plus size={21} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </form>

          <div className="section-caption">
            <span>PROMISES · 两个人的约定</span>
            {promises.length > 0 ? (
              <span>
                生效中 {activeCount} / {promises.length}
              </span>
            ) : null}
          </div>

          {promises.length === 0 ? (
            <EmptyState
              icon={HeartHandshake}
              title="还没有写下约定"
              description="从一件两个人都能做到的小事开始吧，比如“吵架不过夜”。"
            />
          ) : (
            <ul className="promise-list" aria-label="小约定列表">
              {promises.map((promise, index) => (
                <li
                  key={promise.id}
                  className={`promise-card${promise.active ? '' : ' is-paused'}`}
                  data-testid={`promise-${promise.id}`}
                >
                  <div className="promise-card__head">
                    <span className="promise-card__index" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="promise-card__tools">
                      <button
                        type="button"
                        className="icon-button promise-edit"
                        onClick={() => setEditing(promise)}
                        aria-label={`修改约定：${promise.content}`}
                        title="修改约定"
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={promise.active}
                        aria-label={`${promise.active ? '关闭' : '启用'}约定：${promise.content}`}
                        className={`switch${promise.active ? ' is-on' : ''}`}
                        onClick={() => setPromiseActive(promise.id, !promise.active)}
                        title={promise.active ? '点击关闭这条约定' : '点击重新启用这条约定'}
                      >
                        <span className="switch__thumb" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="promise-card__text">{promise.content}</p>
                  <div className="promise-card__foot">
                    <span className={`promise-status${promise.active ? ' is-on' : ''}`}>
                      <span className="promise-status__dot" aria-hidden="true" />
                      {promise.active ? '正在遵守' : '暂时关闭'}
                    </span>
                    <span className="promise-card__sign" aria-hidden="true">
                      {promise.active ? 'with love' : 'paused'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {editing ? (
        <EditPromiseSheet
          promise={editing}
          onClose={() => setEditing(null)}
          onSave={editPromise}
        />
      ) : null}
    </div>
  );
}
