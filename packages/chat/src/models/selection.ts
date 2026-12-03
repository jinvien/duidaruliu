import { createSelector } from '@reduxjs/toolkit';

import {
  customModelKey,
  effectiveProtocol,
  expandCustomServices,
  resolveContextWindow,
  type CustomModel,
} from './customModel';
import {
  TOOLS_CAPABILITY,
  VISION_CAPABILITY,
  type OllamaListedModel,
} from '../utils/modelCapability';

import type { RootState } from '../store';

/** 自定义模型的能力由用户声明，视为已确认，直接复用 Ollama 模型的能力判断函数。 */
export function customModelAsListed(model: CustomModel): OllamaListedModel {
  const capabilities: string[] = [];
  if (model.vision) capabilities.push(VISION_CAPABILITY);
  if (model.tools) capabilities.push(TOOLS_CAPABILITY);
  return { name: customModelKey(model.id), capabilities, capabilityState: 'known' };
}

/** 所有服务展开后的模型列表。 */
export const selectCustomModels = createSelector(
  [(state: RootState) => state.customModel.services],
  (services): CustomModel[] => expandCustomServices(services)
);

export function findActiveCustomModel(state: RootState): CustomModel | undefined {
  const { activeId } = state.customModel;
  return activeId ? selectCustomModels(state).find((model) => model.id === activeId) : undefined;
}

/** Ollama 模型和自定义模型放进同一份能力表，键不会重名（自定义带 custom: 前缀）。 */
export const selectCombinedModels = createSelector(
  [(state: RootState) => state.ollama.listedModels, selectCustomModels],
  (listed, custom): OllamaListedModel[] => [...listed, ...custom.map(customModelAsListed)]
);

/** 下拉框的值，也是能力表里的键。 */
export function selectSelectedModelKey(state: RootState): string {
  const custom = findActiveCustomModel(state);
  return custom ? customModelKey(custom.id) : state.ollama.ollamaModelParams.model;
}

/** 写进消息、显示在气泡标题上的名字。 */
export function selectSelectedModelLabel(state: RootState): string {
  return findActiveCustomModel(state)?.model ?? state.ollama.ollamaModelParams.model;
}

/** 当前自定义模型的思考开关。没选自定义模型、或没关过，都是开启。 */
export function selectThinkingEnabled(state: RootState): boolean {
  const custom = findActiveCustomModel(state);
  return !custom || state.customModel.modelToggles[custom.id]?.thinking !== false;
}

/**
 * 当前自定义模型的联网开关。只有服务声明支持联网、且走 Responses 协议时才为 true，
 * 其余情况（包括没选自定义模型）一律 false，界面据此决定要不要显示这一行。
 */
export function selectWebSearchEnabled(state: RootState): boolean {
  const custom = findActiveCustomModel(state);
  if (!custom || !custom.webSearch) return false;
  if (effectiveProtocol(custom) !== 'responses') return false;
  return state.customModel.modelToggles[custom.id]?.webSearch !== false;
}

/** 当前自定义模型生效的上下文窗口。没选自定义模型或没配可选项时为 undefined。 */
export function selectActiveContextWindow(state: RootState): number | undefined {
  const custom = findActiveCustomModel(state);
  if (!custom) return undefined;
  return resolveContextWindow(custom.contextWindows, state.customModel.contextChoice[custom.id]);
}

/** 自定义模型直连云端，不依赖本机 Ollama 是否在线；使用 Ollama 时还需有可用模型。 */
export function selectBackendReady(state: RootState): boolean {
  if (findActiveCustomModel(state)) return true;
  const { ollamaIsRunning, modelsStatus, listedModels, ollamaModelParams } = state.ollama;
  if (!ollamaIsRunning || modelsStatus === 'error') return false;
  if (modelsStatus === 'ready' && listedModels.length === 0) return false;
  return Boolean(ollamaModelParams.model);
}
