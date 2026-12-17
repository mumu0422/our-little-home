import { isAfterToday, parseDateOnly } from '../lib/date';

export const DEFAULT_HOME_QUOTE = '慢慢来，我们还有很长很长的以后。';

export interface AppConfig {
  demoMode: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  startDate: string;
  quote: string;
}

export interface ConfigIssue {
  field: string;
  message: string;
}

export interface ConfigResult {
  config: AppConfig | null;
  issues: ConfigIssue[];
}

type EnvLike = Record<string, unknown>;

function readString(env: EnvLike, key: string): string {
  const value = env[key];
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * 纯函数形式的配置读取，方便在测试里检查各种不完整的环境变量。
 * 缺少关键配置时宁可显示“布置未完成”，也不默默用错误的日期或假数据上线。
 */
export function buildAppConfig(env: EnvLike, now: Date = new Date()): ConfigResult {
  const issues: ConfigIssue[] = [];
  const demoMode = readString(env, 'VITE_DEMO_MODE').toLowerCase() === 'true';
  const supabaseUrl = readString(env, 'VITE_SUPABASE_URL');
  const supabaseAnonKey = readString(env, 'VITE_SUPABASE_ANON_KEY');
  let startDate = readString(env, 'VITE_COUPLE_START_DATE');
  const quote = readString(env, 'VITE_HOME_QUOTE') || DEFAULT_HOME_QUOTE;

  if (demoMode && !startDate) startDate = '2026-08-12';

  if (!demoMode) {
    if (!supabaseUrl) {
      issues.push({ field: 'VITE_SUPABASE_URL', message: '还没有填写 Supabase 项目地址' });
    } else {
      try {
        const parsed = new URL(supabaseUrl);
        if (parsed.protocol !== 'https:') {
          issues.push({ field: 'VITE_SUPABASE_URL', message: 'Supabase 项目地址需要以 https:// 开头' });
        }
      } catch {
        issues.push({ field: 'VITE_SUPABASE_URL', message: 'Supabase 项目地址格式不正确' });
      }
    }
    if (!supabaseAnonKey) {
      issues.push({ field: 'VITE_SUPABASE_ANON_KEY', message: '还没有填写 Supabase 的 Publishable key' });
    }
  }

  if (!startDate) {
    issues.push({ field: 'VITE_COUPLE_START_DATE', message: '还没有填写在一起的第一天' });
  } else if (!parseDateOnly(startDate)) {
    issues.push({ field: 'VITE_COUPLE_START_DATE', message: '在一起的第一天需要是 YYYY-MM-DD 格式的有效日期' });
  } else if (isAfterToday(startDate, now)) {
    issues.push({ field: 'VITE_COUPLE_START_DATE', message: '在一起的第一天不能晚于今天' });
  }

  if (quote.length > 80) {
    issues.push({ field: 'VITE_HOME_QUOTE', message: '首页寄语请控制在 80 个字以内' });
  }

  if (issues.length > 0) return { config: null, issues };

  return {
    config: {
      demoMode,
      supabaseUrl: demoMode ? '' : supabaseUrl,
      supabaseAnonKey: demoMode ? '' : supabaseAnonKey,
      startDate,
      quote,
    },
    issues: [],
  };
}

export const appConfigResult = buildAppConfig(import.meta.env);
