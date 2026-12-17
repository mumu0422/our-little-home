import type { AppConfig } from '../config/appConfig';
import { createDemoBackend } from './demoBackend';
import { createSupabaseBackend } from './supabaseBackend';
import type { Backend } from './types';

export function createBackend(config: AppConfig): Backend {
  if (config.demoMode) return createDemoBackend();
  return createSupabaseBackend({
    url: config.supabaseUrl,
    publishableKey: config.supabaseAnonKey,
  });
}

export type { AuthUser, Backend } from './types';
