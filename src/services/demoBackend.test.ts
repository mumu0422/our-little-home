import { describe, expect, it } from 'vitest';
import { createDemoBackend } from './demoBackend';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

async function signedInDemo(storage = memoryStorage()) {
  const backend = createDemoBackend({ storage, delayMs: 0 });
  const user = await backend.auth.signIn('me@demo.love', 'ourhome2026');
  return { backend, user };
}

describe('演示后端（仅用于本地预览）', () => {
  it('需要登录才能读取数据，退出后会话失效', async () => {
    const backend = createDemoBackend({ storage: memoryStorage(), delayMs: 0 });
    await expect(backend.tasks.list()).rejects.toThrow('登录状态已失效');
    await backend.auth.signIn('me@demo.love', 'ourhome2026');
    expect(await backend.tasks.list()).toHaveLength(4);
    await backend.auth.signOut();
    await expect(backend.tasks.list()).rejects.toThrow('登录状态已失效');
  });

  it('任务：新增、勾选划掉、拖动排序与删除', async () => {
    const storage = memoryStorage();
    const { backend: first } = await signedInDemo(storage);
    const created = await first.tasks.create({ id: 'new-task', title: '一起看日落', position: 5000 });
    expect(created).toMatchObject({ id: 'new-task', title: '一起看日落', completed: false, position: 5000 });

    const checked = await first.tasks.setCompleted('new-task', true);
    expect(checked.completed).toBe(true);

    await first.tasks.reorder(['new-task', 'demo-task-sea', 'demo-task-movie', 'demo-task-letter', 'demo-task-dinner']);
    // 换一个后端实例读取同一份存储，模拟重新打开页面。
    const reopened = createDemoBackend({ storage, delayMs: 0 });
    const list = await reopened.tasks.list();
    expect(list.map((task) => task.id)).toEqual([
      'new-task',
      'demo-task-sea',
      'demo-task-movie',
      'demo-task-letter',
      'demo-task-dinner',
    ]);
    expect(list.map((task) => task.position)).toEqual([1000, 2000, 3000, 4000, 5000]);
    expect(list[0].completed).toBe(true);

    await first.tasks.remove('new-task');
    expect((await first.tasks.list()).some((task) => task.id === 'new-task')).toBe(false);
  });

  it('留言：显示作者、最新在前、支持分页，并且重复请求不会重复写入', async () => {
    const { backend, user } = await signedInDemo();
    const input = { id: 'new-message', content: '今天的云很像你。' };
    const sent = await backend.messages.create(input);
    expect(sent.authorId).toBe(user.id);
    await backend.messages.create(input);

    const firstPage = await backend.messages.list({ limit: 2, offset: 0 });
    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.items[0]).toMatchObject({ id: 'new-message', content: '今天的云很像你。', authorId: user.id });
    expect(firstPage.hasMore).toBe(true);

    const secondPage = await backend.messages.list({ limit: 10, offset: 2 });
    expect(secondPage.items).toHaveLength(2);
    expect(secondPage.hasMore).toBe(false);
    const allIds = [...firstPage.items, ...secondPage.items].map((message) => message.id);
    expect(new Set(allIds).size).toBe(4);
  });

  it('小约定：新增、修改内容、启用或关闭', async () => {
    const { backend } = await signedInDemo();
    const created = await backend.promises.create({ id: 'new-promise', content: '睡前说晚安', position: 5000 });
    expect(created).toMatchObject({ content: '睡前说晚安', active: true, position: 5000 });

    expect((await backend.promises.updateContent('new-promise', '再晚也要说晚安')).content).toBe('再晚也要说晚安');
    expect((await backend.promises.setActive('new-promise', false)).active).toBe(false);
    expect((await backend.promises.setActive('new-promise', true)).active).toBe(true);
    expect((await backend.promises.list()).find((item) => item.id === 'new-promise')?.content).toBe('再晚也要说晚安');
  });

  it('名片：可以改自己的昵称，不能改对方的', async () => {
    const { backend, user } = await signedInDemo();
    expect((await backend.members.updateNickname(user.id, '阿慕同学')).nickname).toBe('阿慕同学');
    await expect(backend.members.updateNickname('demo-ta', '冒名者')).rejects.toThrow('只能修改自己的昵称');
  });
});
