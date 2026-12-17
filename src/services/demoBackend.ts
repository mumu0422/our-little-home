import type { Member, Message, PromiseItem, Task } from '../domain/models';
import type { AuthUser, Backend } from './types';

const STATE_KEY = 'our-home:demo-state:v1';
const SESSION_KEY = 'our-home:demo-session:v1';

interface DemoAccount {
  id: string;
  email: string;
  password: string;
  member: Member;
}

const ACCOUNTS: DemoAccount[] = [
  { id: 'demo-me', email: 'me@demo.love', password: 'ourhome2026', member: { userId: 'demo-me', slot: 1, nickname: '阿慕' } },
  { id: 'demo-ta', email: 'ta@demo.love', password: 'ourhome2026', member: { userId: 'demo-ta', slot: 2, nickname: '小满' } },
];

interface DemoState {
  members: Member[];
  tasks: Task[];
  messages: Message[];
  promises: PromiseItem[];
}

type DemoStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function createSeed(now: Date): DemoState {
  const ago = (milliseconds: number) => new Date(now.getTime() - milliseconds).toISOString();
  return {
    members: ACCOUNTS.map((account) => ({ ...account.member })),
    tasks: [
      { id: 'demo-task-sea', title: '一起去看一次海', completed: false, position: 1000, createdAt: ago(5 * DAY), updatedAt: ago(5 * DAY) },
      { id: 'demo-task-movie', title: '周末同步看一部电影', completed: false, position: 2000, createdAt: ago(3 * DAY), updatedAt: ago(3 * DAY) },
      { id: 'demo-task-letter', title: '给对方写一封手写信', completed: true, position: 3000, createdAt: ago(9 * DAY), updatedAt: ago(1 * DAY) },
      { id: 'demo-task-dinner', title: '下次见面一起吃顿好吃的', completed: false, position: 4000, createdAt: ago(2 * DAY), updatedAt: ago(2 * DAY) },
    ],
    messages: [
      { id: 'demo-msg-1', content: '刚下班，抬头看见晚霞特别好看，第一反应就是想拍给你看。', authorId: 'demo-ta', createdAt: ago(25 * 60_000) },
      { id: 'demo-msg-2', content: '今天路过一家很可爱的小店，下次带你一起去。', authorId: 'demo-me', createdAt: ago(4 * HOUR) },
      { id: 'demo-msg-3', content: '好呀。已经开始期待下一次见面了，晚安。', authorId: 'demo-ta', createdAt: ago(22 * HOUR) },
    ],
    promises: [
      { id: 'demo-promise-1', content: '吵架不过夜', active: true, position: 1000, createdAt: ago(30 * DAY), updatedAt: ago(30 * DAY) },
      { id: 'demo-promise-2', content: '每周至少打一次电话', active: true, position: 2000, createdAt: ago(30 * DAY), updatedAt: ago(30 * DAY) },
      { id: 'demo-promise-3', content: '见面的时候要拥抱很久', active: true, position: 3000, createdAt: ago(20 * DAY), updatedAt: ago(20 * DAY) },
      { id: 'demo-promise-4', content: '每天都要说早安', active: false, position: 4000, createdAt: ago(18 * DAY), updatedAt: ago(2 * DAY) },
    ],
  };
}

function isValidState(value: unknown): value is DemoState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<DemoState>;
  return Array.isArray(state.members) && Array.isArray(state.tasks) && Array.isArray(state.messages) && Array.isArray(state.promises);
}

/**
 * 仅供本地预览的演示后端：数据只存在当前浏览器的 localStorage，不会跨设备同步。
 * 正式构建默认使用 Supabase，页面会明确显示“演示模式”，避免把演示数据误当成云端数据。
 */
