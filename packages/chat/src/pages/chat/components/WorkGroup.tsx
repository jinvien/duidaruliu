import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Brain, Globe, ListChecks, LoaderCircle, TriangleAlert, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, Collapsible } from '@ddrl/ui';

import { parseHttpUrl } from '../../../utils/url';
import { ActivityBody, ActivityFrame } from './activityFrame';
import { ToolConfirmBlock } from './ToolApproval';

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

/** 进行中从开始时刻累加；这一轮结束后停住。历史记录没有开始时刻，就不显示耗时。 */
function useElapsed(live: boolean, startedAt?: number): number | null {
  const originRef = useRef<number | null>(null);
  const stampRef = useRef<number | undefined>(undefined);
  const frozenRef = useRef<number | null>(null);
  const [, setTick] = useState(0);

  if (live && (originRef.current == null || stampRef.current !== startedAt)) {
    originRef.current = startedAt ?? Date.now();
    stampRef.current = startedAt;
    frozenRef.current = null;
  } else if (!live && originRef.current != null && frozenRef.current == null) {
    frozenRef.current = Math.max(0, Date.now() - originRef.current);
  }

  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [live]);

  if (!live) return frozenRef.current;
  if (originRef.current == null) return 0;
  return Math.max(0, Date.now() - originRef.current);
}

