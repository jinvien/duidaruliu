import React, { useState } from 'react';
import { Button, Popover, Sheet } from '@ddrl/ui';
import { Database } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  formatMessageTime,
  formatPercent,
  formatTokenCount,
  summarizeUsage,
} from '../../../utils/usage';
import { useChatLayout } from '../../../shell/layout';

import type { MessageUsage } from '../../../store/chatSlice';

const UsageInfo: React.FC<{ usages: MessageUsage[]; createdAt: number }> = ({
  usages,
  createdAt,
}) => {
  const { t, i18n } = useTranslation();
  const layout = useChatLayout();
  const [open, setOpen] = useState(false);
  const summary = summarizeUsage(usages);
  const time = createdAt ? formatMessageTime(createdAt, i18n.language) : '';
  if (!summary && !time) return null;

  const rows: Array<[string, string]> = summary
    ? [
        [t('chat.usage.input'), formatTokenCount(summary.input)],
        [t('chat.usage.cached'), formatTokenCount(summary.cached)],
        [t('chat.usage.hitRate'), summary.hitRate === null ? '-' : formatPercent(summary.hitRate)],
        [t('chat.usage.output'), formatTokenCount(summary.output)],
        [t('chat.usage.total'), formatTokenCount(summary.total)],
        [
          t('chat.usage.context'),
          summary.contextLimit
            ? `${formatTokenCount(summary.context)} / ${formatTokenCount(summary.contextLimit)}` +
              (summary.contextRatio === null ? '' : ` (${formatPercent(summary.contextRatio)})`)
            : formatTokenCount(summary.context),
        ],
        ...(summary.calls > 1
          ? ([[t('chat.usage.calls'), String(summary.calls)]] as Array<[string, string]>)
          : []),
      ]
    : [];

  const detail = (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
      {rows.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd>{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );

  const trigger = (
    <Button
      variant="ghost"
      size="sm"
      className="px-2 text-xs text-muted-foreground"
      onClick={layout === 'desktop' ? undefined : () => setOpen(true)}
    >
      <Database className="size-3.5" />
      {t('chat.usage.label')} {formatTokenCount(summary?.total ?? 0)} {t('chat.usage.unit')}
    </Button>
  );

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      {summary ? (
        layout === 'desktop' ? (
          <Popover trigger={trigger} side="top">
            <div className="mb-2 font-medium">{t('chat.usage.detail')}</div>
            {detail}
          </Popover>
        ) : (
          <>
            {trigger}
            <Sheet
              open={open}
              onOpenChange={setOpen}
              title={t('chat.usage.detail')}
              closeLabel={t('formAction.close')}
              side="bottom"
            >
              {detail}
            </Sheet>
          </>
        )
      ) : null}
      {time ? <span>{time}</span> : null}
    </div>
  );
};

export default UsageInfo;
