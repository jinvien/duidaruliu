import React, { useState, useSyncExternalStore } from 'react';
import { Button, Popover, Segmented, SwitchRow, Tooltip } from '@ddrl/ui';
import { Brain, Check, ChevronDown, Globe, TriangleAlert, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import CapabilityIcons, {
  type CapabilityKind,
  type CapabilityMarkState,
} from '../../../components/CapabilityIcons';
import { storageSet } from '../../../host';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import {
  setActiveCustomModel,
  setCustomModelContext,
  setCustomModelThinking,
  setCustomModelWebSearch,
} from '../../../store/customModelSlice';
import { setMcpToolsEnabled } from '../../../store/mcpSlice';
import {
  customModelIdFromKey,
  customModelKey,
  effectiveProtocol,
  formatTokens,
  isCustomModelKey,
} from '../../../models/customModel';
import {
  findActiveCustomModel,
  selectActiveContextWindow,
  selectBackendReady,
  selectCombinedModels,
  selectCustomModels,
  selectSelectedModelKey,
  selectThinkingEnabled,
  selectWebSearchEnabled,
} from '../../../models/selection';
import { getMcpRuntime, subscribeMcpRuntime } from '../../../mcp/session';
import { explainChatTools, modelToolCapability } from '../../../mcp/toolGate';
import {
  modelCapabilityMark,
  modelHasTools,
  modelToolsMark,
  type CapabilityMark,
} from '../../../utils/modelCapability';

type ModelEntry = { key: string; name: string };

/** 聊天页只提示真正失败的服务器。连接中、未开始、stdio 不在这里出现。 */
function listMcpProblems(
  servers: readonly { name: string; enabled: boolean }[],
  runtime: readonly { name: string; status: string }[]
): { errors: string[]; auth: string[] } {
  const errors: string[] = [];
  const auth: string[] = [];
  for (const server of servers) {
    if (!server.enabled) continue;
    const status = runtime.find((item) => item.name === server.name)?.status;
    if (status === 'error') errors.push(server.name);
    else if (status === 'auth') auth.push(server.name);
  }
  return { errors, auth };
}

const ModelPickerPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { ollamaModelParams, modelsStatus } = useAppSelector((state) => state.ollama);
  const ollamaModels = useAppSelector((state) => state.ollama.listedModels);
  const mcpToolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const mcpServers = useAppSelector((state) => state.mcp.servers);
  const mcpRuntime = useSyncExternalStore(subscribeMcpRuntime, getMcpRuntime, getMcpRuntime);
  const customModels = useAppSelector(selectCustomModels);
  const activeCustom = useAppSelector(findActiveCustomModel);
  const allModels = useAppSelector(selectCombinedModels);
  const selectedKey = useAppSelector(selectSelectedModelKey);
  const thinkingEnabled = useAppSelector(selectThinkingEnabled);
  const webSearchEnabled = useAppSelector(selectWebSearchEnabled);
  const contextWindow = useAppSelector(selectActiveContextWindow);
  const listState = modelsStatus === 'idle' ? 'loading' : modelsStatus;

  const choose = (key: string) => {
    if (isCustomModelKey(key)) {
      void dispatch(setActiveCustomModel(customModelIdFromKey(key)));
    } else {
      storageSet('sync', { ollamaModelParams: { ...ollamaModelParams, model: key } });
      void dispatch(setActiveCustomModel(null));
    }
    onClose();
  };

  const capabilityState = (mark: CapabilityMark | null): CapabilityMarkState => {
    if (mark === 'vision' || mark === 'tools') return true;
    if (mark === 'pending' || mark === 'unknown') return mark;
    return false;
  };

  const ollamaEntries: ModelEntry[] = ollamaModels.map(({ name }) => ({ key: name, name }));
  const customEntries: ModelEntry[] = customModels.map((model) => ({
    key: customModelKey(model.id),
    name: model.model,
  }));
  const groups: { label?: string; entries: ModelEntry[] }[] =
    ollamaEntries.length && customEntries.length
      ? [
          { label: 'Ollama', entries: ollamaEntries },
          { label: t('customModel.group'), entries: customEntries },
        ]
      : [{ entries: [...ollamaEntries, ...customEntries] }];

  // 工具可用性判定：和设置页同一套逻辑。列表行和下面的开关行共用。
  const connectedToolCount = mcpRuntime.reduce(
    (count, server) => (server.status === 'connected' ? count + server.tools.length : count),
    0
  );
  const enabledServerCount = mcpServers.filter((server) => server.enabled).length;
  const gateFor = (key: string) =>
    explainChatTools({
      toolsEnabled: mcpToolsEnabled,
      enabledServerCount,
      connectedToolCount,
      capability: modelToolCapability({
        hasTools: modelHasTools(allModels, key),
        mark: modelToolsMark(allModels, key, listState),
      }),
    });

  const toolsGate = gateFor(selectedKey);
  const toolsHint =
    toolsGate.kind === 'modelUnsupported'
      ? t('chat.toolsGate.modelUnsupportedShort')
      : toolsGate.kind === 'modelPending'
        ? t('chat.toolsChecking')
        : toolsGate.kind === 'modelUnknown'
          ? t('chat.toolsUnknown')
          : toolsGate.kind === 'noTools'
            ? t('chat.modelPicker.toolsNone')
            : toolsGate.kind === 'active'
              ? t('chat.toolsActive', { count: toolsGate.count })
              : t('chat.modelPicker.toolsOffHint');
  const toolsDisabled = toolsGate.kind === 'modelUnsupported';

  const activeCustomThinking = activeCustom?.thinking ?? false;
  const activeCustomWebSearch =
    Boolean(activeCustom?.webSearch) && activeCustom
      ? effectiveProtocol(activeCustom) === 'responses'
      : false;

  return (
    // 列表在高度不够时收缩滚动。本次对话的开关和说明不参与收缩，避免被玻璃表面裁掉。
    <div className="flex max-h-[min(36rem,calc(100dvh-5rem))] w-[min(18rem,calc(100vw-32px))] flex-col">
      <div role="listbox" className="min-h-0 shrink overflow-y-auto overscroll-contain">
        {groups.map((group, index) => (
          <React.Fragment key={group.label ?? index}>
            {group.label ? (
              <div className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">{group.label}</div>
            ) : null}
            {group.entries.map((entry) => {
              const selected = entry.key === selectedKey;
              const custom = isCustomModelKey(entry.key)
                ? customModels.find((model) => customModelKey(model.id) === entry.key)
                : undefined;
              const marks: Partial<Record<CapabilityKind, CapabilityMarkState>> = {
                vision: capabilityState(modelCapabilityMark(allModels, entry.key, listState)),
                tools: capabilityState(modelToolsMark(allModels, entry.key, listState)),
                thinking: custom?.thinking ? true : undefined,
                web:
                  custom?.webSearch && effectiveProtocol(custom) === 'responses' ? true : undefined,
              };
              const unsupported = gateFor(entry.key).kind === 'modelUnsupported';
              return (
                <button
                  key={entry.key}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition-colors duration-150 hover:bg-fill-hover focus-visible:bg-fill-hover"
                  onClick={() => choose(entry.key)}
                >
                  <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                  <CapabilityIcons marks={marks} />
                  {unsupported ? (
                    <Tooltip content={t('chat.toolsGate.modelUnsupportedShort')}>
                      <TriangleAlert className="size-3.5 shrink-0 text-muted-foreground" />
                    </Tooltip>
                  ) : null}
                  <Check className={`size-4 shrink-0 ${selected ? 'opacity-100' : 'opacity-0'}`} />
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <div className="mt-2 shrink-0 space-y-1 border-t border-line px-1.5 pt-2.5 pb-1 text-sm">
        <div className="px-1 pb-1 text-xs font-semibold text-muted-foreground">
          {t('chat.modelPicker.sessionTitle')}
        </div>
        {activeCustom ? (
          <SwitchRow
            label={t('chat.modelPicker.thinking')}
            aria-label={t('chat.modelPicker.thinking')}
            checked={activeCustomThinking ? thinkingEnabled : false}
            disabled={!activeCustomThinking}
            hint={activeCustomThinking ? undefined : t('chat.modelPicker.thinkingDefault')}
            onCheckedChange={(checked) =>
              void dispatch(setCustomModelThinking(activeCustom.id, checked))
            }
          />
        ) : null}
        {activeCustom && activeCustomWebSearch ? (
          <SwitchRow
            label={t('chat.modelPicker.webSearch')}
            aria-label={t('chat.modelPicker.webSearch')}
            checked={webSearchEnabled}
            hint={t('chat.modelPicker.webSearchHint')}
            onCheckedChange={(checked) =>
              void dispatch(setCustomModelWebSearch(activeCustom.id, checked))
            }
          />
        ) : null}
        <SwitchRow
          label={t('chat.modelPicker.tools')}
          aria-label={t('chat.modelPicker.tools')}
          checked={mcpToolsEnabled}
          disabled={toolsDisabled}
          hint={toolsHint}
          onCheckedChange={(checked) => {
            dispatch(setMcpToolsEnabled(checked));
            void storageSet('local', { mcpToolsEnabled: checked });
          }}
        />
        {activeCustom ? (
          <div className="flex items-center justify-between gap-2 px-1 py-1.5">
            <span>{t('chat.modelPicker.context')}</span>
            {activeCustom.contextWindows.length > 1 ? (
              <Segmented
                value={String(contextWindow)}
                onChange={(value) =>
                  void dispatch(setCustomModelContext(activeCustom.id, Number(value)))
                }
                options={activeCustom.contextWindows.map((tokens) => ({
                  label: formatTokens(tokens),
                  value: String(tokens),
                }))}
              />
            ) : (
              <Tooltip content={t('chat.modelPicker.contextHint')}>
                <span className="text-muted-foreground">
                  {formatTokens(contextWindow) || t('chat.modelPicker.contextUnset')}
                </span>
              </Tooltip>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};

const ModelPicker: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ollamaModels = useAppSelector((state) => state.ollama.listedModels);
  const customModels = useAppSelector(selectCustomModels);
  const selectedKey = useAppSelector(selectSelectedModelKey);
  const backendReady = useAppSelector(selectBackendReady);
  const activeCustom = useAppSelector(findActiveCustomModel);
  const thinkingEnabled = useAppSelector(selectThinkingEnabled);
  const webSearchEnabled = useAppSelector(selectWebSearchEnabled);
  const mcpToolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const mcpServers = useAppSelector((state) => state.mcp.servers);
  const mcpRuntime = useSyncExternalStore(subscribeMcpRuntime, getMcpRuntime, getMcpRuntime);
  const mcpProblems = mcpToolsEnabled ? listMcpProblems(mcpServers, mcpRuntime) : null;
  const nameSeparator = i18n.language.toLowerCase().startsWith('zh') ? '、' : ', ';
  const mcpProblemLabel = [
    mcpProblems?.errors.length
      ? t('chat.mcpServerError', { names: mcpProblems.errors.join(nameSeparator) })
      : '',
    mcpProblems?.auth.length
      ? t('chat.mcpServerAuth', { names: mcpProblems.auth.join(nameSeparator) })
      : '',
  ]
    .filter(Boolean)
    .join(nameSeparator === '、' ? '；' : '; ');
  const thinkingOn = Boolean(activeCustom?.thinking) && thinkingEnabled;
  const hasOptions = ollamaModels.length > 0 || customModels.length > 0;
  const disabled = !backendReady && !hasOptions;
  const selectedName = isCustomModelKey(selectedKey)
    ? (customModels.find((model) => model.id === customModelIdFromKey(selectedKey))?.model ??
      selectedKey)
    : selectedKey;
  const triggerText = backendReady && selectedName ? selectedName : t('chat.modelPicker.empty');

  const trigger = (
    <Button
      variant="glass"
      size="sm"
      disabled={disabled}
      aria-label={
        mcpProblemLabel
          ? `${t('chat.modelPicker.title')} ${mcpProblemLabel}`
          : t('chat.modelPicker.title')
      }
      aria-haspopup="listbox"
      className="max-w-44"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <span
        className={`size-1.5 rounded-full ${backendReady ? 'bg-success' : 'bg-foreground/30'}`}
      />
      <span className="truncate">{triggerText}</span>
      {thinkingOn ? <Brain className="size-3.5 shrink-0 text-muted-foreground" /> : null}
      {webSearchEnabled ? <Globe className="size-3.5 shrink-0 text-muted-foreground" /> : null}
      {mcpToolsEnabled ? (
        mcpProblemLabel ? (
          <Tooltip content={mcpProblemLabel}>
            <span className="inline-flex">
              <Wrench className="size-3.5 shrink-0 text-warning" />
            </span>
          </Tooltip>
        ) : (
          <Wrench className="size-3.5 shrink-0 text-muted-foreground" />
        )
      ) : null}
      <ChevronDown className="size-3.5 shrink-0" />
    </Button>
  );

  if (disabled) return trigger;
  return (
    <Popover side="top" className="p-1.5" open={open} onOpenChange={setOpen} trigger={trigger}>
      <ModelPickerPanel onClose={() => setOpen(false)} />
    </Popover>
  );
};

export default ModelPicker;
