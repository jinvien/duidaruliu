import React, { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { AppToaster, TooltipProvider } from '@ddrl/ui';

import Iframe from '../pages/iframe';
import Chat from '../pages/chat';
import Setting from '../pages/setting';
import store from '../store';
import {
  initializeApp,
  syncSystemTheme,
  updateAppSettings,
  type AppState,
} from '../store/appSlice';
import { initializeQuickCommands, setQuickCommands } from '../store/quickCommandSlice';
import { initializeOllama, setOllamaModelParams, setOllamaUrl } from '../store/ollamaSlice';
import {
  ACTIVE_CUSTOM_MODEL_STORAGE_KEY,
  CONTEXT_CHOICE_STORAGE_KEY,
  CUSTOM_SERVICES_STORAGE_KEY,
  MODEL_TOGGLES_STORAGE_KEY,
  hydrateCustomModels,
  initializeCustomModels,
} from '../store/customModelSlice';
import { selectCombinedModels, selectSelectedModelKey } from '../models/selection';
import type { OllamaModelParams } from '../hooks/useOllama';
import {
  initializeMcp,
  setMcpServers,
  setMcpToolsEnabled,
  setToolApprovalMode,
} from '../store/mcpSlice';
import { useAppDispatch, useAppSelector } from '../hooks/useStore';
import { refreshAgentTools } from '../agent/runtime';
import { readMcpLocalChange } from '../mcp/page';
import { closeMcpSessions, syncMcpSessions } from '../mcp/session';
import { getChatHost, type SettingTab } from '../host';
import { loadStoredLanguage } from '../i18n';
import { seedStorageDefaults } from '../storage/seed';
import { ChatLayoutProvider, useMinWidth } from './layout';
import { OPEN_SETTINGS_EVENT, SHELL_MODE_EVENT } from './types';
import { isShellView, shellViewFromLocation, type ShellView } from './nav';

import '@ddrl/ui/globals.css';

type ChatRootProps = {
  /** 这份文档是否持有 MCP 连接。以 ?appMode=setting 打开的旧入口不持有。 */
  ownsRuntime: boolean;
  /** 扩展在卸载时清掉自己的 Origin 规则。 */
  onRuntimeStop?: () => Promise<void> | void;
};

type NavContextValue = {
  view: ShellView;
  push: (view: ShellView) => void;
  back: () => void;
};

const NavContext = React.createContext<NavContextValue>({
  view: { name: 'chat' },
  push: () => {},
  back: () => {},
});

export function useShellNav() {
  return React.useContext(NavContext);
}

const SidePanelMain: React.FC = () => {
  const dispatch = useAppDispatch();
  const { view, back } = useShellNav();
  const wide = useMinWidth(800);
  const splitSettings = (getChatHost().layout ?? 'compact') === 'desktop' && wide;

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleThemeChange = (event: MediaQueryListEvent) => {
      if (store.getState().app.theme === 'system') dispatch(syncSystemTheme(event.matches));
    };
    mediaQuery.addEventListener('change', handleThemeChange);

    const unsubscribe = getChatHost().storage.subscribe((changes, area) => {
      if (area === 'local') {
        const services = changes[CUSTOM_SERVICES_STORAGE_KEY];
        const active = changes[ACTIVE_CUSTOM_MODEL_STORAGE_KEY];
        const toggles = changes[MODEL_TOGGLES_STORAGE_KEY];
        const contextChoice = changes[CONTEXT_CHOICE_STORAGE_KEY];
        if (services || active || toggles || contextChoice) {
          dispatch(
            hydrateCustomModels({
              services: services?.newValue,
              activeId: active?.newValue,
              modelToggles: toggles?.newValue,
              hasServices: Boolean(services),
              hasActive: Boolean(active),
              hasToggles: Boolean(toggles),
              contextChoice: contextChoice?.newValue,
              hasContextChoice: Boolean(contextChoice),
            })
          );
        }
        return;
      }
      if (area !== 'sync') return;
      if (changes.appSettings?.newValue) {
        dispatch(updateAppSettings(changes.appSettings.newValue as AppState));
      }
      if (changes.ollamaModelParams?.newValue) {
        dispatch(setOllamaModelParams(changes.ollamaModelParams.newValue as OllamaModelParams));
      }
      const settings = changes.ollamaSettings?.newValue as { url?: string } | undefined;
      if (settings?.url) {
        dispatch(setOllamaUrl(settings.url));
        dispatch(initializeOllama());
      }
    });

    return () => {
      mediaQuery.removeEventListener('change', handleThemeChange);
      unsubscribe();
    };
  }, [dispatch]);

  const page =
    view.name === 'iframe' ? (
      <Iframe url={view.url} onBack={back} />
    ) : view.name === 'settings' || view.name === 'detail' ? (
      <Setting />
    ) : view.name === 'chat' ? (
      <Chat />
    ) : (
      <div>404</div>
    );
  return (
    <div key={pageKey(view, splitSettings)} className="nav-page">
      {page}
    </div>
  );
};

/** Settings shown side by side swap only the detail pane, so the page itself must not replay its push. */
function pageKey(view: ShellView, splitSettings: boolean) {
  if (view.name === 'detail') return splitSettings ? 'settings' : `detail:${view.page}`;
  if (view.name === 'iframe') return `iframe:${view.url}`;
  return view.name;
}

