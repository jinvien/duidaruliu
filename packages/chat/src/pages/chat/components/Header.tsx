import React, { useSyncExternalStore } from 'react';
import { notify } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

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
  setIsShowHistoryPanel,
  setIsViewHistoryMode,
  storeCurrentMessages,
} from '../../../store/historySlice';
import { setThemePreference, type ThemePreference } from '../../../store/appSlice';
import ChatBar from '../../../shell/ChatBar';
import { useShellNav } from '../../../shell/ChatRoot';
import { exportConversations } from '../../../utils/filesHelper';

const HeaderSection: React.FC<{ collapsed: boolean }> = ({ collapsed }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { push } = useShellNav();

  useSyncExternalStore(subscribeAgentActivity, getAgentActivity, getAgentActivity);
  const messages = useAppSelector((state) => state.chat.messages);
  const modelLabel = useAppSelector(selectSelectedModelLabel);
  const { isViewHistoryMode, isShowHistoryPanel } = useAppSelector((state) => state.history);
  const { responseStatus } = useAppSelector((state) => state.chat);
  const theme = useAppSelector((state) => state.app.theme);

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
    dispatch(setMessages({ messages: [] }));
    if (!isViewHistoryMode) await dispatch(storeCurrentMessages(saved));
  };

  const setTheme = (next: ThemePreference) => dispatch(setThemePreference(next));

  return (
    <ChatBar
      title={title}
      collapsed={collapsed}
      theme={theme}
      canExport={messages.length > 0}
      onToggleHistory={() => dispatch(setIsShowHistoryPanel(!isShowHistoryPanel))}
      onNewChat={() => void createNewChat()}
      onOpenSettings={() => push({ name: 'settings' })}
      onExport={() =>
        exportConversations('chat', [
          {
            messages,
            lastUpdatedAt: Date.now(),
            lastModel: messages.at(-1)?.model ?? '',
          },
        ])
      }
      onThemeChange={setTheme}
    />
  );
};

export default HeaderSection;
