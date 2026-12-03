import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { storageGet, storageSet } from '../host';
import {
  expandCustomServices,
  normalizeStoredCustomServices,
  type CustomService,
} from '../models/customModel';

import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import type { RootState } from './index';

/** 每个模型可独立开关的能力。字段缺省即「开启」。 */
export type ModelToggles = {
  thinking?: boolean;
  webSearch?: boolean;
};

/** key 是展开后的模型 id（serviceId::model）。 */
export type ModelTogglesMap = Record<string, ModelToggles>;

export type CustomModelState = {
  services: CustomService[];
  /** 当前选中的自定义模型（服务 id + 模型名）。为 null 时使用 Ollama。 */
  activeId: string | null;
  /** 聊天里按模型开关的能力（思考、联网）。缺省一律按开启处理。 */
  modelToggles: ModelTogglesMap;
  /** 每个模型选中的上下文窗口。没选过、或选的值已不在可选项里，按最大一档处理。 */
  contextChoice: Record<string, number>;
  loaded: boolean;
};

type AppThunk = ThunkAction<Promise<void>, RootState, unknown, UnknownAction>;

const initialState: CustomModelState = {
  services: [],
  activeId: null,
  modelToggles: {},
  contextChoice: {},
  loaded: false,
};

// 含 API Key，只放 local，不进会随账号同步的 sync。
export const CUSTOM_SERVICES_STORAGE_KEY = 'customServices';
export const ACTIVE_CUSTOM_MODEL_STORAGE_KEY = 'activeCustomModelId';
export const MODEL_TOGGLES_STORAGE_KEY = 'customModelToggles';
export const CONTEXT_CHOICE_STORAGE_KEY = 'customContextChoice';
/** 旧版本只有思考开关，读出来迁移成 modelToggles，之后不再写它。 */
export const LEGACY_THINKING_OFF_STORAGE_KEY = 'customThinkingOff';

function hasModel(services: CustomService[], id: unknown): id is string {
  return typeof id === 'string' && expandCustomServices(services).some((model) => model.id === id);
}

function readActiveId(raw: unknown, services: CustomService[]): string | null {
  return hasModel(services, raw) ? raw : null;
}

function normalizeTogglesMap(raw: unknown, services: CustomService[]): ModelTogglesMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const ids = new Set(expandCustomServices(services).map((model) => model.id));
  const result: ModelTogglesMap = {};
  for (const [id, value] of Object.entries(raw)) {
    if (!ids.has(id) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const toggles: ModelToggles = {};
    if ((value as Record<string, unknown>).thinking === false) toggles.thinking = false;
    if ((value as Record<string, unknown>).webSearch === false) toggles.webSearch = false;
    if (Object.keys(toggles).length) result[id] = toggles;
  }
  return result;
}

/** 存储里读出来的值不可信。只留还存在的模型，去掉非法字段。 */
function readModelToggles(
  raw: unknown,
  services: CustomService[],
  legacyThinkingOff?: unknown
): ModelTogglesMap {
  const map = normalizeTogglesMap(raw, services);
  if (Object.keys(map).length || !Array.isArray(legacyThinkingOff)) return map;
  // 迁移旧格式：customThinkingOff 是被关掉思考的模型 id 列表。
  const ids = new Set(expandCustomServices(services).map((model) => model.id));
  const migrated: ModelTogglesMap = {};
  for (const id of legacyThinkingOff) {
    if (typeof id === 'string' && ids.has(id)) migrated[id] = { thinking: false };
  }
  return migrated;
}

/** 存储里读出来的值不可信。只留还存在的模型，且值必须是正整数。 */
function readContextChoice(raw: unknown, services: CustomService[]): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const ids = new Set(expandCustomServices(services).map((model) => model.id));
  const result: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (ids.has(id) && typeof value === 'number' && Number.isInteger(value) && value > 0) {
      result[id] = value;
    }
  }
  return result;
}

/** 把开关裁剪到还存在的模型上，编辑服务删掉模型后不残留。 */
function pruneToggles(state: CustomModelState) {
  state.modelToggles = readModelToggles(state.modelToggles, state.services);
  state.contextChoice = readContextChoice(state.contextChoice, state.services);
}

