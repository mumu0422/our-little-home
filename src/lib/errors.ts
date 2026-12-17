function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return '';
}

export function friendlyAuthError(error: unknown): string {
  const message = errorText(error);
  if (/invalid login credentials/i.test(message)) return '邮箱或密码不太对，再试一次吧。';
  if (/email not confirmed/i.test(message)) return '这个账号还没有完成邮箱确认，请先在 Supabase 后台确认它。';
  if (/rate limit|too many/i.test(message)) return '尝试的次数有点多，请稍等一会儿再试。';
  if (/failed to fetch|fetch failed|network|timeout|timed out/i.test(message)) {
    return '网络好像走丢了，请检查网络后再试一次。';
  }
  return '暂时没能登录，请稍后重试。';
}

export function describeSyncFailure(scope: string, error: unknown): void {
  // 只留在开发者控制台，方便排查，不把技术细节和密钥暴露到页面上。
  console.warn(`[我们的小屋] ${scope}失败：`, error);
}
