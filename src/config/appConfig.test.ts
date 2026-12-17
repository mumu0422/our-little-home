import { describe, expect, it } from 'vitest';
import { buildAppConfig, DEFAULT_HOME_QUOTE } from './appConfig';

const NOW = new Date('2026-08-12T12:00:00+08:00');

describe('读取小屋配置', () => {
  it('云端模式需要项目地址、Publishable key 和开始日期', () => {
    const result = buildAppConfig({}, NOW);
    expect(result.config).toBeNull();
    expect(result.issues.map((issue) => issue.field)).toEqual([
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_ANON_KEY',
      'VITE_COUPLE_START_DATE',
    ]);
  });

  it('合法配置可以生成云端设置，并清理首尾空格、使用默认寄语', () => {
    const result = buildAppConfig(
      {
        VITE_SUPABASE_URL: ' https://example.supabase.co ',
        VITE_SUPABASE_ANON_KEY: ' sb_publishable_example ',
        VITE_COUPLE_START_DATE: '2026-08-12',
        VITE_HOME_QUOTE: '   ',
      },
      NOW,
    );
    expect(result.issues).toEqual([]);
    expect(result.config).toEqual({
      demoMode: false,
      supabaseUrl: 'https://example.supabase.co',
      supabaseAnonKey: 'sb_publishable_example',
      startDate: '2026-08-12',
      quote: DEFAULT_HOME_QUOTE,
    });
  });

  it('拦截不安全的地址、无效或未来的日期与过长的寄语', () => {
    const result = buildAppConfig(
      {
        VITE_SUPABASE_URL: 'http://example.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'key',
        VITE_COUPLE_START_DATE: '2026-08-13',
        VITE_HOME_QUOTE: '很'.repeat(81),
      },
      NOW,
    );
    expect(result.config).toBeNull();
    expect(result.issues.map((issue) => issue.field)).toEqual([
      'VITE_SUPABASE_URL',
      'VITE_COUPLE_START_DATE',
      'VITE_HOME_QUOTE',
    ]);
    expect(
      buildAppConfig(
        {
          VITE_SUPABASE_URL: 'not a url',
          VITE_SUPABASE_ANON_KEY: 'key',
          VITE_COUPLE_START_DATE: '2026-02-30',
        },
        NOW,
      ).issues.map((issue) => issue.field),
    ).toEqual(['VITE_SUPABASE_URL', 'VITE_COUPLE_START_DATE']);
  });

  it('只有显式开启 demo 模式才使用本地演示数据，且不要求云端配置', () => {
    const result = buildAppConfig({ VITE_DEMO_MODE: 'true' }, NOW);
    expect(result.issues).toEqual([]);
    expect(result.config).toMatchObject({
      demoMode: true,
      supabaseUrl: '',
      supabaseAnonKey: '',
      startDate: '2026-08-12',
    });
  });
});
