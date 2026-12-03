import { useLayoutEffect, useRef, useState } from 'react';
import { Brain, Copy, Globe, ListChecks, LoaderCircle, TriangleAlert, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Collapsible } from '@ddrl/ui';

import { copyWithNotice } from '../../../utils/copyToClipboard';
import { parseHttpUrl } from '../../../utils/url';

import type { WorkStep } from '../../../utils/chatView';

const PREVIEW_CHARS = 160;

function flatten(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

/** 一行预览。进行中的思考和工具参数看最新写出的部分，结束后看开头。 */
function stepPreview(step: WorkStep, running: boolean): { text: string; fromEnd: boolean } {
  if (step.type === 'search') {
    const last = step.searches.at(-1);
    const text = last?.query?.trim() || last?.urls?.filter(Boolean).join(' ') || '';
    return { text: flatten(text).slice(0, PREVIEW_CHARS), fromEnd: false };
  }
  const text = flatten(step.type === 'thinking' ? step.text : step.content);
  if (running) return { text: text.slice(-PREVIEW_CHARS), fromEnd: true };
  return { text: text.slice(0, PREVIEW_CHARS), fromEnd: false };
}

function stepRunning(step: WorkStep, live: boolean, last: boolean) {
  if (!live || !last) return false;
  if (step.type === 'tool') return step.pending === true;
  if (step.type === 'search') return step.searches.some((item) => item.status === 'running');
  return true;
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

/** 一步的标题：类型只用图标表示，工具再带上名字，后面跟一行预览。 */
function StepTitle({ step, running }: { step: WorkStep; running: boolean }) {
  const { t } = useTranslation();
  const failed = step.type === 'tool' && step.isError;
  const count = searchResultCount(step);
  const icon = running ? (
    <LoaderCircle className="animate-spin" />
  ) : failed ? (
    <TriangleAlert />
  ) : step.type === 'thinking' ? (
    <Brain />
  ) : step.type === 'search' ? (
    <Globe />
  ) : (
    <Wrench />
  );
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <span
        className={`shrink-0 [&_svg]:size-4 ${failed ? 'text-danger' : 'text-muted-foreground'}`}
      >
        {icon}
      </span>
      {step.type === 'tool' ? (
        <span className="max-w-[60%] shrink-0 truncate">{step.name || t('chat.toolResult')}</span>
      ) : null}
      {count && !running ? (
        <span className="shrink-0 text-xs text-muted-foreground">
          {t('chat.activity.searchResults', { count })}
        </span>
      ) : (
        <Preview {...stepPreview(step, running)} />
      )}
    </span>
  );
}

function StepDetail({ step }: { step: WorkStep }) {
  const { t } = useTranslation();
  if (step.type === 'thinking') {
    return (
      <p className="m-0 pb-2 text-sm whitespace-pre-wrap text-muted-foreground">{step.text}</p>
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
                  const href = parseHttpUrl(hit.url)?.toString();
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

/**
 * 一段连续的过程（思考、联网、工具）收进同一个卡片，默认展开，超过最高高度后内部滚动。
 * 进行中跟着最新一步滚到底，用户往上翻就停下。
 */
export default function WorkGroup({ steps, live }: { steps: WorkStep[]; live: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const boxRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (box && live && stickRef.current) box.scrollTop = box.scrollHeight;
  });
  const last = steps.at(-1);
  if (!last) return null;
  const single = steps.length === 1;
  const failed = steps.some((step) => step.type === 'tool' && step.isError);
  const lastRunning = stepRunning(last, live, true);

  const title =
    live && !lastRunning ? (
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-muted-foreground" />
        <span className="truncate">{t('chat.activity.working')}</span>
      </span>
    ) : single || live ? (
      <StepTitle step={last} running={lastRunning} />
    ) : (
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <ListChecks className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{t('chat.activity.workDone', { count: steps.length })}</span>
        {failed ? <TriangleAlert className="size-4 shrink-0 text-danger" /> : null}
      </span>
    );

  return (
    <Card className="my-2 overflow-hidden px-3">
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        variant="inset"
        panelClassName="pl-0"
        title={title}
      >
        <div
          ref={boxRef}
          className="max-h-72 overflow-y-auto overscroll-contain"
          onScroll={(event) => {
            const box = event.currentTarget;
            stickRef.current = box.scrollHeight - box.scrollTop - box.clientHeight < 16;
          }}
        >
          {single ? (
            <div className="pl-6">
              <StepDetail step={last} />
            </div>
          ) : (
            <div className="mb-2 ml-2 border-l border-line pl-1">
              {steps.map((step, index) => (
                <Collapsible
                  key={index}
                  triggerClassName="px-2 py-1.5"
                  title={
                    <StepTitle
                      step={step}
                      running={stepRunning(step, live, index === steps.length - 1)}
                    />
                  }
                >
                  <StepDetail step={step} />
                </Collapsible>
              ))}
            </div>
          )}
        </div>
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
        className={`m-0 overflow-x-auto pr-9 text-xs whitespace-pre-wrap ${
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
        onClick={() => void copyWithNotice(content)}
      >
        <Copy className="size-4" />
      </Button>
    </div>
  );
}