/** 12s、3m12s、1h02m。 */
function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}h${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m${String(seconds).padStart(2, '0')}s`;
  return `${seconds}s`;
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
      <ActivityFrame copyText={step.text}>
        <p className="m-0 py-2 pr-10 pl-3 text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">
          {step.text}
        </p>
      </ActivityFrame>
    );
  }
  if (step.type === 'tool') {
    if (step.pending && !step.content) return null;
    return <ActivityBody content={step.content} error={step.isError} />;
  }
  return (
    <ActivityFrame>
      <ul className="m-0 list-none space-y-2 p-3 text-sm">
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
    </ActivityFrame>
  );
}

/** 展开时只写状态和耗时。等确认时换成提醒色，不再转圈。 */
function StatusTitle({
  live,
  awaiting,
  count,
  failed,
  elapsed,
}: {
  live: boolean;
  awaiting: boolean;
  count: number;
  failed: boolean;
  elapsed: number | null;
}) {
  const { t } = useTranslation();
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      {awaiting ? (
        <TriangleAlert className="size-4 shrink-0 text-warning" />
      ) : live ? (
        <LoaderCircle className="size-4 shrink-0 animate-spin text-muted-foreground" />
      ) : (
        <ListChecks className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className={`min-w-0 flex-1 truncate ${awaiting ? 'text-warning' : ''}`}>
        {awaiting
          ? t('chat.activity.waiting')
          : live
            ? t('chat.activity.working')
            : t('chat.activity.workDone', { count })}
      </span>
      {failed && !live && !awaiting ? (
        <TriangleAlert className="size-4 shrink-0 text-danger" />
      ) : null}
      {elapsed != null ? (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatElapsed(elapsed)}
        </span>
      ) : null}
    </span>
  );
}

/** 折叠后仍要看得出有调用在等确认，名字跟在状态后面。 */
function WaitingTitle({
  name,
  serverName,
  elapsed,
}: {
  name: string;
  serverName?: string;
  elapsed: number | null;
}) {
  const { t } = useTranslation();
  const label = name || t('chat.toolResult');
  const detail = serverName ? `${label} · ${serverName}` : label;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <TriangleAlert className="size-4 shrink-0 text-warning" />
      <span className="shrink-0 text-warning">{t('chat.activity.waiting')}</span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{detail}</span>
      {elapsed != null ? (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatElapsed(elapsed)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * 一段连续的过程（思考、联网、工具）收进同一个卡片，超过最高高度后内部滚动。
 * 执行中默认展开，这一轮全部结束后自动收起。进行中跟着最新一步滚到底，用户往上翻就停下。
 * 展开时标题固定为状态和耗时；折叠时才显示最新一步的预览。
 * 等确认时两种状态都改成等待：提醒色，不再转圈。折叠后带上待确认的调用名字。
 */
export default function WorkGroup({
  steps,
  live,
  startedAt,
  preview = false,
  defaultOpen,
}: {
  steps: WorkStep[];
  live: boolean;
  /** 这一轮开始的时间。进行中用它计算耗时，刷新后也不会从 0 重计。 */
  startedAt?: number;
  /** 画廊只展示这一步，按钮不提交决定。 */
  preview?: boolean;
  /** 不传时执行中展开。画廊用它摆出折叠后的样子。 */
  defaultOpen?: boolean;
}) {
  const { t } = useTranslation();
  // 只有还在执行时默认展开。历史记录和已经结束的一轮进来就是折叠的。
  const [open, setOpen] = useState(defaultOpen ?? live);
  const wasLive = useRef(live);
  useEffect(() => {
    if (wasLive.current && !live) setOpen(false);
    wasLive.current = live;
  }, [live]);
  const elapsed = useElapsed(live, startedAt);
  const boxRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (box && live && stickRef.current) box.scrollTop = box.scrollHeight;
  });
  const last = steps.at(-1);
  if (!last) return null;
  const confirm = last.type === 'tool' && last.confirm ? last : undefined;
  // 等确认的调用就在这一条里。展开和折叠的标题都改成等待态。
  const awaiting = confirm != null;
  const listed = confirm ? steps.slice(0, -1) : steps;
  const single = listed.length === 1 && !confirm;
  const failed = steps.some((step) => step.type === 'tool' && step.isError);
  const lastRunning = stepRunning(last, live, true);

  const confirmName = confirm?.type === 'tool' ? confirm.name : '';
  const confirmServer = confirm?.type === 'tool' ? confirm.serverName : undefined;
  const title = awaiting ? (
    open ? (
      <StatusTitle live={live} awaiting count={steps.length} failed={failed} elapsed={elapsed} />
    ) : (
      <WaitingTitle name={confirmName} serverName={confirmServer} elapsed={elapsed} />
    )
  ) : open ? (
    <StatusTitle
      live={live}
      awaiting={false}
      count={steps.length}
      failed={failed}
      elapsed={elapsed}
    />
  ) : (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <StepTitle step={last} running={lastRunning} />
      {failed && !(last.type === 'tool' && last.isError) ? (
        <TriangleAlert className="size-4 shrink-0 text-danger" />
      ) : null}
    </span>
  );

  return (
    <Card className="my-2 px-3">
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        variant="inset"
        tone={awaiting ? 'warning' : 'default'}
        panelClassName="pl-0"
        title={title}
      >
        <div
          ref={boxRef}
          className="max-h-72 overflow-x-clip overflow-y-auto overscroll-contain"
          onScroll={(event) => {
            const box = event.currentTarget;
            stickRef.current = box.scrollHeight - box.scrollTop - box.clientHeight < 16;
          }}
        >
          {listed.length ? (
            single ? (
              <div className="pl-6">
                {listed[0]?.type === 'tool' ? (
                  <p className="m-0 pb-1 text-sm">{listed[0].name || t('chat.toolResult')}</p>
                ) : null}
                {listed[0] ? <StepDetail step={listed[0]} /> : null}
              </div>
            ) : (
              <div className={`ml-2 border-l border-line pl-1${confirm ? '' : ' mb-2'}`}>
                {listed.map((step, index) => (
                  <Collapsible
                    key={index}
                    triggerClassName="px-2 py-1.5"
                    title={
                      <StepTitle
                        step={step}
                        running={stepRunning(step, live, index === listed.length - 1 && !confirm)}
                      />
                    }
                  >
                    <StepDetail step={step} />
                  </Collapsible>
                ))}
              </div>
            )
          ) : null}
          {confirm ? (
            <div className="mb-2 pl-6">
              <ToolConfirmBlock
                name={confirm.name}
                serverName={confirm.serverName}
                content={confirm.content}
                preview={preview}
              />
            </div>
          ) : null}
        </div>
      </Collapsible>
    </Card>
  );
}
