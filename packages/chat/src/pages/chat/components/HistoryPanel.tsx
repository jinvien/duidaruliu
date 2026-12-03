import React, { useEffect, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  GLASS_RADIUS,
  GlassSurface,
  Input,
  Menu,
  MenuItem,
  Sheet,
  notify,
} from '@ddrl/ui';
import { Ellipsis } from 'lucide-react';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

import Links from './Links';
import { loadAgentTranscript, settleAgent } from '../../../agent/runtime';
import { useAppSelector, useAppDispatch } from '../../../hooks/useStore';
import store from '../../../store';
import {
  initializeConversations,
  saveConversations,
  setIsShowHistoryPanel,
  setIsViewHistoryMode,
  setViewingConversation,
  storeCurrentMessages,
  conversationKey,
  type Conversation,
} from '../../../store/historySlice';
import { setOllamaModelParams } from '../../../store/ollamaSlice';
import { setActiveCustomModel } from '../../../store/customModelSlice';
import { selectCustomModels } from '../../../models/selection';
import { setMessages } from '../../../store/chatSlice';
import { getTimeGroup, classifyHistoryListTime } from '../../../utils/date';
import { exportJsonArrayToFile } from '../../../utils/filesHelper';
import { contentWithPromptTag } from '../../../utils/promptHelper';
import { answerModelName, lastAnswerModel } from '../../../utils/chatView';

import type { Message } from '../../../store/chatSlice';