const ThemedApp: React.FC<ChatRootProps> = ({ ownsRuntime, onRuntimeStop }) => {
  const dispatch = useAppDispatch();
  const { isDarkMode, glass, glassMaterial, glassRefraction, background, lang } = useAppSelector(
    (state) => state.app
  );
  const [view, setView] = useState<ShellView>(() => {
    const stored = history.state?.ddrlView;
    return isShellView(stored) ? stored : shellViewFromLocation();
  });
  const [direction, setDirection] = useState<'initial' | 'forward' | 'back'>('initial');
  const { ollamaUrl } = useAppSelector((state) => state.ollama);
  const mcpServers = useAppSelector((state) => state.mcp.servers);
  const mcpLoaded = useAppSelector((state) => state.mcp.loaded);
  const mcpToolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const listedModels = useAppSelector(selectCombinedModels);
  const selectedModel = useAppSelector(selectSelectedModelKey);

  const push = (next: ShellView) => {
    setDirection('forward');
    window.history.pushState({ ddrlView: next }, '');
    setView(next);
  };
  const back = () => {
    setDirection('back');
    window.history.back();
  };

  useEffect(() => {
    const onPop = () => {
      setDirection('back');
      const stored = history.state?.ddrlView;
      setView(isShellView(stored) ? stored : shellViewFromLocation());
    };
    const onOpenSettings = (event: Event) => {
      const tab = (event as CustomEvent<{ tab?: SettingTab }>).detail?.tab;
      push(tab ? { name: 'detail', page: tab } : { name: 'settings' });
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener(OPEN_SETTINGS_EVENT, onOpenSettings);
    window.addEventListener(SHELL_MODE_EVENT, onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener(OPEN_SETTINGS_EVENT, onOpenSettings);
      window.removeEventListener(SHELL_MODE_EVENT, onPop);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDarkMode);
    root.dataset.glass = glass;
    root.dataset.glassMaterial = glassMaterial;
    root.dataset.glassRefraction = glassRefraction;
    root.dataset.bg = background;
    root.lang = lang;
    root.style.colorScheme = isDarkMode ? 'dark' : 'light';
  }, [isDarkMode, glass, glassMaterial, glassRefraction, background, lang]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await seedStorageDefaults(getChatHost().storage, navigator.language);
      if (cancelled) return;
      await loadStoredLanguage();
      dispatch(initializeOllama());
      dispatch(initializeCustomModels());
      dispatch(initializeApp());
      dispatch(initializeQuickCommands());
      dispatch(initializeMcp());
    })();
    if (!ownsRuntime) {
      return () => {
        cancelled = true;
      };
    }
    return () => {
      cancelled = true;
      void (async () => {
        await closeMcpSessions();
        await onRuntimeStop?.();
      })();
    };
  }, [dispatch, ownsRuntime, onRuntimeStop]);

  useEffect(() => {
    return getChatHost().storage.subscribe((changes, area) => {
      if (area === 'sync' && changes.quickCommands) {
        dispatch(setQuickCommands(changes.quickCommands.newValue));
      }
    });
  }, [dispatch]);

  useEffect(() => {
    if (!ownsRuntime) return;
    return getChatHost().storage.subscribe((changes, area) => {
      const next = readMcpLocalChange(area, changes);
      if (!next) return;
      if (next.servers) dispatch(setMcpServers(next.servers));
      if (next.toolsEnabled !== undefined) dispatch(setMcpToolsEnabled(next.toolsEnabled));
      if (next.approvalMode) dispatch(setToolApprovalMode(next.approvalMode));
    });
  }, [dispatch, ownsRuntime]);

  useEffect(() => {
    if (!ownsRuntime || !mcpLoaded) return;
    void syncMcpSessions(mcpServers).finally(() => refreshAgentTools());
  }, [ownsRuntime, mcpLoaded, mcpServers]);

  useEffect(() => {
    if (!ownsRuntime || !mcpLoaded) return;
    refreshAgentTools();
  }, [ownsRuntime, mcpLoaded, mcpToolsEnabled, listedModels, selectedModel]);

  useEffect(() => {
    const onPointerUp = (event: PointerEvent) => {
      const startX = (event.currentTarget as Window & { __ddrlSwipe?: number }).__ddrlSwipe;
      if (startX == null) return;
      delete (event.currentTarget as Window & { __ddrlSwipe?: number }).__ddrlSwipe;
      if (view.name === 'chat') return;
      if (event.clientX - startX > 72) back();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.clientX > 24 || view.name === 'chat') return;
      (window as Window & { __ddrlSwipe?: number }).__ddrlSwipe = event.clientX;
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [view.name]);

  if (!ollamaUrl) return null;

  return (
    <TooltipProvider>
      <AppToaster />
      <ChatLayoutProvider layout={getChatHost().layout ?? 'compact'}>
        <NavContext.Provider value={{ view, push, back }}>
          <div
            className={`chat-shell chat-shell-${getChatHost().layout ?? 'compact'} chat-canvas h-full nav-${direction}`}
          >
            <SidePanelMain />
          </div>
        </NavContext.Provider>
      </ChatLayoutProvider>
    </TooltipProvider>
  );
};

const ChatRoot: React.FC<ChatRootProps> = (props) => (
  <Provider store={store}>
    <ThemedApp {...props} />
  </Provider>
);

export default ChatRoot;
