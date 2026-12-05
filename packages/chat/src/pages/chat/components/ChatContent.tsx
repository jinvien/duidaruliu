import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Button, GlassGroup, usePresence, useScrollCollapse } from '@ddrl/ui';
import { ArrowDown, ArrowUp, Copy, MessageCircle, RefreshCw } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';

import { ImagePreview, PreviewImageButton, usePreviewSlot } from '../../../components/ImagePreview';
import SentImageFrame from '../../../components/SentImageFrame';
import SentPageRef from './SentPageRef';
import UsageInfo from './UsageInfo';
import WorkGroup from './WorkGroup';

import { useAppSelector, useAppDispatch } from '../../../hooks/useStore';
import { useChat } from '../../../hooks/useChat';
import { setIsViewHistoryMode } from '../../../store/historySlice';
import { setMessages } from '../../../store/chatSlice';
import { selectSelectedModelLabel } from '../../../models/selection';
import { dropLastAssistantTurn } from '../../../utils/chatTurn';
import { getPendingToolApproval, subscribeToolApproval } from '../../../mcp/approval';
import { groupChatBlocks, readableToolName, withPendingTool } from '../../../utils/chatView';
import { prepareAssistantMarkdown } from '../../../utils/assistantMarkdown';
import { copyWithNotice } from '../../../utils/copyToClipboard';
import { listMarkdownImages, sameImageSrc } from '../../../utils/markdownImages';

import type { ImagePreviewItem } from '@ddrl/ui';
import type { ChatImage, Message } from '../../../store/chatSlice';
import type { PageRef } from '../../../page/types';

const Highlighter = SyntaxHighlighter as unknown as React.ComponentType<{
  language?: string;
  style?: { [key: string]: React.CSSProperties };
  customStyle?: React.CSSProperties;
  codeTagProps?: { style?: React.CSSProperties };
  PreTag?: 'div';
  children: string;
}>;

const codeBlockStyle: React.CSSProperties = {
  margin: 0,
  padding: '12px 40px 12px 16px',
  borderRadius: 0,
  overflow: 'auto',
};

const TAIL_PIN_THRESHOLD = 16;
const OVERLAY_SCROLLBAR_WIDTH = 16;

function scrollEdges(element: HTMLElement) {
  const { scrollTop, scrollHeight, clientHeight } = element;
  const span = Math.max(0, scrollHeight - clientHeight);
  const reversed = getComputedStyle(element).flexDirection === 'column-reverse';
  if (reversed) {
    const fromBottom = Math.abs(scrollTop);
    return { fromTop: span - fromBottom, fromBottom };
  }
  return { fromTop: scrollTop, fromBottom: span - scrollTop };
}

function isPinnedToBottom(element: HTMLElement) {
  return scrollEdges(element).fromBottom <= TAIL_PIN_THRESHOLD;
}

