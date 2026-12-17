import { useCallback, useEffect, useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ProfileSheet } from './components/ProfileSheet';
import { ToastProvider } from './components/ToastProvider';
import { TopBar } from './components/TopBar';
import { type ConfigIssue, type AppConfig, appConfigResult } from './config/appConfig';
import { AuthScreen } from './features/auth/AuthScreen';
import {
  AuthTroubleScreen,
  ConfigScreen,
  NoAccessScreen,
  SplashScreen,
} from './features/auth/StateScreens';
import { HomePage } from './features/home/HomePage';
import { MessagesPage } from './features/messages/MessagesPage';
import { PromisesPage } from './features/promises/PromisesPage';
import { TasksPage } from './features/tasks/TasksPage';
import { useAuthSession } from './hooks/useAuthSession';
import { useCloudResource } from './hooks/useCloudResource';
import { createBackend } from './services';
import type { AuthUser, Backend } from './services/types';
import { parseTab, type TabId } from './app/tabs';

export interface AppProps {
  config?: AppConfig | null;
  issues?: ConfigIssue[];
  backend?: Backend;
}

export function App({
  config = appConfigResult.config,
  issues = appConfigResult.issues,
  backend,
}: AppProps) {
  if (!config) return <ConfigScreen issues={issues} />;
  return (
    <ToastProvider>
      <ConfiguredApp config={config} backend={backend} />
    </ToastProvider>
  );
}

function ConfiguredApp({ config, backend: injectedBackend }: { config: AppConfig; backend?: Backend }) {
  const backend = useMemo(() => injectedBackend ?? createBackend(config), [injectedBackend, config]);
  const { state, retry, signIn, signOut } = useAuthSession(backend.auth);

  if (state.status === 'loading') return <SplashScreen message="正在确认是不是你…" />;
  if (state.status === 'error') return <AuthTroubleScreen message={state.message} onRetry={() => void retry()} />;
  if (state.status === 'anonymous') {
    return <AuthScreen demoMode={config.demoMode} onSignIn={(email, password) => signIn(email, password)} />;
  }
  return (
    <Cabin
      key={state.user.id}
      config={config}
      backend={backend}
      user={state.user}
      onSignOut={signOut}
    />
  );
}

function readTabFromLocation(): TabId {
  return parseTab(window.location.hash.replace(/^#\/?/, '')) ?? 'home';
}

function Cabin({
  config,
  backend,
  user,
  onSignOut,
}: {
  config: AppConfig;
  backend: Backend;
  user: AuthUser;
  onSignOut: () => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<TabId>(readTabFromLocation);
  const [refreshTick, setRefreshTick] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);

  // 成员名单同时是白名单：RLS 只允许名单里的两个账号读到内容。
  const membersResource = useCloudResource<Awaited<ReturnType<Backend['members']['list']>>>(
    useCallback(() => backend.members.list(), [backend]),
    refreshTick,
  );

  useEffect(() => {
    const syncFromLocation = () => setActiveTab(readTabFromLocation());
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  const navigate = useCallback((tab: TabId) => {
    setActiveTab(tab);
    const target = `#${tab}`;
    if (window.location.hash !== target) window.history.pushState(null, '', target);
  }, []);

  useEffect(() => {
    document.getElementById('app-scroll')?.scrollTo({ top: 0 });
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, [activeTab]);

  const members = membersResource.data;

  if (membersResource.loading && !members) {
    return <SplashScreen message="正在打开我们的小屋…" />;
  }

  if (membersResource.error && !members) {
    return (
      <main className="state-screen">
        <section className="state-card" role="alert">
          <h1 className="state-card__title">暂时没能打开小屋</h1>
          <p className="state-card__text">云端没有回应，请检查网络后再试一次。你们的内容并没有被清除。</p>
          <button type="button" className="secondary-button" onClick={() => void membersResource.refresh()}>
            重新连接
          </button>
        </section>
      </main>
    );
  }

  if (!members || members.length === 0) {
    return <NoAccessScreen email={user.email} onSignOut={onSignOut} />;
  }

  const me = members.find((member) => member.userId === user.id);
  if (!me) return <NoAccessScreen email={user.email} onSignOut={onSignOut} />;
  const partner = members.find((member) => member.userId !== user.id);

  const saveNickname = async (nickname: string) => {
    const updated = await backend.members.updateNickname(user.id, nickname);
    membersResource.updateData((current) =>
      current.map((member) => (member.userId === updated.userId ? updated : member)),
    );
  };

  const refreshFromHeader = () => setRefreshTick((tick) => tick + 1);

  return (
    <>
      <div className="ambient" aria-hidden="true">
        <span className="ambient__orb ambient__orb--one" />
        <span className="ambient__orb ambient__orb--two" />
        <div className="ambient__note ambient__note--left">
          <span>所爱隔山海</span>
          <span>山海皆可平</span>
        </div>
        <div className="ambient__note ambient__note--right" lang="en">
          <em>two of us,</em>
          <span>one little home.</span>
        </div>
      </div>

      <div className="app-frame" id="app-scroll">
        <TopBar
          startDate={config.startDate}
          myNickname={me.nickname}
          refreshing={membersResource.refreshing}
          onRefresh={refreshFromHeader}
          onOpenProfile={() => setProfileOpen(true)}
          onGoHome={() => navigate('home')}
        />
        <main className="page-container" key={activeTab}>
          {activeTab === 'home' ? (
            <HomePage
              startDate={config.startDate}
              quote={config.quote}
              myNickname={me.nickname}
              demoMode={config.demoMode}
              sync={{
                loading: membersResource.loading,
                refreshing: membersResource.refreshing,
                error: membersResource.error,
                hasData: members !== null,
                lastSyncedAt: membersResource.lastSyncedAt,
                onRetry: () => void membersResource.refresh(),
              }}
            />
          ) : null}
          {activeTab === 'tasks' ? (
            <TasksPage backend={backend} reloadKey={refreshTick} demoMode={config.demoMode} />
          ) : null}
          {activeTab === 'messages' ? (
            <MessagesPage
              backend={backend}
              reloadKey={refreshTick}
              demoMode={config.demoMode}
              me={me}
              members={members}
            />
          ) : null}
          {activeTab === 'promises' ? (
            <PromisesPage backend={backend} reloadKey={refreshTick} demoMode={config.demoMode} />
          ) : null}
        </main>
      </div>

      <BottomNav activeTab={activeTab} onNavigate={navigate} />

      <ProfileSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        me={me}
        partner={partner}
        email={user.email}
        demoMode={config.demoMode}
        onSaveNickname={saveNickname}
        onSignOut={onSignOut}
      />
    </>
  );
}
