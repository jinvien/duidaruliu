import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollEdge } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

import HeaderSection from './components/Header';
import ChatContent from './components/ChatContent';
import HistoryPanel from './components/HistoryPanel';
import ChatSender from './components/ChatSender';
import ModelStatusCard from './components/ModelStatusCard';

import { useChat } from '../../hooks/useChat';
import { useOllamaTags } from '../../hooks/useOllama';
import { useAppDispatch, useAppSelector } from '../../hooks/useStore';

import { setIsViewHistoryMode, setIsShowHistoryPanel } from '../../store/historySlice';
import { replaceConversationForTranslate } from './translateConversation';
import { loadPageRef } from '../../store/pageSlice';
import { setOllamaModelParams } from '../../store/ollamaSlice';

import { getChatHost } from '../../host';
import { SELECTION_COMMANDS } from '../../constants/command';
import { selectSelectedModelLabel } from '../../models/selection';
import {
  hasModelSetupIssue,
  hasNoSelectableModels,
  selectModelReadiness,
} from '../../models/readiness';
import { PROMPTS } from '../../constants/prompt';

import { useChatLayout, useMinWidth } from '../../shell/layout';
import type { Message } from '../../store/chatSlice';

const ChatPage: React.FC = () => {
  const { sendMessage } = useChat();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const { ollamaModelParams, ollamaUrl } = useAppSelector((state) => state.ollama);
  const { ollamaTags } = useOllamaTags(ollamaUrl);
  const modelLabel = useAppSelector(selectSelectedModelLabel);
  const readiness = useAppSelector(selectModelReadiness);
  const messagesCount = useAppSelector((state) => state.chat.messages.length);
  const hasPageState = useAppSelector(
    (state) => Boolean(state.page.ref) || state.page.status !== 'idle'
  );
  const { isViewHistoryMode } = useAppSelector((state) => state.history);
  const layout = useChatLayout();
  const wide = useMinWidth(960);
  const dockHistory = layout === 'desktop' && wide;
  const openedDock = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const reading = layout === 'desktop' ? 'mx-auto w-full max-w-[760px]' : '';

  useEffect(() => {
    if (!ollamaTags.length || ollamaModelParams?.model) return;
    dispatch(setOllamaModelParams({ ...ollamaModelParams, model: ollamaTags[0].name }));
  }, [dispatch, ollamaTags, ollamaModelParams]);

  useEffect(() => {
    if (!dockHistory || openedDock.current) return;
    openedDock.current = true;
    dispatch(setIsShowHistoryPanel(true));
  }, [dispatch, dockHistory]);

  const handleContextMenus = async (bgMessage: { type: string; text?: string }) => {
    if (bgMessage.type !== SELECTION_COMMANDS.TRANSLATE_SELECTED) return;

    const translatedModelConfig = {
      ...ollamaModelParams,
      options: { ...ollamaModelParams.options, temperature: PROMPTS.TRANSLATE.TEMPERATURE },
    };

    const translateMessages: Message[] = [
      {
        role: 'system',
        content: t('prompt.aiTranslateSelected.systemPrompt'),
        model: modelLabel,
        createdAt: Date.now(),
      },
      {
        role: 'user',
        content: bgMessage.text || '',
        createdAt: Date.now(),
      },
    ];
    await replaceConversationForTranslate({
      dispatch,
      messages: translateMessages,
      saveCurrent: !isViewHistoryMode,
      send: sendMessage,
      override: translatedModelConfig,
      onReplaced: () => {
        dispatch(setIsViewHistoryMode(false));
        dispatch(setIsShowHistoryPanel(false));
      },
    });
  };

  useEffect(() => {
    return getChatHost().subscribeHostCommand?.(handleContextMenus);
  }, [ollamaModelParams, modelLabel]);

  useEffect(() => {
    return getChatHost().subscribePageRequest?.((request) => {
      void loadPageRef(dispatch, request.tabId);
    });
  }, [dispatch]);

  const showEmptySetup =
    messagesCount === 0 &&
    !hasPageState &&
    hasModelSetupIssue(readiness) &&
    hasNoSelectableModels(readiness);

  // 输入区会随多行、附件、审批卡变高。消息区底部留白、底部模糊带和滚动按钮都跟着它走。
  useLayoutEffect(() => {
    const footer = footerRef.current;
    const section = sectionRef.current;
    if (!footer || !section) return;
    const apply = () => section.style.setProperty('--composer-h', `${footer.offsetHeight}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(footer);
    return () => observer.disconnect();
  }, [showEmptySetup]);

  return (
    <main className="relative flex h-full min-h-0">
      {dockHistory ? <HistoryPanel docked /> : null}
      <section ref={sectionRef} className="relative flex min-w-0 flex-1 flex-col">
        <HeaderSection collapsed={!showEmptySetup && headerCollapsed} />
        <div className="min-h-0 flex-1">
          <div className={reading ? `${reading} h-full` : 'h-full'}>
            {showEmptySetup ? (
              <ModelStatusCard readiness={readiness} variant="empty" />
            ) : (
              <ChatContent onHeaderCollapseChange={setHeaderCollapsed} />
            )}
          </div>
        </div>
        {showEmptySetup ? null : (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
            <div ref={footerRef} className={`pointer-events-auto px-3 pb-3 ${reading}`}>
              <ChatSender />
            </div>
          </div>
        )}
        {showEmptySetup ? null : (
          <ScrollEdge edge="bottom" className="h-[calc(var(--composer-h,120px)+24px)]" />
        )}
      </section>
      {dockHistory ? null : <HistoryPanel />}
    </main>
  );
};

export default ChatPage;
