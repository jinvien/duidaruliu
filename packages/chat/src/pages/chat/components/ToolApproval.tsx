import { Button } from '@ddrl/ui';
import { Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { decideToolApproval } from '../../../mcp/approval';
import { ActivityBody } from './activityFrame';

export function ToolConfirmBlock({
  name,
  serverName,
  content,
  preview = false,
}: {
  name: string;
  serverName?: string;
  content: string;
  /** 画廊只展示，不提交决定。 */
  preview?: boolean;
}) {
  const { t } = useTranslation();
  const decide = (decision: 'once' | 'session' | 'reject') =>
    preview ? undefined : () => decideToolApproval(decision);
  return (
    <>
      <p className="m-0 flex min-w-0 items-center gap-2 pb-1 text-sm">
        <Wrench className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate">
          {name || t('chat.toolResult')}
          {serverName ? <span className="text-muted-foreground"> · {serverName}</span> : null}
        </span>
      </p>
      <ActivityBody content={content} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button size="sm" variant="ghost" className="text-danger" onClick={decide('reject')}>
          {t('chat.toolReject')}
        </Button>
        <Button size="sm" variant="secondary" onClick={decide('session')}>
          {t('chat.toolAllowSession')}
        </Button>
        <Button size="sm" variant="prominent" onClick={decide('once')}>
          {t('chat.toolAllowOnce')}
        </Button>
      </div>
    </>
  );
}
