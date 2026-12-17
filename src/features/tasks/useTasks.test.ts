import { describe, expect, it } from 'vitest';
import type { Task } from '../../domain/models';
import { applyTaskOrder } from './useTasks';

function task(id: string, position: number): Task {
  return {
    id,
    title: `任务 ${id}`,
    completed: false,
    position,
    createdAt: '2026-08-12T00:00:00.000Z',
    updatedAt: '2026-08-12T00:00:00.000Z',
  };
}

describe('任务拖动后的顺序', () => {
  it('按新顺序重新编号，与 SQL 的 n × 1000 保持一致', () => {
    const original = [task('a', 1000), task('b', 2000), task('c', 3000)];
    const next = applyTaskOrder(original, ['c', 'a', 'b']);
    expect(next.map((item) => item.id)).toEqual(['c', 'a', 'b']);
    expect(next.map((item) => item.position)).toEqual([1000, 2000, 3000]);
    // 不修改传入的数据，失败的请求可以恢复。
    expect(original.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(original.map((item) => item.position)).toEqual([1000, 2000, 3000]);
  });

  it('忽略不存在的 id 和重复 id', () => {
    const original = [task('a', 1000), task('b', 2000), task('c', 3000)];
    const next = applyTaskOrder(original, ['b', 'missing', 'b', 'c', 'a']);
    expect(next.map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(next.map((item) => item.position)).toEqual([1000, 2000, 3000]);
  });
});