const HistoryPanel: React.FC<{ docked?: boolean }> = ({ docked = false }) => {
  const dispatch = useAppDispatch();
  const { t, i18n } = useTranslation();
  const DATE_GROUP_MAP = {
    today: i18n.t('utils.today'),
    lastDay: i18n.t('utils.lastDay'),
    last7Day: i18n.t('utils.last7Day'),
    last30Day: i18n.t('utils.last30Day'),
    earlier: i18n.t('utils.earlier'),
  };
  const { isShowHistoryPanel, conversations, isViewHistoryMode, viewingConversationAt } =
    useAppSelector((state) => state.history);
  const { ollamaModelParams, listedModels } = useAppSelector((state) => state.ollama);
  const customModels = useAppSelector(selectCustomModels);
  const [listOpenedAt, setListOpenedAt] = useState(() => Date.now());
  const [historyPanelWasOpen, setHistoryPanelWasOpen] = useState(isShowHistoryPanel);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');

  if (isShowHistoryPanel !== historyPanelWasOpen) {
    setHistoryPanelWasOpen(isShowHistoryPanel);
    if (isShowHistoryPanel) setListOpenedAt(Date.now());
  }

  useEffect(() => {
    if (!isShowHistoryPanel) return;
    dispatch(initializeConversations());
  }, [isShowHistoryPanel, dispatch]);

  const onHistoryItemChange = async (key: number) => {
    const conversation = conversations?.[key];
    if (!conversation) return;
    const viewingHistory = isViewHistoryMode;
    const currentMessages = store.getState().chat.messages;
    await settleAgent();
    if (!viewingHistory) {
      dispatch(storeCurrentMessages(currentMessages));
      dispatch(setIsViewHistoryMode(true));
    }
    const restoredModel = answerModelName(conversation.lastModel);
    if (restoredModel) {
      const custom = listedModels.some((item) => item.name === restoredModel)
        ? undefined
        : customModels.find((item) => item.model === restoredModel);
      if (custom) void dispatch(setActiveCustomModel(custom.id));
      else {
        dispatch(setOllamaModelParams({ ...ollamaModelParams, model: restoredModel }));
        void dispatch(setActiveCustomModel(null));
      }
    }
    dispatch(setViewingConversation(conversationKey(conversation)));
    dispatch(setMessages({ messages: conversation.messages }));
    loadAgentTranscript(conversation.messages);
    if (!docked) dispatch(setIsShowHistoryPanel(false));
  };

  const previewSource = (message?: Message) => {
    if (!message) return '';
    const text = message.content.trim();
    if (text) return text;
    if (message.images?.length) return t('chat.imageMessage');
    return '';
  };

  const formatHistoryListTime = (timestamp: number) => {
    const value = classifyHistoryListTime(timestamp, listOpenedAt);
    if (!value) return '';
    switch (value.type) {
      case 'justNow':
        return t('utils.justNow');
      case 'minutes':
        return t('utils.minutesAgo', { count: value.count });
      case 'hours':
        return t('utils.hoursAgo', { count: value.count });
      case 'yesterday':
        return `${t('utils.lastDay')} ${value.time}`;
      case 'days':
        return t('utils.daysAgo', { count: value.count });
      case 'monthDay':
      case 'full':
        return value.text;
    }
  };

  const groups = new Map<string, { index: number; conversation: Conversation }[]>();
  conversations?.forEach((conversation, index) => {
    const key =
      DATE_GROUP_MAP[getTimeGroup(conversation.lastUpdatedAt) as keyof typeof DATE_GROUP_MAP] ||
      t('utils.earlier');
    const list = groups.get(key) ?? [];
    list.push({ index, conversation });
    groups.set(key, list);
  });

  const commitRename = () => {
    if (renaming == null) return;
    const next = conversations.map((item, index) =>
      index === renaming ? { ...item, title: renameValue.trim() || undefined } : item
    );
    void dispatch(saveConversations(next));
    setRenaming(null);
  };

  const panel = (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-3 pb-1">
        {conversations?.length ? null : (
          <div className="px-3 py-10 text-center text-sm text-muted-foreground">
            {t('chat.noHistory')}
          </div>
        )}
        {[...groups.entries()].map(([label, items]) => (
          <section key={label} className="mb-3">
            <div className="px-2.5 pb-1 text-xs font-semibold text-muted-foreground">{label}</div>
            <div>
              {items.map(({ index, conversation }) => {
                const [firstMessage, secondMessage] = conversation.messages;
                const question =
                  firstMessage?.role === 'system'
                    ? previewSource(secondMessage)
                    : previewSource(firstMessage);
                const title =
                  conversation.title ||
                  (firstMessage?.role === 'system'
                    ? contentWithPromptTag(firstMessage.content, question)
                    : question);
                const modelName = lastAnswerModel(conversation.messages, conversation.lastModel);
                const timeText = formatHistoryListTime(conversation.lastUpdatedAt);
                const viewing =
                  isViewHistoryMode && viewingConversationAt === conversationKey(conversation);
                return (
                  <div
                    key={index}
                    aria-current={viewing ? 'true' : undefined}
                    className={`group flex items-center gap-1 rounded-lg pr-1 pl-2.5 transition-colors duration-150 has-[[data-popup-open]]:bg-fill ${
                      viewing ? 'bg-fill-hover' : 'hover:bg-fill'
                    }`}
                  >
                    {renaming === index ? (
                      <Input
                        autoFocus
                        value={renameValue}
                        className="my-1.5 h-8"
                        onChange={(event) => setRenameValue(event.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') commitRename();
                          if (event.key === 'Escape') setRenaming(null);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className="min-w-0 flex-1 py-2 text-left outline-none"
                        onClick={() => void onHistoryItemChange(index)}
                      >
                        <div className={`truncate text-sm ${viewing ? 'font-semibold' : ''}`}>
                          {title}
                        </div>
                        <div className="mt-0.5 flex gap-2 text-xs text-muted-foreground">
                          {modelName ? <span className="truncate">{modelName}</span> : null}
                          {timeText ? <span className="shrink-0">{timeText}</span> : null}
                        </div>
                      </button>
                    )}
                    <Menu
                      align="end"
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="shrink-0 text-muted-foreground group-focus-within:opacity-100 group-hover:opacity-100 data-[popup-open]:opacity-100 [@media(hover:hover)]:opacity-0"
                          aria-label={t('chat.more')}
                        >
                          <Ellipsis className="size-4" />
                        </Button>
                      }
                    >
                      <MenuItem
                        onClick={() => {
                          setRenaming(index);
                          setRenameValue(conversation.title || question);
                        }}
                      >
                        {t('chat.renameConversation')}
                      </MenuItem>
                      <MenuItem
                        onClick={() => {
                          exportJsonArrayToFile(
                            [conversation],
                            `ddrl_chat_${dayjs(conversation.lastUpdatedAt).format('YYYY_MM_DD')}.json`
                          );
                          notify.success(t('chat.exportSuccess'));
                        }}
                      >
                        {t('chat.exportThis')}
                      </MenuItem>
                      <MenuItem
                        className="text-destructive"
                        onClick={() => setPendingDelete(index)}
                      >
                        {t('chat.deleteConversation')}
                      </MenuItem>
                    </Menu>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <Links onNavigate={docked ? undefined : () => dispatch(setIsShowHistoryPanel(false))} />
      <ConfirmDialog
        open={pendingDelete != null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t('chat.deleteConversation')}
        confirmLabel={t('formAction.delete')}
        cancelLabel={t('formAction.cancel')}
        destructive
        onConfirm={() => {
          if (pendingDelete == null) return;
          void dispatch(
            saveConversations(conversations.filter((_, index) => index !== pendingDelete))
          );
          setPendingDelete(null);
        }}
      />
    </div>
  );

  if (docked) {
    if (!isShowHistoryPanel) return null;
    return (
      <aside className="w-[280px] shrink-0 p-2">
        <GlassSurface
          radius={GLASS_RADIUS.dialog}
          refraction="rest"
          variant="thick"
          pad={8}
          className="h-full"
        >
          {panel}
        </GlassSurface>
      </aside>
    );
  }

  return (
    <Sheet
      side="left"
      bare
      dim={false}
      label={t('chat.openSideMenu')}
      closeLabel={t('formAction.close')}
      open={isShowHistoryPanel}
      onOpenChange={(open) => dispatch(setIsShowHistoryPanel(open))}
    >
      {panel}
    </Sheet>
  );
};

export default HistoryPanel;
