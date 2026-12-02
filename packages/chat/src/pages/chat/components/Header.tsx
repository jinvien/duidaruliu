import React, { useSyncExternalStore } from 'react';
import { App as AntdApp, Button, Badge, Tooltip } from 'antd';
import { MenuOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { agentIsStreaming, getAgentActivity, resetAgentTranscript, subscribeAgentActivity } from '../../../agent/runtime';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import { selectSelectedModelLabel } from '../../../models/selection';
import { setMessages } from '../../../store/chatSlice';
import {
  initializeConversations,
  setIsShowHistoryPanel,
  setIsViewHistoryMode,
  storeCurrentMessagesFunc,
} from '../../../store/historySlice';
import { useChatLayout } from '../../../shell/layout';

import { getMcpRuntime, subscribeMcpRuntime } from '../../../mcp/session';

// import local styles
import Styles from '../index.module.less';

const HeaderSection: React.FC = () => {
  const { message: antdMessage } = AntdApp.useApp();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  useSyncExternalStore(subscribeAgentActivity, getAgentActivity, getAgentActivity);
  const messages = useAppSelector((state) => state.chat.messages);
  const modelLabel = useAppSelector(selectSelectedModelLabel);
  const { isViewHistoryMode, isShowHistoryPanel } = useAppSelector((state) => state.history);
  const { responseStatus } = useAppSelector((state) => state.chat);
  const mcpToolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const mcpServers = useAppSelector((state) => state.mcp.servers);
  const mcpRuntime = useSyncExternalStore(subscribeMcpRuntime, getMcpRuntime, getMcpRuntime);
  const layout = useChatLayout();

  const createNewChat = async () => {
    if (agentIsStreaming() || responseStatus !== 'end') {
      antdMessage.warning(t('chat.waitingForEnd'));
      return;
    }

    if (!messages.length) {
      antdMessage.success(t('chat.isLatest'));
      return;
    }
    if (isViewHistoryMode) {
      dispatch(setIsViewHistoryMode(false));
    }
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
      variant="text"
      color="default"
      shape="circle"
      className={Styles.chromeButton}
      icon={<MenuOutlined />}
      aria-label={t('chat.openSideMenu')}
      onClick={() => {
        dispatch(setIsShowHistoryPanel(!isShowHistoryPanel));
      }}
    />
  );

  return (
    <header className={Styles.chrome}>
      <div className={Styles.chromeGlass} />
      <div className={layout === 'desktop' ? `${Styles.chromeRow} ${Styles.reading}` : Styles.chromeRow}>
        <Badge
          dot={mcpDisconnected}
          status="warning"
          offset={[-4, 6]}
          className={Styles.chromeBadge}
        >
          {mcpDisconnected ? (
            <Tooltip title={t('chat.mcpDisconnected')}>{menuButton}</Tooltip>
          ) : (
            menuButton
          )}
        </Badge>
        {modelLabel ? (
          <div className={Styles.chromeTitle} title={modelLabel}>
            <span className={Styles.chromeTitleText}>{modelLabel}</span>
          </div>
        ) : null}
        <Button
          variant="text"
          color="default"
          shape="circle"
          className={Styles.chromeButton}
          icon={<PlusOutlined />}
          aria-label={t('chat.newChat')}
          onClick={() => createNewChat()}
        />
      </div>
    </header>
  );
};

export default HeaderSection;
