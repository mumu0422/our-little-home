export const SHANGHAI_TIME_ZONE = 'Asia/Shanghai';

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export interface ClockTime extends CalendarDate {
  hour: number;
  minute: number;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const clockFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function readParts(formatter: Intl.DateTimeFormat, date: Date): CalendarDate & Record<string, number> {
  const result: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') result[part.type] = Number(part.value);
  }
  return result as CalendarDate & Record<string, number>;
}

/** 把任意时刻换算成北京时间的“年月日”，不受设备所在时区影响。 */
export function shanghaiClock(date: Date): ClockTime {
  const parts = readParts(clockFormatter, date);
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
  };
}

/** 解析严格的 YYYY-MM-DD，并排除 2 月 30 日这类不存在的日期。 */
export function parseDateOnly(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function utcDayNumber(date: CalendarDate): number {
  return Math.floor(Date.UTC(date.year, date.month - 1, date.day) / 86_400_000);
}

/**
 * 在一起的天数：开始当天算第 1 天，按北京时间的自然日递增。
 * 开始日期比今天晚时返回 0，由配置校验负责拦住这种输入。
 */
export function daysTogether(startDate: string, now: Date = new Date()): number {
  const start = parseDateOnly(startDate);
  if (!start) return 0;
  const today = readParts(dateFormatter, now);
  const difference = utcDayNumber(today) - utcDayNumber(start);
  return Math.max(0, difference + 1);
}

export function isAfterToday(startDate: string, now: Date = new Date()): boolean {
  const start = parseDateOnly(startDate);
  if (!start) return false;
  return utcDayNumber(start) > utcDayNumber(readParts(dateFormatter, now));
}

export function formatLongDate(value: string): string {
  const date = parseDateOnly(value);
  if (!date) return value;
  return `${date.year}年${date.month}月${date.day}日`;
}

export function startYear(value: string): string {
  return value.slice(0, 4);
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'] as const;

export function todayLabel(now: Date = new Date()): string {
  const parts = readParts(dateFormatter, now);
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return `${parts.month}月${parts.day}日 · ${WEEKDAYS[weekday]}`;
}

export function greetingFor(now: Date = new Date()): string {
  const { hour } = shanghaiClock(now);
  if (hour >= 5 && hour < 11) return '早上好';
  if (hour >= 11 && hour < 13) return '中午好';
  if (hour >= 13 && hour < 18) return '下午好';
  if (hour >= 18 && hour < 23) return '晚上好';
  return '夜深了';
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 留言时间：今天 / 昨天 / 今年内的日期 / 跨年日期，统一显示为北京时间。 */
export function formatMessageTime(iso: string, now: Date = new Date()): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  const message = shanghaiClock(parsed);
  const today = readParts(dateFormatter, now);
  const dayDifference = utcDayNumber(today) - utcDayNumber(message);
  const time = `${pad2(message.hour)}:${pad2(message.minute)}`;
  if (dayDifference === 0) return `今天 ${time}`;
  if (dayDifference === 1) return `昨天 ${time}`;
  if (message.year === today.year) return `${message.month}月${message.day}日 ${time}`;
  return `${message.year}年${message.month}月${message.day}日 ${time}`;
}

export function formatFullDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  const value = shanghaiClock(parsed);
  return `${value.year}年${value.month}月${value.day}日 ${pad2(value.hour)}:${pad2(value.minute)}`;
}

export function formatClockTime(value: Date): string {
  const time = shanghaiClock(value);
  return `${pad2(time.hour)}:${pad2(time.minute)}`;
}
