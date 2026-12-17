export type MemberSlot = 1 | 2;

export interface Member {
  userId: string;
  slot: MemberSlot;
  nickname: string;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  content: string;
  authorId: string;
  createdAt: string;
}

export interface MessagePage {
  items: Message[];
  hasMore: boolean;
}

export interface PromiseItem {
  id: string;
  content: string;
  active: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}
