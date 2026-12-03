/// <reference lib="dom" />
import { createMemoryStorage, installChatHost } from '../src/host';

export {};

const browserWindow = globalThis.window ?? {
  matchMedia: () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }),
};
if (!globalThis.window) {
  Object.defineProperty(globalThis, 'window', { value: browserWindow, configurable: true });
}
if (typeof globalThis.window.matchMedia !== 'function') {
  Object.defineProperty(globalThis.window, 'matchMedia', {
    value: () =>
      ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList,
    configurable: true,
  });
}

Object.defineProperty(globalThis, 'chrome', {
  value: {
    storage: {
      sync: { get: async () => ({}), set: async () => {} },
      local: { get: async () => ({}), set: async () => {} },
    },
    runtime: { getURL: (path: string) => path },
  },
  configurable: true,
});

let failed = 0;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    failed += 1;
    console.error(`FAIL ${message}`);
  }
}

function equal(actual: unknown, expected: unknown, message: string) {
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
  );
}

async function main() {
  const storage = createMemoryStorage();
  installChatHost({ storage, openSettings() {} });

  // 旧版存储：只有被关掉思考的模型列表。其中一个模型已经不存在，迁移时要丢掉。
  await storage.set('local', {
    customServices: [
      {
        id: 's1',
        url: 'https://gateway.example.com/openapi/v2/responses',
        apiKey: '',
        models: ['m1'],
        tools: true,
        vision: false,
        thinking: true,
        webSearch: true,
        customProtocol: false,
        protocol: 'responses',
        sessionHeaders: false,
        contextWindows: [],
      },
    ],
    activeCustomModelId: 's1::m1',
    customThinkingOff: ['s1::m1', 's1::gone'],
  });

  const { default: store } = await import('../src/store/index.ts');
  const { initializeCustomModels, setCustomModelThinking, setCustomModelWebSearch } =
    await import('../src/store/customModelSlice.ts');
  const { selectThinkingEnabled, selectWebSearchEnabled } =
    await import('../src/models/selection.ts');

  await store.dispatch(initializeCustomModels());
  equal(
    store.getState().customModel.modelToggles,
    { 's1::m1': { thinking: false } },
    'legacy thinkingOff migrates to modelToggles, unknown models are dropped'
  );
  equal(
    (await storage.get('local', 'customModelToggles')).customModelToggles,
    { 's1::m1': { thinking: false } },
    'migrated toggles are written to the new storage key'
  );
  equal(selectThinkingEnabled(store.getState()), false, 'thinking stays off after migration');
  equal(
    selectWebSearchEnabled(store.getState()),
    true,
    'web search defaults on for a responses service'
  );

  // 聊天里关掉联网：按模型保存，和思考开关放在同一份结构里。
  await store.dispatch(setCustomModelWebSearch('s1::m1', false));
  equal(selectWebSearchEnabled(store.getState()), false, 'web search switch turns off');
  equal(
    (await storage.get('local', 'customModelToggles')).customModelToggles,
    { 's1::m1': { thinking: false, webSearch: false } },
    'both toggles live in one persisted record'
  );

  // 重新打开思考：字段删掉，不残留空对象。
  await store.dispatch(setCustomModelThinking('s1::m1', true));
  equal(selectThinkingEnabled(store.getState()), true, 'thinking switch turns back on');
  equal(
    (await storage.get('local', 'customModelToggles')).customModelToggles,
    { 's1::m1': { webSearch: false } },
    're-enabled thinking prunes its field'
  );

  // 不走 Responses 协议的模型：就算声明了联网，开关也一律视为关。
  const { saveCustomService, setActiveCustomModel } =
    await import('../src/store/customModelSlice.ts');
  await store.dispatch(
    saveCustomService({
      id: 's2',
      url: 'https://gateway.example.com/openapi/v1/chat/completions',
      apiKey: '',
      models: ['m2'],
      tools: false,
      vision: false,
      thinking: false,
      webSearch: true,
      customProtocol: false,
      protocol: 'chat_completions',
      sessionHeaders: false,
      contextWindows: [],
    })
  );
  await store.dispatch(setActiveCustomModel('s2::m2'));
  equal(
    selectWebSearchEnabled(store.getState()),
    false,
    'chat_completions protocol never reports web search on'
  );
  equal(
    selectThinkingEnabled(store.getState()),
    true,
    'thinking defaults on without a stored toggle'
  );

  // 不存在的模型：开关写入被忽略。
  await store.dispatch(setCustomModelThinking('nonexistent', false));
  equal(
    store.getState().customModel.modelToggles,
    { 's1::m1': { webSearch: false } },
    'toggles for unknown models are ignored'
  );

  if (failed) throw new Error(`${failed} assertion(s) failed`);
  console.log('model toggles fixtures passed');
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
  throw error;
});