export function createDemoBackend(options: { storage?: DemoStorage; delayMs?: number } = {}): Backend {
  const storage = options.storage ?? window.localStorage;
  const delayMs = options.delayMs ?? 260;
  const listeners = new Set<(user: AuthUser | null) => void>();

  async function pause(): Promise<void> {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  function readState(): DemoState {
    const raw = storage.getItem(STATE_KEY);
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isValidState(parsed)) return parsed;
      } catch {
        // 数据损坏时回到演示种子，不影响正式云端模式。
      }
    }
    const seed = createSeed(new Date());
    writeState(seed);
    return seed;
  }

  function writeState(state: DemoState): void {
    storage.setItem(STATE_KEY, JSON.stringify(state));
  }

  function readSession(): AuthUser | null {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { id?: string };
      const account = ACCOUNTS.find((item) => item.id === parsed.id);
      return account ? { id: account.id, email: account.email } : null;
    } catch {
      return null;
    }
  }

  function requireUserId(): string {
    const user = readSession();
    if (!user) throw new Error('登录状态已失效，请重新登录');
    return user.id;
  }

  function findTask(state: DemoState, id: string): Task {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) throw new Error('这件任务已经不在云端了');
    return task;
  }

  function findPromise(state: DemoState, id: string): PromiseItem {
    const promise = state.promises.find((item) => item.id === id);
    if (!promise) throw new Error('这条约定已经不在云端了');
    return promise;
  }

  return {
    mode: 'demo',
    auth: {
      async getUser() {
        await pause();
        return readSession();
      },
      async signIn(email, password) {
        await pause();
        const normalized = email.trim().toLowerCase();
        const account = ACCOUNTS.find((item) => item.email === normalized);
        if (!account || account.password !== password) throw new Error('Invalid login credentials');
        const user: AuthUser = { id: account.id, email: account.email };
        storage.setItem(SESSION_KEY, JSON.stringify({ id: account.id }));
        for (const listener of listeners) listener(user);
        return user;
      },
      async signOut() {
        await pause();
        storage.removeItem(SESSION_KEY);
        for (const listener of listeners) listener(null);
      },
      onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
    members: {
      async list() {
        requireUserId();
        await pause();
        return readState().members.map((member) => ({ ...member }));
      },
      async updateNickname(userId, nickname) {
        const currentId = requireUserId();
        await pause();
        if (currentId !== userId) throw new Error('只能修改自己的昵称');
        const state = readState();
        const member = state.members.find((item) => item.userId === userId);
        if (!member) throw new Error('找不到这位成员');
        member.nickname = nickname;
        writeState(state);
        return { ...member };
      },
    },
    tasks: {
      async list() {
        requireUserId();
        await pause();
        return readState()
          .tasks.slice()
          .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
          .map((task) => ({ ...task }));
      },
      async create(input) {
        requireUserId();
        await pause();
        const state = readState();
        const now = new Date().toISOString();
        const existing = state.tasks.find((item) => item.id === input.id);
        if (existing) {
          existing.title = input.title;
          existing.position = input.position;
          existing.updatedAt = now;
          writeState(state);
          return { ...existing };
        }
        const task: Task = { id: input.id, title: input.title, completed: false, position: input.position, createdAt: now, updatedAt: now };
        state.tasks.push(task);
        writeState(state);
        return { ...task };
      },
      async setCompleted(id, completed) {
        requireUserId();
        await pause();
        const state = readState();
        const task = findTask(state, id);
        task.completed = completed;
        task.updatedAt = new Date().toISOString();
        writeState(state);
        return { ...task };
      },
      async remove(id) {
        requireUserId();
        await pause();
        const state = readState();
        state.tasks = state.tasks.filter((item) => item.id !== id);
        writeState(state);
      },
      async reorder(ids) {
        requireUserId();
        await pause();
        const state = readState();
        const now = new Date().toISOString();
        ids.forEach((id, index) => {
          const task = state.tasks.find((item) => item.id === id);
          if (task) {
            task.position = (index + 1) * 1000;
            task.updatedAt = now;
          }
        });
        writeState(state);
      },
    },
    messages: {
      async list({ limit, offset }) {
        requireUserId();
        await pause();
        const sorted = readState()
          .messages.slice()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
        return {
          items: sorted.slice(offset, offset + limit).map((message) => ({ ...message })),
          hasMore: sorted.length > offset + limit,
        };
      },
      async create(input) {
        const userId = requireUserId();
        await pause();
        const state = readState();
        const existing = state.messages.find((item) => item.id === input.id);
        if (existing) {
          if (existing.content === input.content) return { ...existing };
          throw new Error('留言编号冲突');
        }
        const message: Message = { id: input.id, content: input.content, authorId: userId, createdAt: new Date().toISOString() };
        state.messages.push(message);
        writeState(state);
        return { ...message };
      },
    },
    promises: {
      async list() {
        requireUserId();
        await pause();
        return readState()
          .promises.slice()
          .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
          .map((promise) => ({ ...promise }));
      },
      async create(input) {
        requireUserId();
        await pause();
        const state = readState();
        const now = new Date().toISOString();
        const existing = state.promises.find((item) => item.id === input.id);
        if (existing) {
          existing.content = input.content;
          existing.position = input.position;
          existing.updatedAt = now;
          writeState(state);
          return { ...existing };
        }
        const promise: PromiseItem = { id: input.id, content: input.content, active: true, position: input.position, createdAt: now, updatedAt: now };
        state.promises.push(promise);
        writeState(state);
        return { ...promise };
      },
      async updateContent(id, content) {
        requireUserId();
        await pause();
        const state = readState();
        const promise = findPromise(state, id);
        promise.content = content;
        promise.updatedAt = new Date().toISOString();
        writeState(state);
        return { ...promise };
      },
      async setActive(id, active) {
        requireUserId();
        await pause();
        const state = readState();
        const promise = findPromise(state, id);
        promise.active = active;
        promise.updatedAt = new Date().toISOString();
        writeState(state);
        return { ...promise };
      },
    },
  };
}
