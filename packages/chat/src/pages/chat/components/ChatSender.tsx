import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Button,
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
  GLASS_RADIUS,
  GlassSurface,
  Menu,
  MenuItem,
  MenuLabel,
  notify,
  usePresence,
  usePresentValue,
} from '@ddrl/ui';
import { ArrowUp, FileText, Hand, ImagePlus, Plus, Square, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ImagePreview, PreviewImageButton } from '../../../components/ImagePreview';
import { agentIsStreaming, getAgentActivity, subscribeAgentActivity } from '../../../agent/runtime';
import { decideToolApproval, getPendingToolApproval } from '../../../mcp/approval';
import { saveToolApprovalMode } from '../../../store/mcpSlice';
import { useAppSelector, useAppDispatch } from '../../../hooks/useStore';
import { composerCanSend, composerEnterAction, composerStopVisible } from '../composer';
import store from '../../../store';
import { setIsViewHistoryMode } from '../../../store/historySlice';
import { addMessage } from '../../../store/chatSlice';
import {
  disablePageImages,
  discardPage,
  enablePageImages,
  loadPageRef,
  pageImageRemoved,
} from '../../../store/pageSlice';
import { getChatHost } from '../../../host';
import { selectContextLimit } from '../../../page/contextLimit';
import { useChat } from '../../../hooks/useChat';
import { ChatImageError, MAX_CHAT_IMAGES, fileToChatImage } from '../../../utils/chatImage';
import { modelCapabilityMark, modelHasVision } from '../../../utils/modelCapability';
import {
  selectBackendReady,
  selectCombinedModels,
  selectSelectedModelKey,
} from '../../../models/selection';
import {
  hasModelSetupIssue,
  hasNoSelectableModels,
  selectModelReadiness,
} from '../../../models/readiness';
import {
  articleCommands,
  findQuickCommand,
  toSuggestionOptions,
} from '../../../utils/quickCommand';

import ThumbRemoveButton from '../../../components/ThumbRemoveButton';
import ModelPicker from './ModelPicker';
import ModelStatusCard from './ModelStatusCard';
import PageRefCard, { PageStatusCard, type PageChip } from './PageRefCard';

import type { ChatImage, Message } from '../../../store/chatSlice';
import type { ToolApprovalMode } from '../../../mcp/approval';

type PendingImage = ChatImage & { id: string };

function ImageAddBar({ ratio, label }: { ratio: number; label: string }) {
  const value = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  const shown = Math.max(value, 8);
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label={label}
        className="h-1 overflow-hidden rounded-full bg-fill"
      >
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-150"
          style={{ width: `${shown}%` }}
        />
      </div>
    </div>
  );
}

/** 工具调用前是否询问。只在工具开着时出现，切到始终允许会顺手放行正在等待的那一次。 */
const ApprovalModeMenu: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const mode = useAppSelector((state) => state.mcp.approvalMode);
  const choose = (next: ToolApprovalMode) => {
    dispatch(saveToolApprovalMode(next));
    if (next === 'allow' && getPendingToolApproval()) decideToolApproval('once');
  };
  const options: { value: ToolApprovalMode; icon: React.ReactNode; label: string; hint: string }[] =
    [
      {
        value: 'ask',
        icon: <Hand className="size-4" />,
        label: t('chat.approval.ask'),
        hint: t('chat.approval.askHint'),
      },
      {
        value: 'allow',
        icon: <Zap className="size-4" />,
        label: t('chat.approval.allow'),
        hint: t('chat.approval.allowHint'),
      },
    ];
  const current = options.find((option) => option.value === mode) ?? options[0];
  return (
    <Menu
      side="top"
      trigger={
        <Button
          variant="glass"
          size="icon-sm"
          aria-label={`${t('chat.approval.title')}: ${current.label}`}
          className="text-muted-foreground"
        >
          {current.icon}
        </Button>
      }
    >
      <MenuLabel>{t('chat.approval.title')}</MenuLabel>
      {options.map((option) => (
        <MenuItem
          key={option.value}
          checked={option.value === mode}
          onClick={() => choose(option.value)}
        >
          {option.icon}
          <span className="min-w-0">
            <span className="block">{option.label}</span>
            <span className="block text-xs text-muted-foreground">{option.hint}</span>
          </span>
        </MenuItem>
      ))}
    </Menu>
  );
};

