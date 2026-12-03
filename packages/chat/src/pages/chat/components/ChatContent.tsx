import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, GlassSurface, notify, usePresence } from '@ddrl/ui';
import {
  ArrowDown,
  ArrowUp,
  Brain,
  Copy,
  FileText,
  Globe,
  Image as ImageIcon,
  MessageCircle,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { useTranslation } from 'react-i18next';

import { hostnameOf } from './PageRefCard';
import UsageInfo from './UsageInfo';
import ActivityBlock, { ActivityOutput } from './ActivityBlock';

import { useAppSelector, useAppDispatch } from '../../../hooks/useStore';
import { useChat } from '../../../hooks/useChat';
import { setIsViewHistoryMode } from '../../../store/historySlice';
import { setMessages } from '../../../store/chatSlice';
import { selectSelectedModelLabel } from '../../../models/selection';
import { dropLastAssistantTurn } from '../../../utils/chatTurn';
import { groupChatBlocks, readableToolName, type AssistantSegment } from '../../../utils/chatView';
import { prepareAssistantMarkdown } from '../../../utils/assistantMarkdown';
import { copyToClipboard } from '../../../utils/copyToClipboard';

import type { ChatImage, Message } from '../../../store/chatSlice';
import type { WebSearchStep } from '../../../agent/custom/webSearch';
import type { PageRef } from '../../../page/types';

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function WebSearchCard({ steps }: { steps: WebSearchStep[] }) {
  const { t } = useTranslation();
  const running = steps.some((step) => step.status === 'running');
  const resultCount = steps.reduce((count, step) => count + (step.results?.length ?? 0), 0);
  return (
    <ActivityBlock
      kind="search"
      icon={<Globe />}
      title={running ? t('chat.activity.searchRunning') : t('chat.activity.searchDone')}
      status={running ? 'running' : 'done'}
      meta={
        running || !resultCount
          ? undefined
          : t('chat.activity.searchResults', { count: resultCount })
      }
    >
      <ul className="m-0 list-none space-y-2 p-0 pb-2 text-sm">
        {steps.map((step) => {
          const query = step.query?.trim();
          const visit = step.urls?.filter(Boolean) ?? [];
          const label = query
            ? t('chat.webSearchQuery', { query })
            : visit.length
              ? t('chat.webSearchVisit', { url: visit.join(' ') })
              : t('chat.webSearchRunning');
          return (
            <li key={step.id}>
              <p className="m-0 text-muted-foreground">
                {label}
                {step.goal ? ` · ${step.goal}` : ''}
              </p>
              {step.results?.length ? (
                <ul className="mt-1 space-y-1 pl-0">
                  {step.results.map((hit) => {
                    const href = safeHttpUrl(hit.url);
                    return (
                      <li key={hit.url} className="truncate">
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer" className="text-brand">
                            {hit.title || href}
                          </a>
                        ) : (
                          <span>{hit.title || hit.url}</span>
                        )}
                        {hit.siteName ? (
                          <span className="ml-1 text-xs text-muted-foreground">{hit.siteName}</span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </ActivityBlock>
  );
}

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

const ChatBubbleImage: React.FC<{ src: string }> = ({ src }) => {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <img
      src={src}
      alt=""
      className="max-h-40 max-w-full rounded-lg"
      onError={() => setVisible(false)}
    />
  );
};

const MarkdownBody = React.memo(function MarkdownBody({
  content,
  isDarkMode,
}: {
  content: string;
  isDarkMode: boolean;
}) {
  const { t } = useTranslation();
  const processedContent = prepareAssistantMarkdown(content);

  try {
    return (
      <ReactMarkdown
        className="markdown"
        children={processedContent}
        rehypePlugins={[rehypeRaw]}
        remarkPlugins={[remarkGfm]}
        components={{
          table({ children }) {
            return (
              <div className="markdown-table">
                <table>{children}</table>
              </div>
            );
          },
          // @ts-expect-error think 不是 Markdown 的内置标签。
          think: ({ children: thought }: { children?: React.ReactNode }) => (
            <ActivityBlock
              kind="thinking"
              icon={<Brain />}
              title={t('chat.activity.thinkingDone')}
              status="done"
            >
              <div className="pb-2 text-sm whitespace-pre-wrap text-muted-foreground">
                {thought}
              </div>
            </ActivityBlock>
          ),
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
                  aria-label={t('chat.codeCopy')}
                  onClick={() => {
                    copyToClipboard(childrenString);
                    notify.success(t('chat.codeCopy'));
                  }}
                >
                  <Copy className="size-3.5" />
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
    );
  } catch {
    return t('chat.renderError');
  }
});

const ChatContent: React.FC = () => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const followTailRef = useRef(true);
  const userScrollAtRef = useRef(0);
  const userHoldingRef = useRef(false);
  const ignoreScrollRef = useRef(0);
  const prevHeadRef = useRef<number | null>(null);
  const prevUserAtRef = useRef<number | null>(null);
  const [, setPinned] = useState(true);
  const [atTop, setAtTop] = useState(true);
  const [atBottom, setAtBottom] = useState(true);
  const { sendMessage } = useChat();

  const messages = useAppSelector((state) => state.chat.messages);
  const pendingTool = useAppSelector((state) => state.chat.pendingTool);
  const selectedModel = useAppSelector(selectSelectedModelLabel);
  const { responseStatus } = useAppSelector((state) => state.chat);
  const { isDarkMode } = useAppSelector((state) => state.app);
  const prevStatusRef = useRef(responseStatus);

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
  }, [messages, pendingTool, responseStatus]);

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
        setPinned(followTailRef.current);
      });
    };
    const onWheel = (event: WheelEvent) => {
      if (!wheelLeavesTail(event)) return;
      const mark = performance.now();
      userScrollAtRef.current = mark;
      followTailRef.current = false;
      setPinned(false);
      resumeIfPinned(mark);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || !keyLeavesTail(event)) return;
      const mark = performance.now();
      userScrollAtRef.current = mark;
      followTailRef.current = false;
      setPinned(false);
      resumeIfPinned(mark);
    };
    const onTouchStart = () => {
      userHoldingRef.current = true;
      noteUserScroll();
      followTailRef.current = false;
      setPinned(false);
    };
    const onTouchEnd = () => {
      const mark = performance.now();
      userScrollAtRef.current = mark;
      userHoldingRef.current = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (stopped || userHoldingRef.current || userScrollAtRef.current > mark) return;
          followTailRef.current = isPinnedToBottom(next);
          setPinned(followTailRef.current);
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
        setPinned(false);
        return;
      }
      followTailRef.current = isPinnedToBottom(next);
      setPinned(followTailRef.current);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!isScrollbarPointer(event, next)) return;
      userHoldingRef.current = true;
      noteUserScroll();
      followTailRef.current = false;
      setPinned(false);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !userHoldingRef.current) return;
      userHoldingRef.current = false;
      followTailRef.current = isPinnedToBottom(next);
      setPinned(followTailRef.current);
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
        className="h-full overflow-y-auto px-4 pt-(--overlay-inset) pb-[calc(var(--composer-h,160px)+28px)]"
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
          const segments: AssistantSegment[] =
            pendingTool && isLast
              ? [
                  ...block.segments,
                  {
                    type: 'tool',
                    name:
                      readableToolName(pendingTool.displayName, pendingTool.name) ||
                      t('chat.toolResult'),
                    content: pendingTool.argumentsText,
                    pending: true,
                  },
                ]
              : block.segments;
          if (segments.length === 0 && !(pendingTool && isLast) && !waiting) return null;
          const hasVisibleText = segments.some(
            (segment) =>
              segment.type === 'text' &&
              (segment.text || segment.thinking || segment.searches?.length)
          );
          const thinkingLive =
            isLast && (responseStatus === 'outputting' || responseStatus === 'waiting');
          const model = block.model || selectedModel;
          return (
            <article key={`assistant-${block.lastIndex}`} className="my-4">
              {model && model !== 'unknown' ? (
                <div className="mb-1 text-xs font-semibold text-muted-foreground">{model}</div>
              ) : null}
              {waiting && !hasVisibleText && !pendingTool ? (
                <span className="inline-block size-2 animate-pulse rounded-full bg-foreground/50" />
              ) : null}
              {segments.map((segment, segmentIndex) => {
                if (segment.type === 'text') {
                  const thinking = segment.thinking?.trim();
                  const thinkingRunning = thinkingLive && !segment.text;
                  return (
                    <div key={segmentIndex}>
                      {thinking ? (
                        <ActivityBlock
                          kind="thinking"
                          icon={<Brain />}
                          title={
                            thinkingRunning
                              ? t('chat.activity.thinkingRunning')
                              : t('chat.activity.thinkingDone')
                          }
                          status={thinkingRunning ? 'running' : 'done'}
                        >
                          <p className="m-0 pb-2 text-sm whitespace-pre-wrap text-muted-foreground">
                            {thinking}
                          </p>
                        </ActivityBlock>
                      ) : null}
                      {segment.searches?.length ? <WebSearchCard steps={segment.searches} /> : null}
                      {segment.text ? (
                        <MarkdownBody content={segment.text} isDarkMode={isDarkMode} />
                      ) : null}
                    </div>
                  );
                }
                const title = segment.pending
                  ? t('chat.activity.toolRunning', { name: segment.name })
                  : segment.isError
                    ? t('chat.activity.toolFailed', { name: segment.name || t('chat.toolResult') })
                    : segment.name
                      ? t('chat.activity.toolDone', { name: segment.name })
                      : t('chat.toolResult');
                return (
                  <ActivityBlock
                    key={segmentIndex}
                    kind="tool"
                    icon={<Wrench />}
                    title={title}
                    status={segment.pending ? 'running' : segment.isError ? 'error' : 'done'}
                  >
                    {segment.pending && !segment.content ? null : (
                      <ActivityOutput content={segment.content} error={segment.isError} />
                    )}
                  </ActivityBlock>
                );
              })}
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {block.copyText ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className=""
                    aria-label={t('chat.messageCopy')}
                    onClick={() => {
                      copyToClipboard(block.copyText);
                      notify.success(t('chat.messageCopy'));
                    }}
                  >
                    <Copy className="size-4" />
                  </Button>
                ) : null}
                {isLast && responseStatus === 'end' ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className=""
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
            </article>
          );
        })}
      </div>
      {jumpButtons.mounted ? (
        <div
          className="glass-pop-in absolute right-4 bottom-[calc(var(--composer-h,160px)+12px)] z-30 flex items-center gap-2"
          data-closing={jumpButtons.closing ? '' : undefined}
        >
          <GlassSurface radius={999} refraction="interactive" pressable className="size-10">
            <button
              type="button"
              className="flex size-full items-center justify-center rounded-full outline-none"
              aria-label={t('chat.scrollToTop')}
              onClick={() => {
                followTailRef.current = false;
                setPinned(false);
                scrollToHead();
              }}
            >
              <ArrowUp className="size-4" />
            </button>
          </GlassSurface>
          <GlassSurface radius={999} refraction="interactive" pressable className="size-10">
            <button
              type="button"
              className="flex size-full items-center justify-center rounded-full outline-none"
              aria-label={t('chat.scrollToBottom')}
              onClick={() => {
                followTailRef.current = true;
                setPinned(true);
                scrollToTail();
              }}
            >
              <ArrowDown className="size-4" />
            </button>
          </GlassSurface>
        </div>
      ) : null}
    </div>
  );
};

