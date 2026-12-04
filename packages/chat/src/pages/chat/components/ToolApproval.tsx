import { useSyncExternalStore } from 'react';
import { Button, Collapsible, GLASS_RADIUS, GlassSurface, usePresentValue } from '@ddrl/ui';
import { Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  decideToolApproval,
  getPendingToolApproval,
  subscribeToolApproval,
} from '../../../mcp/approval';

const ToolApprovalCard: React.FC = () => {
  const { t } = useTranslation();
  const current = useSyncExternalStore(
    subscribeToolApproval,
    getPendingToolApproval,
    getPendingToolApproval
  );
  const { mounted, closing, value: pending } = usePresentValue(current);
  if (!mounted || !pending) return null;
  const params = JSON.stringify(pending.args ?? {}, null, 2);
  return (
    <div
      className="glass-pop-in [--pop-origin:bottom_center]"
      data-closing={closing ? '' : undefined}
    >
      <GlassSurface
        radius={GLASS_RADIUS.float}
        refraction="rest"
        variant="regular"
        pad={12}
        className="p-3"
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <Wrench className="size-4 shrink-0 text-muted-foreground" />
          {pending.displayName}
          {pending.serverName ? (
            <span className="text-muted-foreground"> · {pending.serverName}</span>
          ) : null}
        </div>
        <div className="mt-1 text-muted-foreground">
          <Collapsible instant title={<span className="text-xs">{t('chat.toolParams')}</span>}>
            <pre className="m-0 max-h-40 overflow-auto pb-1 text-xs whitespace-pre-wrap">
              {params}
            </pre>
          </Collapsible>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            className="text-danger"
            onClick={() => decideToolApproval('reject')}
          >
            {t('chat.toolReject')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => decideToolApproval('session')}>
            {t('chat.toolAllowSession')}
          </Button>
          <Button size="sm" variant="prominent" onClick={() => decideToolApproval('once')}>
            {t('chat.toolAllowOnce')}
          </Button>
        </div>
      </GlassSurface>
    </div>
  );
};

export default ToolApprovalCard;
