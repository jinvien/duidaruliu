import React, { useState } from 'react';
import { Brain, Copy, Globe, ListChecks, LoaderCircle, TriangleAlert, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Collapsible, notify } from '@ddrl/ui';

import { copyToClipboard } from '../../../utils/copyToClipboard';

import type { TFunction } from 'i18next';
import type { WorkStep } from '../../../utils/chatView';

const PREVIEW_CHARS = 160;

function flatten(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

/** 折叠条上的一行预览。思考和工具参数看最新写出的部分，结果看开头。 */
function stepPreview(step: WorkStep): { text: string; fromEnd: boolean } {
  if (step.type === 'thinking')
    return { text: flatten(step.text).slice(-PREVIEW_CHARS), fromEnd: true };
  if (step.type === 'search') {
    const last = step.searches.at(-1);
    const text = last?.query?.trim() || last?.urls?.filter(Boolean).join(' ') || '';
    return { text: flatten(text).slice(0, PREVIEW_CHARS), fromEnd: false };
  }
  if (step.pending) return { text: flatten(step.content).slice(-PREVIEW_CHARS), fromEnd: true };
  return { text: flatten(step.content).slice(0, PREVIEW_CHARS), fromEnd: false };
}

function stepRunning(step: WorkStep, live: boolean, last: boolean) {
  if (!live || !last) return false;
  if (step.type === 'tool') return step.pending === true;
  if (step.type === 'search') return step.searches.some((item) => item.status === 'running');
  return true;
}

function stepIcon(step: WorkStep) {
  if (step.type === 'thinking') return <Brain />;
  if (step.type === 'search') return <Globe />;
  return <Wrench />;
}

function stepLabel(step: WorkStep, running: boolean, t: TFunction) {
  if (step.type === 'thinking') {
    return running ? t('chat.activity.thinkingRunning') : t('chat.activity.thinkingDone');
  }
  if (step.type === 'search') {
    return running ? t('chat.activity.searchRunning') : t('chat.activity.searchDone');
  }
  const name = step.name || t('chat.toolResult');
  if (running) return t('chat.activity.toolRunning', { name });
  if (step.isError) return t('chat.activity.toolFailed', { name });
  return t('chat.activity.toolDone', { name });
}

function searchResultCount(step: WorkStep) {
  if (step.type !== 'search') return 0;
  return step.searches.reduce((count, item) => count + (item.results?.length ?? 0), 0);
}

/** 预览只占一行。从末尾截取时让溢出发生在左侧，始终露出最新写出的字。 */
function Preview({ text, fromEnd }: { text: string; fromEnd: boolean }) {
  if (!text) return null;
  if (!fromEnd)
    return <span className="min-w-0 flex-1 truncate text-muted-foreground">{text}</span>;
  return (
    <span dir="rtl" className="min-w-0 flex-1 truncate text-left text-muted-foreground">
      <bdi>{text}</bdi>
    </span>
  );
}

function StepDetail({ step }: { step: WorkStep }) {
  const { t } = useTranslation();
  if (step.type === 'thinking') {
    return (
      <p className="m-0 max-h-64 overflow-auto pb-2 text-sm whitespace-pre-wrap text-muted-foreground">
        {step.text}
      </p>
    );
  }
  if (step.type === 'tool') {
    if (step.pending && !step.content) return null;
    return <ActivityOutput content={step.content} error={step.isError} />;
  }
  return (
    <ul className="m-0 list-none space-y-2 p-0 pb-2 text-sm">
      {step.searches.map((search) => {
        const query = search.query?.trim();
        const visit = search.urls?.filter(Boolean) ?? [];
        const label = query
          ? t('chat.webSearchQuery', { query })
          : visit.length
            ? t('chat.webSearchVisit', { url: visit.join(' ') })
            : t('chat.webSearchRunning');
        return (
          <li key={search.id}>
            <p className="m-0 text-muted-foreground">
              {label}
              {search.goal ? ` · ${search.goal}` : ''}
            </p>
            {search.results?.length ? (
              <ul className="mt-1 space-y-1 pl-0">
                {search.results.map((hit) => {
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
  );
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function StepRow({ step, running }: { step: WorkStep; running: boolean }) {
  const { t } = useTranslation();
  const failed = step.type === 'tool' && step.isError;
  const count = searchResultCount(step);
  const preview = stepPreview(step);
  return (
    <Collapsible
      triggerClassName="px-2 py-1.5"
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={`shrink-0 [&_svg]:size-3.5 ${failed ? 'text-danger' : 'text-muted-foreground'}`}
          >
            {running ? <LoaderCircle className="animate-spin" /> : stepIcon(step)}
          </span>
          <span className="max-w-[70%] shrink-0 truncate">{stepLabel(step, running, t)}</span>
          {count && !running ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              {t('chat.activity.searchResults', { count })}
            </span>
          ) : (
            <Preview {...preview} />
          )}
        </span>
      }
    >
      <StepDetail step={step} />
    </Collapsible>
  );
}

/**
 * 一段连续的过程（思考、联网、工具）收进同一个折叠条，默认收起。
 * 进行中显示最新一步的类型和它最新写出的几个字；结束后只留一行摘要。
 */
export default function WorkGroup({ steps, live }: { steps: WorkStep[]; live: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const last = steps.at(-1);
  if (!last) return null;
  const lastRunning = stepRunning(last, live, true);
  const failed = steps.some((step) => step.type === 'tool' && step.isError);
  const single = steps.length === 1;

  let icon: React.ReactNode;
  let label: string;
  let trailing: React.ReactNode = null;
  if (live) {
    icon = stepIcon(last);
    label = lastRunning ? stepLabel(last, true, t) : t('chat.activity.working');
    trailing = <Preview {...stepPreview(last)} />;
  } else if (single) {
    icon = stepIcon(last);
    label = stepLabel(last, false, t);
    const count = searchResultCount(last);
    if (count) {
      trailing = (
        <span className="shrink-0 text-xs text-muted-foreground">
          {t('chat.activity.searchResults', { count })}
        </span>
      );
    }
  } else {
    icon = <ListChecks />;
    label = t('chat.activity.workDone', { count: steps.length });
  }

  return (
    <Card className="my-2 overflow-hidden px-3">
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        // 铺满卡片内边距，hover 贴到圆角，由卡片 overflow 裁切。颜色与用户消息里的网页条相同。
        triggerClassName="-mx-3 w-[calc(100%+1.5rem)] rounded-none px-3 hover:bg-fill-solid-hover"
        panelClassName="pl-0"
        title={
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>
            <span className="max-w-[70%] shrink-0 truncate">{label}</span>
            {trailing}
            <span className="ml-auto flex shrink-0 items-center pl-1">
              {live ? (
                <LoaderCircle className="size-3.5 animate-spin text-muted-foreground" />
              ) : failed ? (
                <TriangleAlert className="size-3.5 text-danger" />
              ) : null}
            </span>
          </span>
        }
      >
        {single ? (
          <div className="pl-6">
            <StepDetail step={last} />
          </div>
        ) : (
          <div className="mb-2 ml-2 border-l border-line pl-1">
            {steps.map((step, index) => (
              <StepRow
                key={index}
                step={step}
                running={stepRunning(step, live, index === steps.length - 1)}
              />
            ))}
          </div>
        )}
      </Collapsible>
    </Card>
  );
}

/** 工具输出：超长改为内部滚动并可整体复制。 */
function ActivityOutput({ content, error }: { content: string; error?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="relative pb-2">
      <pre
        className={`m-0 max-h-64 overflow-auto pr-9 text-xs whitespace-pre-wrap ${
          error ? 'text-danger' : ''
        }`}
      >
        {content}
      </pre>
      <Button
        variant="ghost"
        size="icon-sm"
        className="absolute top-0 right-0 text-muted-foreground"
        aria-label={t('chat.activity.copyOutput')}
        onClick={() => {
          copyToClipboard(content);
          notify.success(t('chat.activity.copyOutput'));
        }}
      >
        <Copy className="size-3.5" />
      </Button>
    </div>
  );
}
