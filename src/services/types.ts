import type { Member, Message, MessagePage, PromiseItem, Task } from '../domain/models';

export interface AuthUser {
  id: string;
  email: string;
}

export type AuthChangeListener = (user: AuthUser | null) => void;

export interface AuthGateway {
  getUser(): Promise<AuthUser | null>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  onChange(listener: AuthChangeListener): () => void;
}

export interface NewTaskInput {
  id: string;
  title: string;
  position: number;
}

export interface NewPromiseInput {
  id: string;
  content: string;
  position: number;
}

export interface NewMessageInput {
  id: string;
  content: string;
}

/**
 * 页面只依赖这个接口，不直接依赖 Supabase。
 * 以后新增纪念日、心情打卡，只需要扩展 Backend 和对应 SQL，再做一个新页面。
 */
export interface Backend {
  mode: 'cloud' | 'demo';
  auth: AuthGateway;
  members: {
    list(): Promise<Member[]>;
    updateNickname(userId: string, nickname: string): Promise<Member>;
  };
  tasks: {
    list(): Promise<Task[]>;
    create(input: NewTaskInput): Promise<Task>;
    setCompleted(id: string, completed: boolean): Promise<Task>;
    remove(id: string): Promise<void>;
    reorder(ids: string[]): Promise<void>;
  };
  messages: {
    list(input: { limit: number; offset: number }): Promise<MessagePage>;
    create(input: NewMessageInput): Promise<Message>;
  };
  promises: {
    list(): Promise<PromiseItem[]>;
    create(input: NewPromiseInput): Promise<PromiseItem>;
    updateContent(id: string, content: string): Promise<PromiseItem>;
    setActive(id: string, active: boolean): Promise<PromiseItem>;
  };
}
