import React, { useState, useSyncExternalStore } from 'react';
import { Button, Popover, Segmented, Tooltip } from '@ddrl/ui';
import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { storageSet } from '../../../host';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import {
  setActiveCustomModel,
  setCustomModelContext,
  setCustomModelThinking,
} from '../../../store/customModelSlice';
import {
  customModelIdFromKey,
  customModelKey,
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

const ModelPickerPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { ollamaModelParams, ollamaIsRunning, modelsStatus } = useAppSelector(
    (state) => state.ollama
  );
  const ollamaModels = useAppSelector((state) => state.ollama.listedModels);
  const mcpToolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const mcpServers = useAppSelector((state) => state.mcp.servers);
  const mcpRuntime = useSyncExternalStore(subscribeMcpRuntime, getMcpRuntime, getMcpRuntime);
  const customModels = useAppSelector(selectCustomModels);
  const activeCustom = useAppSelector(findActiveCustomModel);
  const allModels = useAppSelector(selectCombinedModels);
  const selectedKey = useAppSelector(selectSelectedModelKey);
  const thinkingEnabled = useAppSelector(selectThinkingEnabled);
  const contextWindow = useAppSelector(selectActiveContextWindow);
  const listState = modelsStatus === 'idle' ? 'loading' : modelsStatus;

  const markText = (mark: CapabilityMark | null, kind: 'vision' | 'tools') => {
    if (mark === 'vision') return t('chat.vision');
    if (mark === 'tools') return t('chat.tools');
    if (mark === 'pending')
      return t(kind === 'vision' ? 'chat.visionChecking' : 'chat.toolsChecking');
    if (mark === 'unknown')
      return t(kind === 'vision' ? 'chat.visionUnknown' : 'chat.toolsUnknown');
    return '';
  };

  const choose = (key: string) => {
    if (isCustomModelKey(key)) {
      void dispatch(setActiveCustomModel(customModelIdFromKey(key)));
    } else {
      storageSet('sync', { ollamaModelParams: { ...ollamaModelParams, model: key } });
      void dispatch(setActiveCustomModel(null));
    }
    onClose();
  };

  const webSearchKeys = new Set(
    customModels.filter((model) => model.webSearch).map((model) => customModelKey(model.id))
  );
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

  return (
    <div className="max-h-80 w-[min(18rem,calc(100vw-32px))]">
      <div role="listbox" className="max-h-52 overflow-y-auto overscroll-contain">
        {groups.map((group, index) => (
          <React.Fragment key={group.label ?? index}>
            {group.label ? (
              <div className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">{group.label}</div>
            ) : null}
            {group.entries.map((entry) => {
              const selected = entry.key === selectedKey;
              const vision =
                isCustomModelKey(entry.key) || ollamaIsRunning
                  ? markText(modelCapabilityMark(allModels, entry.key, listState), 'vision')
                  : '';
              const tools =
                isCustomModelKey(entry.key) || ollamaIsRunning
                  ? markText(modelToolsMark(allModels, entry.key, listState), 'tools')
                  : '';
              const gate = explainChatTools({
                toolsEnabled: mcpToolsEnabled,
                enabledServerCount: mcpServers.filter((server) => server.enabled).length,
                connectedToolCount: mcpRuntime.reduce(
                  (count, server) =>
                    server.status === 'connected' ? count + server.tools.length : count,
                  0
                ),
                capability: modelToolCapability({
                  hasTools: modelHasTools(allModels, entry.key),
                  mark: modelToolsMark(allModels, entry.key, listState),
                }),
              });
              const web = webSearchKeys.has(entry.key) ? t('chat.web') : '';
              const unsupported =
                gate.kind === 'modelUnsupported' ? t('chat.toolsGate.modelUnsupportedShort') : '';
              return (
                <button
                  key={entry.key}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition-colors duration-150 hover:bg-foreground/8 focus-visible:bg-foreground/8"
                  onClick={() => choose(entry.key)}
                >
                  <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                  {vision ? (
                    <span className="text-[11px] text-muted-foreground">{vision}</span>
                  ) : null}
                  {tools ? (
                    <span className="text-[11px] text-muted-foreground">{tools}</span>
                  ) : null}
                  {web ? <span className="text-[11px] text-muted-foreground">{web}</span> : null}
                  {unsupported ? (
                    <span className="text-[11px] text-muted-foreground">{unsupported}</span>
                  ) : null}
                  <Check className={`size-4 shrink-0 ${selected ? 'opacity-100' : 'opacity-0'}`} />
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      {activeCustom ? (
        <div className="mt-2 space-y-2 border-t border-foreground/10 px-1.5 pt-2.5 pb-1 text-[13px]">
          <div className="flex items-center justify-between gap-2">
            <span>{t('chat.modelPicker.thinking')}</span>
            {activeCustom.thinking ? (
              <Segmented
                value={thinkingEnabled ? 'on' : 'off'}
                onChange={(value) =>
                  void dispatch(setCustomModelThinking(activeCustom.id, value === 'on'))
                }
                options={[
                  { label: t('chat.modelPicker.thinkingOn'), value: 'on' },
                  { label: t('chat.modelPicker.thinkingOff'), value: 'off' },
                ]}
              />
            ) : (
              <Tooltip content={t('chat.modelPicker.thinkingUndeclared')}>
                <span className="text-muted-foreground">
                  {t('chat.modelPicker.thinkingDefault')}
                </span>
              </Tooltip>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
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
        </div>
      ) : null}
    </div>
  );
};

const ModelPicker: React.FC = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ollamaModels = useAppSelector((state) => state.ollama.listedModels);
  const customModels = useAppSelector(selectCustomModels);
  const activeCustom = useAppSelector(findActiveCustomModel);
  const selectedKey = useAppSelector(selectSelectedModelKey);
  const thinkingEnabled = useAppSelector(selectThinkingEnabled);
  const backendReady = useAppSelector(selectBackendReady);
  const hasOptions = ollamaModels.length > 0 || customModels.length > 0;
  const disabled = !backendReady && !hasOptions;
  const selectedName = isCustomModelKey(selectedKey)
    ? (customModels.find((model) => model.id === customModelIdFromKey(selectedKey))?.model ??
      selectedKey)
    : selectedKey;
  const triggerText = backendReady && selectedName ? selectedName : t('chat.modelPicker.empty');
  const thinkingOff = Boolean(activeCustom?.thinking) && !thinkingEnabled;

  const trigger = (
    <Button
      variant="glass"
      size="sm"
      disabled={disabled}
      aria-label={t('chat.modelPicker.title')}
      aria-haspopup="listbox"
      className="max-w-40"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <span
        className={`size-1.5 rounded-full ${backendReady ? 'bg-emerald-500' : 'bg-foreground/30'}`}
      />
      <span className="truncate">{triggerText}</span>
      {thinkingOff ? (
        <span className="text-[10px] text-muted-foreground">
          {t('chat.modelPicker.thinkingOffShort')}
        </span>
      ) : null}
      <ChevronDown className="size-3.5" />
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