const ChatSender: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const modelsStatus = useAppSelector((state) => state.ollama.modelsStatus);
  const backendReady = useAppSelector(selectBackendReady);
  const readiness = useAppSelector(selectModelReadiness);
  const allModels = useAppSelector(selectCombinedModels);
  const selectedKey = useAppSelector(selectSelectedModelKey);
  const { responseStatus } = useAppSelector((state) => state.chat);
  const quickCategories = useAppSelector((state) => state.quickCommand.categories);
  const toolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const quickOptions = useMemo(() => toSuggestionOptions(quickCategories), [quickCategories]);

  const page = useAppSelector((state) => state.page);
  const contextLimit = useAppSelector(selectContextLimit);
  const canCapturePage = Boolean(getChatHost().capturePage);

  const [userContent, setUserContent] = useState('');
  const caretRef = useRef<number | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [adding, setAdding] = useState<number | null>(null);
  const addingRef = useRef(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [highlight, setHighlight] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const visionEnabledRef = useRef(false);

  const { sendMessage, abortControl } = useChat();
  useSyncExternalStore(subscribeAgentActivity, getAgentActivity, getAgentActivity);
  const capabilityMark = modelCapabilityMark(
    allModels,
    selectedKey,
    modelsStatus === 'idle' ? 'loading' : modelsStatus
  );
  const visionEnabled = backendReady && modelHasVision(allModels, selectedKey);
  const showAttach =
    backendReady && (visionEnabled || capabilityMark === 'pending' || capabilityMark === 'unknown');
  visionEnabledRef.current = visionEnabled;

  useEffect(() => {
    if (!visionEnabled) setPendingImages([]);
  }, [visionEnabled]);

  const pageCard = usePresentValue(page.ref);
  const pageImagesActive = page.imageStatus !== 'off';
  useEffect(() => {
    if (!visionEnabled && pageImagesActive) disablePageImages(dispatch);
  }, [dispatch, pageImagesActive, visionEnabled]);

  const togglePageImages = useCallback(async () => {
    const { ref, imageStatus } = store.getState().page;
    if (!ref || imageStatus === 'loading') return;
    if (imageStatus === 'on') {
      disablePageImages(dispatch);
      return;
    }
    const count = await enablePageImages(dispatch, ref);
    if (count === 0) notify.warning(t('chat.page.imagesNone'));
  }, [dispatch, t]);

  useLayoutEffect(() => {
    const pos = caretRef.current;
    const el = composerInputRef.current;
    if (pos == null || !el) return;
    caretRef.current = null;
    el.setSelectionRange(pos, pos);
  }, [userContent]);

  useLayoutEffect(() => {
    const el = composerInputRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [userContent]);

  const addImageFiles = useCallback(
    async (fileList: File[]) => {
      if (!visionEnabledRef.current || !fileList.length || addingRef.current) return;
      const room = MAX_CHAT_IMAGES - pendingImages.length;
      if (room <= 0) {
        notify.warning(t('chat.imageLimit', { count: MAX_CHAT_IMAGES }));
        return;
      }
      const files = fileList.slice(0, room);
      if (fileList.length > room) notify.warning(t('chat.imageLimit', { count: MAX_CHAT_IMAGES }));
      addingRef.current = true;
      setAdding(0);
      try {
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index];
          if (!file || !visionEnabledRef.current) return;
          try {
            const image = await fileToChatImage(file, (ratio) => {
              setAdding((index + ratio) / files.length);
            });
            if (!visionEnabledRef.current) return;
            setPendingImages((current) =>
              [...current, { ...image, id: crypto.randomUUID() }].slice(0, MAX_CHAT_IMAGES)
            );
          } catch (error) {
            const reason = error instanceof ChatImageError ? error.reason : 'readFailed';
            const key =
              reason === 'tooLarge'
                ? 'chat.imageTooLarge'
                : reason === 'unsupported'
                  ? 'chat.imageUnsupported'
                  : 'chat.imageReadFailed';
            notify.error(t(key));
          }
        }
      } finally {
        addingRef.current = false;
        setAdding(null);
      }
    },
    [pendingImages.length, t]
  );

  const streaming = agentIsStreaming();
  const stopVisible = composerStopVisible(responseStatus);
  const turnBusy = stopVisible || streaming;

  const handleSubmit = useCallback(
    (content: string = userContent) => {
      const status = store.getState().chat.responseStatus;
      if (!composerCanSend(status, agentIsStreaming(), content.length > 0, backendReady)) return;
      if (store.getState().page.imageStatus === 'loading') return;
      const images: ChatImage[] | undefined =
        visionEnabled && pendingImages.length
          ? pendingImages.map(({ dataUrl }) => ({ dataUrl }))
          : undefined;
      const pageRef = store.getState().page.ref;
      dispatch(setIsViewHistoryMode(false));
      if (content === userContent) setUserContent('');
      setPendingImages([]);
      discardPage(dispatch);
      const userMessage: Message = { role: 'user', content, createdAt: Date.now() };
      if (images?.length) userMessage.images = images;
      if (pageRef) userMessage.page = pageRef;
      dispatch(addMessage(userMessage));
      sendMessage();
    },
    [dispatch, backendReady, pendingImages, sendMessage, userContent, visionEnabled]
  );

  const pageChips: PageChip[] = articleCommands(quickCategories).map((command) => ({
    key: command.id,
    label: command.title,
    text: command.content,
  }));

  const pageErrorText =
    page.status === 'error'
      ? t(page.error === 'unsupported' ? 'chat.page.unsupported' : 'chat.page.failed')
      : '';

  const imageLimitReached = pendingImages.length >= MAX_CHAT_IMAGES;
  const attachTitle = !visionEnabled
    ? t(capabilityMark === 'unknown' ? 'chat.visionUnknown' : 'chat.visionChecking')
    : imageLimitReached
      ? t('chat.imageLimit', { count: MAX_CHAT_IMAGES })
      : t('chat.attachImage');

  const slashOpen =
    userContent.startsWith('/') && !userContent.includes('\n') && quickOptions.length > 0;
  const slashQuery = slashOpen ? userContent.slice(1).trim().toLowerCase() : '';
  const slashItems = useMemo(() => {
    if (!slashOpen) return [];
    return quickCategories.flatMap((category) =>
      category.commands
        .filter(
          (command) =>
            !slashQuery ||
            command.title.toLowerCase().includes(slashQuery) ||
            category.name.toLowerCase().includes(slashQuery)
        )
        .map((command) => ({ ...command, category: category.name }))
    );
  }, [quickCategories, slashOpen, slashQuery]);

  useEffect(() => {
    setHighlight(0);
  }, [slashQuery, slashOpen]);

  const pageImagesLoading = page.imageStatus === 'loading';
  const canSend =
    composerCanSend(responseStatus, agentIsStreaming(), userContent.length > 0, backendReady) &&
    !pageImagesLoading &&
    adding == null;
  const slashPanel = usePresence(slashOpen && slashItems.length > 0);
  const lastSlashItems = useRef(slashItems);
  if (slashItems.length) lastSlashItems.current = slashItems;
  const shownSlashItems = slashItems.length ? slashItems : lastSlashItems.current;

  return (
    <div className="space-y-2">
      {page.status === 'loading' ? (
        <PageStatusCard state="loading" text={t('chat.page.loading')} />
      ) : null}
      {pageErrorText ? (
        <PageStatusCard state="error" text={pageErrorText} onClose={() => discardPage(dispatch)} />
      ) : null}
      {pageCard.mounted && pageCard.value ? (
        <PageRefCard
          page={pageCard.value}
          closing={pageCard.closing}
          chips={pageChips}
          contextLimit={contextLimit}
          disabled={
            !composerCanSend(responseStatus, streaming, true, backendReady) || pageImagesLoading
          }
          imageStatus={page.imageStatus}
          imagesBlockedHint={visionEnabled ? undefined : t('chat.page.imagesNoVision')}
          onRemove={() => discardPage(dispatch)}
          onChip={(text) => handleSubmit(text)}
          onToggleImages={() => void togglePageImages()}
          onRemoveImage={(url) => dispatch(pageImageRemoved(url))}
        />
      ) : null}
      {adding != null ? <ImageAddBar ratio={adding} label={t('chat.imageAdding')} /> : null}
      {visionEnabled && pendingImages.length > 0 ? (
        <div className="flex gap-2">
          {pendingImages.map((image, index) => (
            <div key={image.id} className="relative size-14 overflow-hidden rounded-control">
              <PreviewImageButton
                alt={t('chat.page.imageIndex', { index: index + 1 })}
                className="block size-full"
                onClick={() => setPreviewIndex(index)}
              >
                <img src={image.dataUrl} alt="" className="size-full object-cover" />
              </PreviewImageButton>
              <ThumbRemoveButton
                onClick={() =>
                  setPendingImages((current) => current.filter((item) => item.id !== image.id))
                }
              />
            </div>
          ))}
        </div>
      ) : null}
      <ImagePreview
        open={previewIndex != null}
        images={pendingImages.map((image, index) => ({
          src: image.dataUrl,
          alt: t('chat.page.imageIndex', { index: index + 1 }),
        }))}
        index={previewIndex ?? 0}
        onIndexChange={setPreviewIndex}
        onOpenChange={(open) => {
          if (!open) setPreviewIndex(null);
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) void addImageFiles(files);
        }}
      />
      {hasModelSetupIssue(readiness) ? (
        <ModelStatusCard readiness={readiness} variant="inline" />
      ) : null}
      {hasNoSelectableModels(readiness) ? null : (
        <div className="relative">
          {slashPanel.mounted ? (
            <div
              className="glass-pop-in absolute right-0 bottom-full left-0 z-30 mb-2 [--pop-origin:bottom_left]"
              data-closing={slashPanel.closing ? '' : undefined}
            >
              <GlassSurface
                radius={GLASS_RADIUS.popover}
                refraction="always"
                variant="regular"
                pad={8}
                className="max-h-64 overflow-y-auto overscroll-contain p-2 text-sm [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                <Command shouldFilter={false} label={t('quickCommandSetting.title')}>
                  <CommandList>
                    {quickCategories.map((category) => {
                      const commands = shownSlashItems.filter(
                        (item) => item.category === category.name
                      );
                      if (!commands.length) return null;
                      return (
                        <CommandGroup key={category.id} heading={category.name}>
                          {commands.map((command) => {
                            const index = shownSlashItems.findIndex(
                              (item) => item.id === command.id
                            );
                            return (
                              <CommandItem
                                key={command.id}
                                value={command.id}
                                data-selected={index === highlight}
                                className={`cursor-default rounded-(--inner-radius) px-3 py-2 transition-colors duration-150 ${
                                  index === highlight ? 'bg-fill-hover' : ''
                                }`}
                                onMouseMove={() => {
                                  if (index !== highlight) setHighlight(index);
                                }}
                                onSelect={() => {
                                  const found = findQuickCommand(quickCategories, command.id);
                                  if (found) setUserContent(found.content);
                                }}
                              >
                                {command.title}
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      );
                    })}
                  </CommandList>
                </Command>
              </GlassSurface>
            </div>
          ) : null}
          <GlassSurface
            radius={GLASS_RADIUS.float}
            refraction="interactive"
            variant="regular"
            pad={8}
            className="p-2"
          >
            <textarea
              ref={composerInputRef}
              value={userContent}
              rows={1}
              className="max-h-40 w-full resize-none bg-transparent px-2 py-1.5 text-body outline-none"
              onChange={(event) => setUserContent(event.target.value)}
              onPaste={(event) => {
                if (!visionEnabled || turnBusy) return;
                const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
                  file.type.startsWith('image/')
                );
                if (!files.length) return;
                const text = event.clipboardData?.getData('text') ?? '';
                if (!text) event.preventDefault();
                void addImageFiles(files);
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (slashOpen && slashItems.length) {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setHighlight((index) => (index + 1) % slashItems.length);
                    return;
                  }
                  if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setHighlight((index) => (index - 1 + slashItems.length) % slashItems.length);
                    return;
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setUserContent('');
                    return;
                  }
                }
                const action = composerEnterAction({
                  key: event.key,
                  shiftKey: event.shiftKey,
                  metaKey: event.metaKey,
                  ctrlKey: event.ctrlKey,
                  composing: false,
                });
                if (action === 'ignore' || action === 'break-line') return;
                if (action === 'insert-line') {
                  const el = event.currentTarget;
                  const start = el.selectionStart ?? el.value.length;
                  const end = el.selectionEnd ?? el.value.length;
                  caretRef.current = start + 1;
                  event.preventDefault();
                  setUserContent(`${el.value.slice(0, start)}\n${el.value.slice(end)}`);
                  return;
                }
                if (slashOpen && slashItems.length) {
                  event.preventDefault();
                  const picked = slashItems[highlight];
                  const found = picked ? findQuickCommand(quickCategories, picked.id) : undefined;
                  if (found) setUserContent(found.content);
                  return;
                }
                event.preventDefault();
                handleSubmit();
              }}
            />
            <div className="mt-1 flex items-center gap-1">
              {showAttach || canCapturePage ? (
                <Menu
                  side="top"
                  trigger={
                    <Button variant="glass" size="icon" aria-label={t('chat.attachMenu')}>
                      <Plus className="size-5" />
                    </Button>
                  }
                >
                  {showAttach ? (
                    <MenuItem
                      disabled={!visionEnabled || imageLimitReached || turnBusy || adding != null}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImagePlus className="size-4" />
                      {attachTitle}
                    </MenuItem>
                  ) : null}
                  {canCapturePage ? (
                    <MenuItem
                      disabled={page.status === 'loading'}
                      onClick={() => void loadPageRef(dispatch)}
                    >
                      <FileText className="size-4" />
                      {t('chat.page.attach')}
                    </MenuItem>
                  ) : null}
                </Menu>
              ) : null}
              <ModelPicker />
              {toolsEnabled ? <ApprovalModeMenu /> : null}
              <div className="ml-auto">
                {stopVisible ? (
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={t('chat.stop')}
                    onClick={() => abortControl()}
                  >
                    <Square className="size-4 fill-current" />
                  </Button>
                ) : (
                  <Button
                    variant="prominent"
                    size="icon"
                    aria-label={t('chat.send')}
                    disabled={!canSend}
                    onClick={() => handleSubmit()}
                  >
                    <ArrowUp className="size-5" />
                  </Button>
                )}
              </div>
            </div>
          </GlassSurface>
        </div>
      )}
    </div>
  );
};

export default ChatSender;
