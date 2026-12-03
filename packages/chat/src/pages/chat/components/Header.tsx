import React, { useSyncExternalStore } from 'react';
import { Button, GlassGroup, Menu, MenuItem, MenuSeparator, notify } from '@ddrl/ui';
import { Ellipsis, Menu as MenuIcon, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

import {
  agentIsStreaming,
  getAgentActivity,
  resetAgentTranscript,
  subscribeAgentActivity,
} from '../../../agent/runtime';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import { selectSelectedModelLabel } from '../../../models/selection';
import { setMessages } from '../../../store/chatSlice';
import {
  initializeConversations,
  setIsShowHistoryPanel,
  setIsViewHistoryMode,
  storeCurrentMessagesFunc,
} from '../../../store/historySlice';
import {
  THEME_PREFERENCES,
  setThemePreference,
  type ThemePreference,
} from '../../../store/appSlice';
import { useShellNav } from '../../../shell/ChatRoot';
import { getMcpRuntime, subscribeMcpRuntime } from '../../../mcp/session';
import { exportJsonArrayToFile } from '../../../utils/filesHelper';
import store from '../../../store';
import { Tooltip } from '@ddrl/ui';

const HeaderSection: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { push } = useShellNav();

  useSyncExternalStore(subscribeAgentActivity, getAgentActivity, getAgentActivity);
  const messages = useAppSelector((state) => state.chat.messages);
  const modelLabel = useAppSelector(selectSelectedModelLabel);
  const { isViewHistoryMode, isShowHistoryPanel } = useAppSelector((state) => state.history);
  const { responseStatus } = useAppSelector((state) => state.chat);
  const mcpToolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const mcpServers = useAppSelector((state) => state.mcp.servers);
  const theme = useAppSelector((state) => state.app.theme);
  const mcpRuntime = useSyncExternalStore(subscribeMcpRuntime, getMcpRuntime, getMcpRuntime);

  const titleSource = messages.find((message) => message.role === 'user') ?? messages[0];
  const title = titleSource?.content.trim() || modelLabel;

  const createNewChat = async () => {
    if (agentIsStreaming() || responseStatus !== 'end') {
      notify.warning(t('chat.waitingForEnd'));
      return;
    }
    if (!messages.length) return;
    if (isViewHistoryMode) dispatch(setIsViewHistoryMode(false));
    if (!resetAgentTranscript()) return;
    const saved = messages;
    dispatch(setMessages({ messages: [], isSaveCurrent: false }));
    if (!isViewHistoryMode) {
      await storeCurrentMessagesFunc(saved);
      dispatch(initializeConversations());
    }
  };

  const mcpDisconnected =
    mcpToolsEnabled &&
    mcpServers.some(
      (server) =>
        server.enabled &&
        mcpRuntime.find((item) => item.name === server.name)?.status !== 'connected'
    );

  const menuButton = (
    <Button
      variant="glass"
      size="icon"
      aria-label={t('chat.openSideMenu')}
      className="relative"
      onClick={() => dispatch(setIsShowHistoryPanel(!isShowHistoryPanel))}
    >
      <MenuIcon className="size-5" />
      {mcpDisconnected ? (
        <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-warning" />
      ) : null}
    </Button>
  );

  const setTheme = (next: ThemePreference) => dispatch(setThemePreference(next));

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex h-(--bar-h) max-w-[760px] items-center gap-2 px-3">
        <div className="pointer-events-auto">
          <GlassGroup>
            {mcpDisconnected ? (
              <Tooltip content={t('chat.mcpDisconnected')}>{menuButton}</Tooltip>
            ) : (
              menuButton
            )}
          </GlassGroup>
        </div>
        {title ? (
          <div className="pointer-events-none min-w-0 flex-1 truncate text-left text-body font-semibold">
            {title}
          </div>
        ) : (
          <div className="flex-1" />
        )}
        <div className="pointer-events-auto">
          <GlassGroup>
            <Button
              variant="glass"
              size="icon"
              aria-label={t('chat.newChat')}
              onClick={() => void createNewChat()}
            >
              <Plus className="size-5" />
            </Button>
            <Menu
              align="end"
              trigger={
                <Button variant="glass" size="icon" aria-label={t('chat.more')}>
                  <Ellipsis className="size-5" />
                </Button>
              }
            >
              <MenuItem onClick={() => push({ name: 'settings' })}>
                {t('chat.settingsTitle')}
              </MenuItem>
              <MenuItem
                disabled={!messages.length}
                onClick={() => {
                  const current = store.getState().chat.messages;
                  if (!current.length) return;
                  exportJsonArrayToFile(
                    [
                      {
                        messages: current,
                        lastUpdatedAt: Date.now(),
                        lastModel: current[current.length - 1]?.model ?? '',
                      },
                    ],
                    `ddrl_chat_${dayjs().format('YYYY_MM_DD')}.json`
                  );
                  notify.success(t('chat.exportSuccess'));
                }}
              >
                {t('chat.exportThis')}
              </MenuItem>
              <MenuSeparator />
              {THEME_PREFERENCES.map((item) => (
                <MenuItem
                  key={item}
                  checked={theme === item}
                  closeOnClick={false}
                  onClick={() => setTheme(item)}
                >
                  {t(`appearance.${item}`)}
                </MenuItem>
              ))}
            </Menu>
          </GlassGroup>
        </div>
      </div>
    </header>
  );
};

export default HeaderSection;
