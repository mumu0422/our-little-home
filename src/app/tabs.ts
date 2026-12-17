export type TabId = 'home' | 'tasks' | 'messages' | 'promises';

export const TAB_IDS: TabId[] = ['home', 'tasks', 'messages', 'promises'];

export function parseTab(value: string): TabId | null {
  return (TAB_IDS as string[]).includes(value) ? (value as TabId) : null;
}
