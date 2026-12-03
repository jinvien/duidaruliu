import React, { useState } from 'react';
import { Check, Copy, LoaderCircle, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Collapsible, notify } from '@ddrl/ui';

import { copyToClipboard } from '../../../utils/copyToClipboard';

export type ActivityStatus = 'running' | 'done' | 'error';
export type ActivityKind = 'thinking' | 'tool' | 'search';

type Props = {
  kind: ActivityKind;
  icon: React.ReactNode;
  title: React.ReactNode;
  status: ActivityStatus;
  /** 标题旁的次要信息，例如结果条数。 */
  meta?: React.ReactNode;
  children?: React.ReactNode;
};

/**
 * 对话流里的过程块（思考 / 工具 / 联网）的统一外壳。
 * 展开规则一条覆盖三类：流式中的最新块自动展开、结束后自动收起，用户手动切换过就不再被覆盖；
 * 工具进行中没有输出，始终收起，只显示转圈，想看可以点开参数。
 */
export default function ActivityBlock({ kind, icon, title, status, meta, children }: Props) {
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const open = userOpen ?? (status === 'running' && kind !== 'tool');
  const statusIcon =
    status === 'running' ? (
      <LoaderCircle className="size-3.5 animate-spin text-muted-foreground" />
    ) : status === 'error' ? (
      <TriangleAlert className="size-3.5 text-warning" />
    ) : (
      <Check className="size-3.5 text-muted-foreground" />
    );
  return (
    <Card className={`my-2 overflow-hidden px-3 ${status === 'error' ? 'bg-danger-soft' : ''}`}>
      <Collapsible
        open={open}
        onOpenChange={setUserOpen}
        // 铺满卡片内边距，hover 贴到圆角，由卡片 overflow 裁切。颜色与用户消息里的网页条相同。
        triggerClassName="-mx-3 w-[calc(100%+1.5rem)] rounded-none px-3 hover:bg-fill-solid-hover"
        title={
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>
            <span className="min-w-0 truncate">{title}</span>
            {meta ? (
              <span className="ml-1 shrink-0 text-xs text-muted-foreground">{meta}</span>
            ) : null}
            <span className="ml-auto flex shrink-0 items-center">{statusIcon}</span>
          </span>
        }
      >
        {children}
      </Collapsible>
    </Card>
  );
}

/** 工具输出：超长改为内部滚动并可整体复制，不再 1200 字硬截断。 */
export function ActivityOutput({ content, error }: { content: string; error?: boolean }) {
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
