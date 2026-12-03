import React from 'react';
import { Button, Card } from '@ddrl/ui';
import { Inbox, RefreshCw, Settings, Unplug } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { getChatHost } from '../../../host';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import { bumpModelsNonce, checkOllamaStatus } from '../../../store/ollamaSlice';
import { hasNoSelectableModels, type ModelReadiness } from '../../../models/readiness';

type SetupIssue = Exclude<ModelReadiness, { kind: 'ready' | 'checking' }>;

type ModelStatusCardProps = {
  readiness: SetupIssue;
  variant: 'empty' | 'inline';
};

const ModelStatusCard: React.FC<ModelStatusCardProps> = ({ readiness, variant }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const ollamaUrl = useAppSelector((state) => state.ollama.ollamaUrl);

  const retryService = () => {
    dispatch(checkOllamaStatus(ollamaUrl));
    dispatch(bumpModelsNonce());
  };
  const openCustomModelSettings = () => getChatHost().openSettings('customModel');
  const openOllamaSettings = () => getChatHost().openSettings('ollamaSetting');

  if (variant === 'inline' && !hasNoSelectableModels(readiness)) {
    const stripText =
      readiness.kind === 'ollamaUnreachable'
        ? t('chat.setup.unreachableWithCustom', { url: readiness.url })
        : readiness.kind === 'modelsLoadFailed'
          ? t('chat.setup.modelsFailedWithCustom', { url: readiness.url })
          : readiness.kind === 'noModels'
            ? t('chat.setup.noModelsWithCustom')
            : t('chat.setup.noModelSelectedDesc');
    const canRetry = readiness.kind !== 'noModelSelected';
    const retrying = canRetry && readiness.retrying;
    const retryLabel =
      readiness.kind === 'noModels' ? t('chat.setup.refreshModels') : t('chat.serviceRetry');
    return (
      <div
        className="glass-pop-in [--pop-origin:bottom_center] flex items-center gap-2 text-sm"
        role="status"
      >
        <span className="min-w-0 flex-1 text-muted-foreground">{stripText}</span>
        {canRetry ? (
          <Button size="sm" variant="secondary" disabled={retrying} onClick={retryService}>
            <RefreshCw className={`size-3.5 ${retrying ? 'animate-spin' : ''}`} />
            {retryLabel}
          </Button>
        ) : null}
      </div>
    );
  }

  const isNoModels = readiness.kind === 'noModels';
  const showOllamaSettings =
    readiness.kind === 'ollamaUnreachable' || readiness.kind === 'modelsLoadFailed';
  const retrying = readiness.kind !== 'noModelSelected' && readiness.retrying;
  const title =
    readiness.kind === 'ollamaUnreachable'
      ? t('chat.setup.unreachableTitle')
      : readiness.kind === 'modelsLoadFailed'
        ? t('chat.setup.modelsFailedTitle')
        : readiness.kind === 'noModels'
          ? t('chat.setup.noModelsTitle')
          : t('chat.setup.noModelSelectedTitle');
  const detail =
    readiness.kind === 'ollamaUnreachable'
      ? readiness.detail
        ? `${readiness.url} · ${readiness.detail}`
        : readiness.url
      : '';
  const description =
    readiness.kind === 'ollamaUnreachable'
      ? t('chat.setup.unreachableDesc')
      : readiness.kind === 'modelsLoadFailed'
        ? t('chat.setup.modelsFailedDesc', { url: readiness.url })
        : readiness.kind === 'noModels'
          ? t('chat.setup.noModelsDesc', { url: readiness.url })
          : t('chat.setup.noModelSelectedDesc');
  const retryLabel = isNoModels ? t('chat.setup.refreshModels') : t('chat.serviceRetry');
  const Icon = isNoModels ? Inbox : Unplug;

  const body = (
    <>
      <Icon className={`size-8 ${isNoModels ? 'text-muted-foreground' : 'text-danger'}`} />
      <div className="text-title font-semibold">{title}</div>
      {detail ? <div className="text-xs text-muted-foreground">{detail}</div> : null}
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="prominent" onClick={openCustomModelSettings}>
          <Settings className="size-4" />
          {t('chat.setup.configureModel')}
        </Button>
        {readiness.kind !== 'noModelSelected' ? (
          <Button variant="secondary" disabled={retrying} onClick={retryService}>
            <RefreshCw className={`size-4 ${retrying ? 'animate-spin' : ''}`} />
            {retryLabel}
          </Button>
        ) : null}
      </div>
      {showOllamaSettings ? (
        <Button variant="link" size="sm" onClick={openOllamaSettings}>
          {t('chat.setup.ollamaSettings')}
        </Button>
      ) : null}
    </>
  );

  if (variant === 'empty') {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center" role="status">
        <div className="flex flex-col items-center gap-3">{body}</div>
      </div>
    );
  }

  return (
    <Card className="glass-pop-in [--pop-origin:bottom_center] p-3" role="status">
      <div className="flex flex-col items-start gap-2">{body}</div>
    </Card>
  );
};

export default ModelStatusCard;
