import { describe, expect, it } from 'vitest';
import {
  daysTogether,
  formatFullDateTime,
  formatMessageTime,
  greetingFor,
  isAfterToday,
  parseDateOnly,
  todayLabel,
} from './date';

describe('在一起的天数', () => {
  it('开始当天算第 1 天，并随北京时间零点递增', () => {
    expect(daysTogether('2026-08-12', new Date('2026-08-12T00:00:00+08:00'))).toBe(1);
    expect(daysTogether('2026-08-12', new Date('2026-08-12T23:59:59+08:00'))).toBe(1);
    expect(daysTogether('2026-08-12', new Date('2026-08-13T00:00:00+08:00'))).toBe(2);
  });

  it('按北京时间自然日计算，不受设备时区影响', () => {
    // UTC 还是 8 月 12 日 16:30，但北京已经是 8 月 13 日 00:30。
    const now = new Date('2026-08-12T16:30:00Z');
    expect(daysTogether('2026-08-12', now)).toBe(2);
    expect(todayLabel(now)).toBe('8月13日 · 星期四');
  });

  it('未到开始日期返回 0；跨年、闰年都按真实日历计算', () => {
    expect(daysTogether('2026-08-12', new Date('2026-08-11T12:00:00+08:00'))).toBe(0);
    expect(daysTogether('2024-02-28', new Date('2024-03-01T12:00:00+08:00'))).toBe(3);
    expect(daysTogether('2025-12-31', new Date('2026-01-01T08:00:00+08:00'))).toBe(2);
  });

  it('只接受真实存在的 YYYY-MM-DD 日期', () => {
    expect(parseDateOnly('2026-02-28')).toEqual({ year: 2026, month: 2, day: 28 });
    expect(parseDateOnly('2026-02-29')).toBeNull();
    expect(parseDateOnly('2026-13-01')).toBeNull();
    expect(parseDateOnly('2026-8-12')).toBeNull();
    expect(daysTogether('不是一个日期', new Date())).toBe(0);
  });

  it('判断开始日期是否晚于今天（北京时间）', () => {
    const now = new Date('2026-08-12T16:30:00Z'); // 北京时间 8 月 13 日
    expect(isAfterToday('2026-08-14', now)).toBe(true);
    expect(isAfterToday('2026-08-13', now)).toBe(false);
    expect(isAfterToday('2026-08-12', now)).toBe(false);
  });
});

describe('问候语和时间展示', () => {
  it('按北京时间的时段切换问候语', () => {
    expect(greetingFor(new Date('2026-08-12T04:59:00+08:00'))).toBe('夜深了');
    expect(greetingFor(new Date('2026-08-12T05:00:00+08:00'))).toBe('早上好');
    expect(greetingFor(new Date('2026-08-12T11:00:00+08:00'))).toBe('中午好');
    expect(greetingFor(new Date('2026-08-12T13:00:00+08:00'))).toBe('下午好');
    expect(greetingFor(new Date('2026-08-12T18:00:00+08:00'))).toBe('晚上好');
    expect(greetingFor(new Date('2026-08-12T23:00:00+08:00'))).toBe('夜深了');
  });

  it('留言时间显示今天、昨天、今年日期和跨年日期', () => {
    const now = new Date('2026-01-01T00:10:00+08:00');
    expect(formatMessageTime('2026-01-01T00:05:00+08:00', now)).toBe('今天 00:05');
    expect(formatMessageTime('2025-12-31T23:55:00+08:00', now)).toBe('昨天 23:55');
    expect(formatMessageTime('2025-12-20T09:08:00+08:00', now)).toBe('2025年12月20日 09:08');
    expect(formatMessageTime('2025-06-01T09:08:00+08:00', new Date('2025-06-02T10:00:00+08:00'))).toBe('昨天 09:08');
    expect(formatMessageTime('2025-06-01T09:08:00+08:00', new Date('2025-06-03T10:00:00+08:00'))).toBe('6月1日 09:08');
    expect(formatMessageTime('不是时间', now)).toBe('');
  });

  it('云端 UTC 时间转换为北京时间展示', () => {
    expect(formatFullDateTime('2026-08-12T16:05:00Z')).toBe('2026年8月13日 00:05');
    expect(formatFullDateTime('invalid')).toBe('');
  });
});
