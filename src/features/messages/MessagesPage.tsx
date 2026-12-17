import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ChevronDown,
  CircleAlert,
  LoaderCircle,
  MessageCircle,
  PenLine,
  RotateCw,
  Send,
} from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { PageHeading } from '../../components/PageHeading';
import { SyncBadge } from '../../components/SyncBadge';
import type { Member, Message } from '../../domain/models';
import { formatFullDateTime, formatMessageTime } from '../../lib/date';
import type { Backend } from '../../services/types';
import { MESSAGE_MAX_LENGTH, useMessages, type PendingMessage } from './useMessages';

interface MessagesPageProps {
  backend: Backend;
  reloadKey: number;
  demoMode: boolean;
  me: Member;
  members: Member[];
}

function initialOf(nickname: string): string {
  return Array.from(nickname.trim())[0] ?? '♡';
}

function MessageCard({
  message,
  author,
  isMine,
  now,
}: {
  message: Message;
  author?: Member;
  isMine: boolean;
  now: Date;
}) {
  const nickname = author?.nickname ?? '小屋成员';
  const slot = author?.slot ?? 1;
  return (
    <li className={`message-card${isMine ? ' is-mine' : ''}`} data-testid={`message-${message.id}`}>
      <div className="message-card__head">
        <span className={`avatar avatar--slot-${slot}`} aria-hidden="true">
          {initialOf(nickname)}
        </span>
        <div className="message-card__meta">
          <div className="message-card__name-row">
            <span className="message-card__name">{nickname}</span>
            {isMine ? <span className="message-badge">我</span> : null}
          </div>
          <time dateTime={message.createdAt} title={formatFullDateTime(message.createdAt)}>
            {formatMessageTime(message.createdAt, now)}
          </time>
        </div>
      </div>
      <p className="message-card__body">{message.content}</p>
    </li>
  );
}

function PendingCard({
  message,
  me,
  onRetry,
}: {
  message: PendingMessage;
  me: Member;
  onRetry: (id: string) => void;
}) {
  const sending = message.status === 'sending';
  return (
    <li
      className={`message-card message-card--pending is-mine${sending ? '' : ' is-failed'}`}
      aria-busy={sending}
      data-testid={`pending-message-${message.id}`}
    >
      <div className="message-card__head">
        <span className={`avatar avatar--slot-${me.slot}`} aria-hidden="true">
          {initialOf(me.nickname)}
        </span>
        <div className="message-card__meta">
          <div className="message-card__name-row">
            <span className="message-card__name">{me.nickname}</span>
            <span className="message-badge">我</span>
          </div>
          <span className="message-card__pending-time">{sending ? '正在送出…' : '还没有发出去'}</span>
        </div>
      </div>
      <p className="message-card__body">{message.content}</p>
      <div className={`message-delivery${sending ? ' is-sending' : ' is-failed'}`} role="status">
        {sending ? (
          <>
            <LoaderCircle className="spin" size={14} aria-hidden="true" />
            正在送到云端…
          </>
        ) : (
          <>
            <CircleAlert size={14} aria-hidden="true" />
            <span>没有发送成功，内容还在这里。</span>
            <button type="button" className="message-retry" onClick={() => onRetry(message.id)}>
              <RotateCw size={13} aria-hidden="true" />
              重新发送
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export function MessagesPage({ backend, reloadKey, demoMode, me, members }: MessagesPageProps) {
  const {
    messages,
    hasMore,
    pending,
    loading,
    refreshing,
    error,
    hasLoaded,
    lastSyncedAt,
    loadingMore,
    loadMoreError,
    refresh,
    sendMessage,
    retryPending,
    loadMore,
  } = useMessages(backend, reloadKey);
  const textareaId = useId();
  const [draft, setDraft] = useState('');
  const now = new Date();
  const membersById = new Map(members.map((member) => [member.userId, member]));

  const submitDraft = () => {
    if (sendMessage(draft)) setDraft('');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitDraft();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submitDraft();
    }
  };

  return (
    <div className="page page--messages">
      <PageHeading
        eyebrow="WORDS FOR YOU"
        title="留言板"
        subtitle="不在一起的日子，也把想说的话留在这里。"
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
        <div className="skeleton-stack" role="status" aria-label="正在从云端加载留言">
          <div className="skeleton skeleton--note" />
          <div className="skeleton skeleton--message" />
          <div className="skeleton skeleton--message skeleton--short" />
        </div>
      ) : error && !hasLoaded ? (
        <ErrorState onRetry={() => void refresh()} />
      ) : (
        <>
          <form className="note-composer" onSubmit={handleSubmit}>
            <div className="note-composer__top">
              <label className="note-composer__label" htmlFor={textareaId}>
                <PenLine size={15} aria-hidden="true" />
                写一张便签
              </label>
              <span className="note-composer__hint">TA 打开小屋就能看到</span>
            </div>
            <textarea
              id={textareaId}
              className="note-composer__input"
              rows={3}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={MESSAGE_MAX_LENGTH}
              placeholder="今天想对你说……"
              aria-label="留言内容"
            />
            <div className="note-composer__bottom">
              <span className="note-composer__count" aria-label={`已输入 ${draft.length} 个字，最多 ${MESSAGE_MAX_LENGTH} 个`}>
                {draft.length}
                <span> / {MESSAGE_MAX_LENGTH}</span>
              </span>
              <button type="submit" className="primary-button note-composer__send" disabled={!draft.trim()}>
                <Send size={15} aria-hidden="true" />
                留在这里
              </button>
            </div>
          </form>

          <div className="section-caption">
            <span>NOTES FOR YOU · 留言</span>
            {messages.length + pending.length > 0 ? <span>最新在前</span> : null}
          </div>

          {messages.length === 0 && pending.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title="留言墙还空着"
              description="写下第一句想对 TA 说的话吧，也许下一句就是回复。"
            />
          ) : (
            <ul className="message-list" aria-label="留言列表">
              {pending.map((message) => (
                <PendingCard key={message.id} message={message} me={me} onRetry={retryPending} />
              ))}
              {messages.map((message) => {
                const author = membersById.get(message.authorId);
                return (
                  <MessageCard
                    key={message.id}
                    message={message}
                    author={author}
                    isMine={message.authorId === me.userId}
                    now={now}
                  />
                );
              })}
            </ul>
          )}

          {messages.length > 0 ? (
            <div className="load-more-wrap">
              {loadMoreError ? (
                <button type="button" className="load-more load-more--error" onClick={() => void loadMore()}>
                  <CircleAlert size={15} aria-hidden="true" />
                  更早的留言没加载出来，点这里重试
                </button>
              ) : hasMore ? (
                <button type="button" className="load-more" onClick={() => void loadMore()} disabled={loadingMore}>
                  {loadingMore ? (
                    <>
                      <LoaderCircle className="spin" size={15} aria-hidden="true" />
                      正在翻看更早的留言…
                    </>
                  ) : (
                    <>
                      <ChevronDown size={16} aria-hidden="true" />
                      翻看更早的留言
                    </>
                  )}
                </button>
              ) : (
                <p className="list-end">每一句都好好收着 · 这里是更早的尽头</p>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