function UserTurn({ text, images, page }: { text: string; images?: ChatImage[]; page?: PageRef }) {
  return (
    <div className="my-3 flex flex-col items-end gap-1.5">
      {images?.length ? (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-1">
          {images.map((image, index) => (
            <ChatBubbleImage key={index} src={image.dataUrl} />
          ))}
        </div>
      ) : null}
      {page ? (
        <div className="flex w-fit max-w-[85%] min-w-0 flex-col rounded-bubble bg-brand p-1 text-sm leading-relaxed text-white [corner-shape:squircle]">
          <a
            href={page.url}
            target="_blank"
            rel="noreferrer"
            className="user-page-card flex w-full min-w-0 items-center gap-2.5 rounded-sheet border py-1.5 pr-3.5 pl-2.5 text-foreground shadow-card transition-colors duration-150 [corner-shape:squircle]"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-fill text-muted-foreground">
              <FileText className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{page.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {hostnameOf(page.url)}
              </span>
            </span>
            {page.images?.length ? (
              <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                <ImageIcon className="size-3.5" />
                {page.images.length}
              </span>
            ) : null}
          </a>
          {text ? <div className="px-3.5 pt-1 pb-1.5 whitespace-pre-wrap">{text}</div> : null}
        </div>
      ) : text ? (
        <div className="max-w-[85%] rounded-xl bg-brand px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap text-white">
          {text}
        </div>
      ) : null}
    </div>
  );
}

export default ChatContent;
