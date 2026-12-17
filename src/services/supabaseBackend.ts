import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Member, MemberSlot, Message, MessagePage, PromiseItem, Task } from '../domain/models';
import type { AuthUser, Backend } from './types';

interface MemberRow {
  user_id: string;
  slot: number;
  nickname: string;
}

interface TaskRow {
  id: string;
  title: string;
  completed: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  content: string;
  author_id: string;
  created_at: string;
}

interface PromiseRow {
  id: string;
  content: string;
  active: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

const MEMBER_COLUMNS = 'user_id, slot, nickname';
const TASK_COLUMNS = 'id, title, completed, position, created_at, updated_at';
const MESSAGE_COLUMNS = 'id, content, author_id, created_at';
const PROMISE_COLUMNS = 'id, content, active, position, created_at, updated_at';

function unwrap<T>(data: T | null, error: unknown): T {
  if (error) throw error;
  if (data === null) throw new Error('云端返回了空数据');
  return data;
}

function toAuthUser(user: User): AuthUser {
  return { id: user.id, email: user.email ?? '' };
}

function mapMember(row: MemberRow): Member {
  const slot: MemberSlot = row.slot === 2 ? 2 : 1;
  return { userId: row.user_id, slot, nickname: row.nickname };
}

function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: MessageRow): Message {
  return { id: row.id, content: row.content, authorId: row.author_id, createdAt: row.created_at };
}

function mapPromise(row: PromiseRow): PromiseItem {
  return {
    id: row.id,
    content: row.content,
    active: row.active,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === '23505');
}

export interface SupabaseBackendOptions {
  url: string;
  publishableKey: string;
  /** 测试时注入假的客户端；正常运行不传。 */
  client?: SupabaseClient;
}

export function createSupabaseBackend(options: SupabaseBackendOptions): Backend {
  const client =
    options.client ??
    createClient(options.url, options.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });

  return {
    mode: 'cloud',
    auth: {
      async getUser() {
        const { data, error } = await client.auth.getUser();
        if (error) {
          if (error.name === 'AuthSessionMissingError' || /session missing/i.test(error.message)) {
            return null;
          }
          throw error;
        }
        return data.user ? toAuthUser(data.user) : null;
      },
      async signIn(email, password) {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (!data.user) throw new Error('登录没有返回用户信息');
        return toAuthUser(data.user);
      },
      async signOut() {
        const { error } = await client.auth.signOut();
        if (error) throw error;
      },
      onChange(listener) {
        // 回调里不直接调用其他 Supabase 方法，避免官方文档提到的认证回调死锁。
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          listener(session?.user ? toAuthUser(session.user) : null);
        });
        return () => data.subscription.unsubscribe();
      },
    },
    members: {
      async list() {
        const { data, error } = await client
          .from('couple_members')
          .select(MEMBER_COLUMNS)
          .order('slot', { ascending: true });
        const rows = unwrap(data as MemberRow[] | null, error);
        return rows.map(mapMember);
      },
      async updateNickname(userId, nickname) {
        const { data, error } = await client
          .from('couple_members')
          .update({ nickname })
          .eq('user_id', userId)
          .select(MEMBER_COLUMNS)
          .single();
        return mapMember(unwrap(data as MemberRow | null, error));
      },
    },
    tasks: {
      async list() {
        const { data, error } = await client
          .from('tasks')
          .select(TASK_COLUMNS)
          .order('position', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        const rows = unwrap(data as TaskRow[] | null, error);
        return rows.map(mapTask);
      },
      async create(input) {
        // 客户端生成 UUID + upsert：若上次其实已写入但响应丢失，重试不会产生重复任务，
        // 也不会把伴侣已经勾选完成的状态重置掉。
        const { data, error } = await client
          .from('tasks')
          .upsert({ id: input.id, title: input.title, position: input.position }, { onConflict: 'id' })
          .select(TASK_COLUMNS)
          .single();
        return mapTask(unwrap(data as TaskRow | null, error));
      },
      async setCompleted(id, completed) {
        const { data, error } = await client
          .from('tasks')
          .update({ completed, completed_at: completed ? new Date().toISOString() : null })
          .eq('id', id)
          .select(TASK_COLUMNS)
          .single();
        return mapTask(unwrap(data as TaskRow | null, error));
      },
      async remove(id) {
        const { error } = await client.from('tasks').delete().eq('id', id);
        if (error) throw error;
      },
      async reorder(ids) {
        const { error } = await client.rpc('reorder_tasks', { p_task_ids: ids });
        if (error) throw error;
      },
    },
    messages: {
      async list({ limit, offset }) {
        // 多取一条用来判断是否还有更早的留言。
        const { data, error } = await client
          .from('messages')
          .select(MESSAGE_COLUMNS)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + limit);
        const rows = unwrap(data as MessageRow[] | null, error);
        return {
          items: rows.slice(0, limit).map(mapMessage),
          hasMore: rows.length > limit,
        } satisfies MessagePage;
      },
      async create(input) {
        const { data, error } = await client
          .from('messages')
          .insert({ id: input.id, content: input.content })
          .select(MESSAGE_COLUMNS)
          .single();
        if (!error) return mapMessage(unwrap(data as MessageRow | null, null));

        // 留言不可修改。若重试时撞到同一 UUID，取回云端那条并确认内容一致，视为发送成功。
        if (isUniqueViolation(error)) {
          const { data: existing, error: readError } = await client
            .from('messages')
            .select(MESSAGE_COLUMNS)
            .eq('id', input.id)
            .single();
          if (!readError && existing) {
            const message = mapMessage(existing as MessageRow);
            if (message.content === input.content) return message;
          }
        }
        throw error;
      },
    },
    promises: {
      async list() {
        const { data, error } = await client
          .from('promises')
          .select(PROMISE_COLUMNS)
          .order('position', { ascending: true })
          .order('created_at', { ascending: true })
          .order('id', { ascending: true });
        const rows = unwrap(data as PromiseRow[] | null, error);
        return rows.map(mapPromise);
      },
      async create(input) {
        const { data, error } = await client
          .from('promises')
          .upsert(
            { id: input.id, content: input.content, position: input.position },
            { onConflict: 'id' },
          )
          .select(PROMISE_COLUMNS)
          .single();
        return mapPromise(unwrap(data as PromiseRow | null, error));
      },
      async updateContent(id, content) {
        const { data, error } = await client
          .from('promises')
          .update({ content })
          .eq('id', id)
          .select(PROMISE_COLUMNS)
          .single();
        return mapPromise(unwrap(data as PromiseRow | null, error));
      },
      async setActive(id, active) {
        const { data, error } = await client
          .from('promises')
          .update({ active })
          .eq('id', id)
          .select(PROMISE_COLUMNS)
          .single();
        return mapPromise(unwrap(data as PromiseRow | null, error));
      },
    },
  };
}
