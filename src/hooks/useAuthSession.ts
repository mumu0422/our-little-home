import { useCallback, useEffect, useRef, useState } from 'react';
import { describeSyncFailure } from '../lib/errors';
import type { AuthGateway, AuthUser } from '../services/types';

export type AuthSessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'error'; message: string }
  | { status: 'authenticated'; user: AuthUser };

export function useAuthSession(auth: AuthGateway) {
  const [state, setState] = useState<AuthSessionState>({ status: 'loading' });
  const mountedRef = useRef(true);
  const bootstrappedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const bootstrap = useCallback(async () => {
    bootstrappedRef.current = false;
    setState({ status: 'loading' });
    try {
      const user = await auth.getUser();
      if (!mountedRef.current) return;
      bootstrappedRef.current = true;
      setState(user ? { status: 'authenticated', user } : { status: 'anonymous' });
    } catch (caught) {
      describeSyncFailure('恢复登录状态', caught);
      if (!mountedRef.current) return;
      setState({ status: 'error', message: '暂时连不上云端，没办法确认登录状态。' });
    }
  }, [auth]);

  useEffect(() => {
    void bootstrap();
    const unsubscribe = auth.onChange((user) => {
      // 初始化完成前的事件可能是 INITIAL_SESSION，以 bootstrap 的验证结果为准。
      if (!mountedRef.current || !bootstrappedRef.current) return;
      setState(user ? { status: 'authenticated', user } : { status: 'anonymous' });
    });
    return unsubscribe;
  }, [auth, bootstrap]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const user = await auth.signIn(email, password);
      bootstrappedRef.current = true;
      if (mountedRef.current) setState({ status: 'authenticated', user });
      return user;
    },
    [auth],
  );

  const signOut = useCallback(async () => {
    await auth.signOut();
    if (mountedRef.current) setState({ status: 'anonymous' });
  }, [auth]);

  return { state, retry: bootstrap, signIn, signOut };
}