export const initializeCustomModels = createAsyncThunk('customModel/initialize', async () => {
  const stored = await storageGet('local', [
    CUSTOM_SERVICES_STORAGE_KEY,
    ACTIVE_CUSTOM_MODEL_STORAGE_KEY,
    MODEL_TOGGLES_STORAGE_KEY,
    CONTEXT_CHOICE_STORAGE_KEY,
    LEGACY_THINKING_OFF_STORAGE_KEY,
  ]);
  const services = normalizeStoredCustomServices(stored[CUSTOM_SERVICES_STORAGE_KEY]);
  const hasToggles = Boolean(stored[MODEL_TOGGLES_STORAGE_KEY]);
  const toggles = readModelToggles(
    stored[MODEL_TOGGLES_STORAGE_KEY],
    services,
    stored[LEGACY_THINKING_OFF_STORAGE_KEY]
  );
  // 首次读到旧格式时把迁移结果写进新 key，之后各文档只认新 key。
  if (!hasToggles && Array.isArray(stored[LEGACY_THINKING_OFF_STORAGE_KEY])) {
    await storageSet('local', { [MODEL_TOGGLES_STORAGE_KEY]: toggles });
  }
  return {
    services,
    activeId: readActiveId(stored[ACTIVE_CUSTOM_MODEL_STORAGE_KEY], services),
    modelToggles: toggles,
    contextChoice: readContextChoice(stored[CONTEXT_CHOICE_STORAGE_KEY], services),
  };
});

const customModelSlice = createSlice({
  name: 'customModel',
  initialState,
  reducers: {
    /** 来自存储订阅，不再回写，避免两个文档互相触发。 */
    hydrateCustomModels(
      state,
      action: PayloadAction<{
        services?: unknown;
        activeId?: unknown;
        modelToggles?: unknown;
        contextChoice?: unknown;
        hasServices: boolean;
        hasActive: boolean;
        hasToggles?: boolean;
        hasContextChoice?: boolean;
      }>
    ) {
      if (action.payload.hasServices) {
        state.services = normalizeStoredCustomServices(action.payload.services);
      }
      if (action.payload.hasActive) {
        state.activeId = readActiveId(action.payload.activeId, state.services);
      } else if (state.activeId && !hasModel(state.services, state.activeId)) {
        state.activeId = null;
      }
      state.modelToggles = readModelToggles(
        action.payload.hasToggles ? action.payload.modelToggles : state.modelToggles,
        state.services
      );
      state.contextChoice = readContextChoice(
        action.payload.hasContextChoice ? action.payload.contextChoice : state.contextChoice,
        state.services
      );
      state.loaded = true;
    },
    upsertCustomService(state, action: PayloadAction<CustomService>) {
      const index = state.services.findIndex((service) => service.id === action.payload.id);
      if (index === -1) state.services.push(action.payload);
      else state.services[index] = action.payload;
      // 编辑时可能删掉了当前选中的那个模型。
      if (state.activeId && !hasModel(state.services, state.activeId)) state.activeId = null;
      pruneToggles(state);
    },
    deleteCustomService(state, action: PayloadAction<string>) {
      state.services = state.services.filter((service) => service.id !== action.payload);
      if (state.activeId && !hasModel(state.services, state.activeId)) state.activeId = null;
      pruneToggles(state);
    },
    activateCustomModel(state, action: PayloadAction<string | null>) {
      state.activeId = hasModel(state.services, action.payload) ? action.payload : null;
    },
    setModelToggle(
      state,
      action: PayloadAction<{ id: string; key: keyof ModelToggles; enabled: boolean }>
    ) {
      const { id, key, enabled } = action.payload;
      if (!hasModel(state.services, id)) return;
      const current = { ...(state.modelToggles[id] ?? {}) };
      if (enabled) delete current[key];
      else current[key] = false;
      if (Object.keys(current).length) state.modelToggles[id] = current;
      else delete state.modelToggles[id];
    },
    changeContext(state, action: PayloadAction<{ id: string; tokens: number }>) {
      const { id, tokens } = action.payload;
      if (!hasModel(state.services, id)) return;
      state.contextChoice[id] = tokens;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(initializeCustomModels.fulfilled, (state, action) => {
      state.services = action.payload.services;
      state.activeId = action.payload.activeId;
      state.modelToggles = action.payload.modelToggles;
      state.contextChoice = action.payload.contextChoice;
      state.loaded = true;
    });
  },
});

const {
  upsertCustomService,
  deleteCustomService,
  activateCustomModel,
  setModelToggle,
  changeContext,
} = customModelSlice.actions;
export const { hydrateCustomModels } = customModelSlice.actions;

function persistServices(state: RootState) {
  return storageSet('local', { [CUSTOM_SERVICES_STORAGE_KEY]: state.customModel.services });
}

function persistActive(state: RootState) {
  return storageSet('local', { [ACTIVE_CUSTOM_MODEL_STORAGE_KEY]: state.customModel.activeId });
}

function persistToggles(state: RootState) {
  return storageSet('local', { [MODEL_TOGGLES_STORAGE_KEY]: state.customModel.modelToggles });
}

function persistContext(state: RootState) {
  return storageSet('local', { [CONTEXT_CHOICE_STORAGE_KEY]: state.customModel.contextChoice });
}

function contextChanged(before: Record<string, number>, after: Record<string, number>) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].some((key) => before[key] !== after[key]);
}