function isPinnedToTop(element: HTMLElement) {
  return scrollEdges(element).fromTop <= TAIL_PIN_THRESHOLD;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return target.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function wheelLeavesTail(event: WheelEvent) {
  return event.deltaY < 0 && Math.abs(event.deltaY) >= Math.abs(event.deltaX);
}

function keyLeavesTail(event: KeyboardEvent) {
  return (
    event.key === 'ArrowUp' ||
    event.key === 'PageUp' ||
    event.key === 'Home' ||
    (event.key === ' ' && event.shiftKey)
  );
}

function isScrollbarPointer(event: PointerEvent, element: HTMLElement) {
  if (event.button !== 0 || event.pointerType === 'touch') return false;
  const rect = element.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (x < 0 || y < 0 || x > rect.width || y > rect.height) return false;
  const gutter = element.offsetWidth - element.clientWidth;
  if (gutter > 1) return x >= element.clientLeft + element.clientWidth;
  if (event.target !== element) return false;
  return x >= rect.width - OVERLAY_SCROLLBAR_WIDTH;
}

function lastUserCreatedAt(messages: Message[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return messages[index].createdAt;
  }
  return null;
}

const PREVIEWABLE_SRC = /^(https?:|data:image\/)/i;

function previewableImages(content: string): ImagePreviewItem[] {
  return listMarkdownImages(content).flatMap((image) =>
    PREVIEWABLE_SRC.test(image.src) ? [{ src: image.src, alt: image.alt }] : []
  );
}

function MarkdownPicture({ src, alt, onClick }: { src: string; alt: string; onClick: () => void }) {
  return (
    <PreviewImageButton
      alt={alt}
      className="my-2 inline-block max-w-full align-top"
      onClick={onClick}
    >
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        className="h-auto max-w-full rounded-media"
      />
    </PreviewImageButton>
  );
}

const AssistantImageFrame = createContext<{
  generation: number;
  seen: { current: number };
  images: ImagePreviewItem[];
  openGroup: (images: ImagePreviewItem[], index: number) => void;
  openOne: (image: ImagePreviewItem) => void;
} | null>(null);

function AssistantImage({ src, alt }: { src?: string; alt?: string }) {
  const frame = useContext(AssistantImageFrame);
  const source = typeof src === 'string' ? src : '';
  const altText = alt ?? '';
  const index = usePreviewSlot(frame?.generation ?? 0, () => {
    if (!frame || !source) return null;
    const item = frame.images[frame.seen.current];
    if (!item || !sameImageSrc(item.src, source)) return null;
    const at = frame.seen.current;
    frame.seen.current += 1;
    return at;
  });
  if (!source) return null;
  const item = frame && index >= 0 ? frame.images[index] : undefined;
  if (!frame || !item) {
    return (
      <MarkdownPicture
        src={source}
        alt={altText}
        onClick={() => frame?.openOne({ src: source, alt: altText })}
      />
    );
  }
  return (
    <MarkdownPicture
      src={item.src}
      alt={item.alt}
      onClick={() => frame.openGroup(frame.images, index)}
    />
  );
}

const MarkdownBody = React.memo(function MarkdownBody({
  content,
  isDarkMode,
}: {
  content: string;
  isDarkMode: boolean;
}) {
  const { t } = useTranslation();
  const processedContent = prepareAssistantMarkdown(content);
  const images = React.useMemo(() => previewableImages(processedContent), [processedContent]);
  const generation = React.useRef(0);
  const seen = React.useRef(0);
  generation.current += 1;
  seen.current = 0;
  const [preview, setPreview] = useState<{ images: ImagePreviewItem[]; index: number } | null>(
    null
  );

  try {
    return (
      <>
        <AssistantImageFrame.Provider
          value={{
            generation: generation.current,
            seen,
            images,
            openGroup: (group, index) => setPreview({ images: group, index }),
            openOne: (image) => setPreview({ images: [image], index: 0 }),
          }}
        >
          <ReactMarkdown
            className="markdown"
            children={processedContent}
            remarkPlugins={[remarkGfm]}
            components={{
              img: AssistantImage,
              table({ children }) {
                return (
                  <div className="markdown-table">
                    <table>{children}</table>
                  </div>
                );
              },
              code({ className, children, node, style, ...rest }) {
                const match = /language-(\w+)/.exec(className || '');
                const childrenString = String(children).replace(/\n$/, '');
                void node;
                void style;
                if (!match) {
                  return (
                    <code {...rest} className={className}>
                      {children}
                    </code>
                  );
                }
                return (
                  <div className="markdown-code">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="markdown-code-copy absolute top-1.5 right-1.5 z-10"
                      aria-label={t('chat.copyCode')}
                      onClick={() => void copyWithNotice(childrenString)}
                    >
                      <Copy className="size-4" />
                    </Button>
                    <Highlighter
                      PreTag="div"
                      language={match[1]}
                      style={isDarkMode ? oneDark : oneLight}
                      customStyle={codeBlockStyle}
                      codeTagProps={{ style: { background: 'transparent', padding: 0 } }}
                      children={childrenString}
                    />
                  </div>
                );
              },
            }}
          />
        </AssistantImageFrame.Provider>
        <ImagePreview
          open={preview != null}
          images={preview?.images ?? []}
          index={preview?.index ?? 0}
          onIndexChange={(index) =>
            setPreview((current) => (current ? { ...current, index } : current))
          }
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
        />
      </>
    );
  } catch {
    return t('chat.renderError');
  }
});

const ChatContent: React.FC<{ onHeaderCollapseChange: (collapsed: boolean) => void }> = ({
  onHeaderCollapseChange,
}) => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const followTailRef = useRef(true);
  const userScrollAtRef = useRef(0);
  const userHoldingRef = useRef(false);
  const ignoreScrollRef = useRef(0);
  const prevHeadRef = useRef<number | null>(null);
  const prevUserAtRef = useRef<number | null>(null);
  const [atTop, setAtTop] = useState(true);
  const [atBottom, setAtBottom] = useState(true);
  const { sendMessage } = useChat();

  const messages = useAppSelector((state) => state.chat.messages);
  const pendingTool = useAppSelector((state) => state.chat.pendingTool);
  const toolApproval = useSyncExternalStore(
    subscribeToolApproval,
    getPendingToolApproval,
    getPendingToolApproval
  );
  const selectedModel = useAppSelector(selectSelectedModelLabel);
  const { responseStatus } = useAppSelector((state) => state.chat);
  const { isDarkMode } = useAppSelector((state) => state.app);
  const viewingConversationAt = useAppSelector((state) => state.history.viewingConversationAt);
  const prevStatusRef = useRef(responseStatus);
  const collapseResetKey = `${viewingConversationAt ?? 'live'}:${messages[0]?.createdAt ?? 'empty'}`;
  const headerCollapsed = useScrollCollapse(scrollerRef, collapseResetKey);

  useLayoutEffect(() => {
    onHeaderCollapseChange(headerCollapsed);
  }, [headerCollapsed, onHeaderCollapseChange]);

  const runScroll = (apply: (box: HTMLDivElement) => void) => {
    const box = scrollerRef.current;
    if (!box) return;
    ignoreScrollRef.current += 1;
    apply(box);
    setAtTop(isPinnedToTop(box));
    setAtBottom(isPinnedToBottom(box));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ignoreScrollRef.current = Math.max(0, ignoreScrollRef.current - 1);
      });
    });
  };

  const scrollToTail = () => {
    runScroll((box) => {
      box.scrollTop = box.scrollHeight;
    });
  };

  const scrollToHead = () => {
    runScroll((box) => {
      const reversed = getComputedStyle(box).flexDirection === 'column-reverse';
      const span = Math.max(0, box.scrollHeight - box.clientHeight);
      box.scrollTop = reversed ? -span : 0;
    });
  };

  useLayoutEffect(() => {
    const head = messages[0]?.createdAt ?? null;
    const userAt = lastUserCreatedAt(messages);
    const conversationChanged = head !== prevHeadRef.current;
    const userSent = userAt !== null && userAt !== prevUserAtRef.current;
    const turnStarted = prevStatusRef.current === 'end' && responseStatus !== 'end';
    if (conversationChanged || userSent || turnStarted) followTailRef.current = true;
    prevHeadRef.current = head;
    prevUserAtRef.current = userAt;
    prevStatusRef.current = responseStatus;

    if (messages.length === 0) {
      setAtTop(true);
      setAtBottom(true);
      return;
    }
    const scheduledAt = performance.now();
    const jumpIfNeeded = () => {
      if (userHoldingRef.current || !followTailRef.current) return;
      const box = scrollerRef.current;
      if (!box || isPinnedToBottom(box)) return;
      scrollToTail();
    };
    jumpIfNeeded();
    const box = scrollerRef.current;
    if (box) {
      setAtTop(isPinnedToTop(box));
      setAtBottom(isPinnedToBottom(box));
    }
    const frame = requestAnimationFrame(() => {
      if (userScrollAtRef.current > scheduledAt) return;
      jumpIfNeeded();
      const nextBox = scrollerRef.current;
      if (!nextBox) return;
      setAtTop(isPinnedToTop(nextBox));
      setAtBottom(isPinnedToBottom(nextBox));
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, pendingTool, responseStatus, toolApproval]);

  useEffect(() => {
    const next = scrollerRef.current;
    if (!next) return;
    let stopped = false;
    const noteUserScroll = () => {
      userScrollAtRef.current = performance.now();
    };
    const resumeIfPinned = (mark: number) => {
      requestAnimationFrame(() => {
        if (stopped || userHoldingRef.current || userScrollAtRef.current > mark) return;
        if (isPinnedToBottom(next)) followTailRef.current = true;
      });
    };
    const onWheel = (event: WheelEvent) => {
      if (!wheelLeavesTail(event)) return;
      const mark = performance.now();
      userScrollAtRef.current = mark;
      followTailRef.current = false;
      resumeIfPinned(mark);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || !keyLeavesTail(event)) return;
      const mark = performance.now();
      userScrollAtRef.current = mark;
      followTailRef.current = false;
      resumeIfPinned(mark);
    };
    const onTouchStart = () => {
      userHoldingRef.current = true;
      noteUserScroll();
      followTailRef.current = false;
    };
    const onTouchEnd = () => {
      const mark = performance.now();
      userScrollAtRef.current = mark;
      userHoldingRef.current = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (stopped || userHoldingRef.current || userScrollAtRef.current > mark) return;
          followTailRef.current = isPinnedToBottom(next);
        });
      });
    };
    const onScroll = () => {
      setAtTop(isPinnedToTop(next));
      setAtBottom(isPinnedToBottom(next));
      if (ignoreScrollRef.current > 0) return;
      noteUserScroll();
      if (userHoldingRef.current) {
        followTailRef.current = false;
        return;
      }
      followTailRef.current = isPinnedToBottom(next);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!isScrollbarPointer(event, next)) return;
      userHoldingRef.current = true;
      noteUserScroll();
      followTailRef.current = false;
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !userHoldingRef.current) return;
      userHoldingRef.current = false;
      followTailRef.current = isPinnedToBottom(next);
    };
    next.addEventListener('wheel', onWheel, { passive: true });
    next.addEventListener('keydown', onKeyDown);
    next.addEventListener('touchstart', onTouchStart, { passive: true });
    next.addEventListener('touchend', onTouchEnd, { passive: true });
    next.addEventListener('touchcancel', onTouchEnd, { passive: true });
    next.addEventListener('scroll', onScroll, { passive: true });
    next.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      stopped = true;
      next.removeEventListener('wheel', onWheel);
      next.removeEventListener('keydown', onKeyDown);
      next.removeEventListener('touchstart', onTouchStart);
      next.removeEventListener('touchend', onTouchEnd);
      next.removeEventListener('touchcancel', onTouchEnd);
      next.removeEventListener('scroll', onScroll);
      next.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [messages.length === 0]);

  // 输入区变高会挤掉底部留白，贴底时要跟着重新落到最后一条。
  useEffect(() => {
    const box = scrollerRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => {
      if (followTailRef.current && !userHoldingRef.current && !isPinnedToBottom(box))
        scrollToTail();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [messages.length === 0]);

  const reGenerator = async () => {
    dispatch(setIsViewHistoryMode(false));
    await dispatch(setMessages({ messages: dropLastAssistantTurn(messages) }));
    await sendMessage();
  };

  const blocks = groupChatBlocks(messages, selectedModel);
  const jumpButtons = usePresence(!atTop && !atBottom && messages.length > 0);

  return (
    <div className="relative h-full min-h-0">
      <div
        ref={scrollerRef}
        className="h-full min-w-0 overflow-x-clip overflow-y-auto px-4 pt-(--overlay-inset) pb-[calc(var(--composer-h,160px)+28px)]"
        style={{ overflowAnchor: 'none' }}
      >
        {blocks.map((block, blockIndex) => {
          const isLast = blockIndex === blocks.length - 1;
          if (block.kind === 'message') {
            const { role, content, images, page } = block.message;
            if (role === 'system') {
              return (
                <div
                  key={block.index}
                  className="my-3 flex justify-center text-xs text-muted-foreground"
                >
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="size-3.5" /> {content}
                  </span>
                </div>
              );
            }
            if (role === 'user') {
              return <UserTurn key={block.index} text={content} images={images} page={page} />;
            }
            return null;
          }
          const waiting = isLast && responseStatus === 'waiting';
          const parts = withPendingTool(
            block.parts,
            toolApproval && isLast
              ? {
                  name: toolApproval.displayName || toolApproval.id,
                  serverName: toolApproval.serverName,
                  content: JSON.stringify(toolApproval.args ?? {}),
                  confirm: true,
                }
              : pendingTool && isLast
                ? {
                    name: readableToolName(pendingTool.displayName, pendingTool.name),
                    content: pendingTool.argumentsText,
                  }
                : null
          );
          if (parts.length === 0 && !waiting) return null;
          const turnLive = isLast && responseStatus !== 'end';
          const model = block.model || selectedModel;
          return (
            <article key={`assistant-${block.lastIndex}`} className="my-4">
              {model && model !== 'unknown' ? (
                <div className="mb-1 text-xs font-semibold text-muted-foreground">{model}</div>
              ) : null}
              {waiting && parts.length === 0 ? (
                <span className="inline-block size-2 animate-pulse rounded-full bg-muted-foreground" />
              ) : null}
              {parts.map((part, partIndex) =>
                part.type === 'work' ? (
                  <WorkGroup
                    key={partIndex}
                    steps={part.steps}
                    live={turnLive && partIndex === parts.length - 1}
                    startedAt={block.createdAt}
                  />
                ) : (
                  <MarkdownBody key={partIndex} content={part.text} isDarkMode={isDarkMode} />
                )
              )}
              {turnLive ? null : (
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {block.copyText ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('chat.copyMessage')}
                      onClick={() => void copyWithNotice(block.copyText)}
                    >
                      <Copy className="size-4" />
                    </Button>
                  ) : null}
                  {isLast ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('chat.regenerate')}
                      onClick={() => void reGenerator()}
                    >
                      <RefreshCw className="size-4" />
                    </Button>
                  ) : null}
                  {block.usages.length ? (
                    <UsageInfo usages={block.usages} createdAt={block.createdAt} />
                  ) : null}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {jumpButtons.mounted ? (
        <div
          className="glass-pop-in absolute right-4 bottom-[calc(var(--composer-h,160px)+12px)] z-30"
          data-closing={jumpButtons.closing ? '' : undefined}
        >
          <GlassGroup>
            <Button
              variant="glass"
              size="icon"
              aria-label={t('chat.scrollToTop')}
              onClick={() => {
                followTailRef.current = false;
                scrollToHead();
              }}
            >
              <ArrowUp className="size-5" />
            </Button>
            <Button
              variant="glass"
              size="icon"
              aria-label={t('chat.scrollToBottom')}
              onClick={() => {
                followTailRef.current = true;
                scrollToTail();
              }}
            >
              <ArrowDown className="size-5" />
            </Button>
          </GlassGroup>
        </div>
      ) : null}
    </div>
  );
};

function UserImages({ images }: { images: ChatImage[] }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState<number[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const visible = images.flatMap((image, source) =>
    failed.includes(source)
      ? []
      : [{ source, src: image.dataUrl, alt: t('chat.page.imageIndex', { index: source + 1 }) }]
  );
  if (!visible.length) return null;
  return (
    <>
      <SentImageFrame
        images={visible}
        onOpen={setPreviewIndex}
        onError={(index) => {
          const source = visible[index]?.source;
          if (source == null) return;
          setFailed((current) => (current.includes(source) ? current : [...current, source]));
        }}
      />
      <ImagePreview
        open={previewIndex != null}
        images={visible}
        index={previewIndex ?? 0}
        onIndexChange={setPreviewIndex}
        onOpenChange={(open) => {
          if (!open) setPreviewIndex(null);
        }}
      />
    </>
  );
}

/** 超过大约八行就先收起。展开后不再限制高度，靠回到顶部和回到底部跳回去再收起。 */
function UserText({ text }: { text: string }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || expanded) return;
    setOverflows(node.scrollHeight > node.clientHeight + 1);
  }, [text, expanded]);

  return (
    <div className="max-w-[85%] min-w-0">
      <div className="relative min-w-0 overflow-hidden rounded-bubble">
        <div
          ref={ref}
          className={`bg-brand px-3 py-2 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-white ${
            expanded ? '' : 'max-h-44 overflow-hidden'
          }`}
        >
          {expanded && overflows ? (
            <button
              type="button"
              className="mb-1 block text-xs text-white/80 hover:text-white"
              onClick={() => setExpanded(false)}
            >
              {t('chat.collapseMessage')}
            </button>
          ) : null}
          {text}
          {expanded && overflows ? (
            <button
              type="button"
              className="mt-1 block text-xs text-white/80 hover:text-white"
              onClick={() => setExpanded(false)}
            >
              {t('chat.collapseMessage')}
            </button>
          ) : null}
        </div>
        {!expanded && overflows ? (
          <>
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-brand to-transparent" />
            <button
              type="button"
              className="absolute inset-x-0 bottom-0 pt-6 pb-2 text-xs text-white"
              onClick={() => setExpanded(true)}
            >
              {t('chat.expandMessage')}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function UserTurn({ text, images, page }: { text: string; images?: ChatImage[]; page?: PageRef }) {
  return (
    <div className="my-3 flex w-full min-w-0 flex-col items-end gap-1.5">
      {images?.length ? <UserImages images={images} /> : null}
      {page ? <SentPageRef page={page} /> : null}
      {text ? <UserText text={text} /> : null}
    </div>
  );
}

export default ChatContent;