function togglesChanged(before: ModelTogglesMap, after: ModelTogglesMap) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].some((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

export const saveCustomService =
  (service: CustomService): AppThunk =>
  async (dispatch, getState) => {
    const before = getState().customModel;
    dispatch(upsertCustomService(service));
    const next = getState();
    await persistServices(next);
    if (before.activeId !== next.customModel.activeId) await persistActive(next);
    if (togglesChanged(before.modelToggles, next.customModel.modelToggles)) {
      await persistToggles(next);
    }
    if (contextChanged(before.contextChoice, next.customModel.contextChoice)) {
      await persistContext(next);
    }
  };

export const removeCustomService =
  (id: string): AppThunk =>
  async (dispatch, getState) => {
    const before = getState().customModel;
    dispatch(deleteCustomService(id));
    const next = getState();
    await persistServices(next);
    if (before.activeId !== next.customModel.activeId) await persistActive(next);
    if (togglesChanged(before.modelToggles, next.customModel.modelToggles)) {
      await persistToggles(next);
    }
    if (contextChanged(before.contextChoice, next.customModel.contextChoice)) {
      await persistContext(next);
    }
  };

/** 传 null 表示切回 Ollama。 */
export const setActiveCustomModel =
  (id: string | null): AppThunk =>
  async (dispatch, getState) => {
    if (getState().customModel.activeId === (id ?? null)) return;
    dispatch(activateCustomModel(id));
    await persistActive(getState());
  };

/** enabled 为 false 表示这个模型发请求时显式关闭思考。 */
export const setCustomModelThinking =
  (id: string, enabled: boolean): AppThunk =>
  async (dispatch, getState) => {
    const before = getState().customModel.modelToggles;
    dispatch(setModelToggle({ id, key: 'thinking', enabled }));
    const next = getState();
    if (togglesChanged(before, next.customModel.modelToggles)) await persistToggles(next);
  };

/** enabled 为 false 表示这次请求不带内置联网搜索。 */
export const setCustomModelWebSearch =
  (id: string, enabled: boolean): AppThunk =>
  async (dispatch, getState) => {
    const before = getState().customModel.modelToggles;
    dispatch(setModelToggle({ id, key: 'webSearch', enabled }));
    const next = getState();
    if (togglesChanged(before, next.customModel.modelToggles)) await persistToggles(next);
  };

/** 选择某个模型使用的上下文窗口。值应是该服务可选项之一，不在时读取侧会忽略。 */
export const setCustomModelContext =
  (id: string, tokens: number): AppThunk =>
  async (dispatch, getState) => {
    const before = getState().customModel.contextChoice;
    dispatch(changeContext({ id, tokens }));
    const next = getState();
    if (contextChanged(before, next.customModel.contextChoice)) await persistContext(next);
  };

export default customModelSlice;
