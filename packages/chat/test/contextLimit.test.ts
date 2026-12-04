import {
  readDetailsContextLength,
  readParameterNumCtx,
  readShowContextLength,
  selectContextLimit,
} from '../src/page/contextLimit.ts';

import type { RootState } from '../src/store/index.ts';

let failed = 0;

function equal(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    failed += 1;
    console.error(
      `FAIL ${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

function ollamaState(input: {
  model?: string;
  numCtx?: number;
  contextLength?: number;
}): RootState {
  const model = input.model ?? 'qwen2.5:7b';
  return {
    customModel: {
      services: [],
      activeId: null,
      modelToggles: {},
      contextChoice: {},
      loaded: true,
    },
    ollama: {
      ollamaModelParams: {
        model,
        ...(input.numCtx ? { options: { num_ctx: input.numCtx } } : {}),
      },
      listedModels: input.contextLength
        ? [
            {
              name: model,
              capabilities: [],
              capabilityState: 'known',
              contextLength: input.contextLength,
            },
          ]
        : [],
    },
  } as RootState;
}

const show = {
  parameters: 'temperature 0.7\nnum_ctx 2048\n',
  model_info: {
    'general.architecture': 'qwen2',
    'qwen2.context_length': 131072,
    'qwen2.embedding_length': 3584,
  },
};

equal(readShowContextLength(show), 131072, 'stale num_ctx 2048 does not shrink the native window');
equal(
  readShowContextLength({
    parameters: 'num_ctx 32768',
    model_info: { 'llama.context_length': 8192 },
  }),
  32768,
  'a larger modelfile num_ctx raises the window'
);
equal(
  readShowContextLength({ parameters: 'num_ctx 8192' }),
  8192,
  'parameters alone are used when model_info is missing'
);
equal(
  readShowContextLength({ model_info: { 'gemma3.context_length': 32768.8 } }),
  32768,
  'context length is tokens, fractional values floor'
);
equal(
  readShowContextLength({ model_info: { 'llama.block_count': 32 } }),
  undefined,
  'other fields are ignored'
);
equal(readShowContextLength(null), undefined, 'missing show payload has no window');
equal(readParameterNumCtx('num_ctx 2048\nnum_ctx 65536'), 65536, 'the later num_ctx wins');
equal(readDetailsContextLength({ context_length: '131072' }), 131072, 'tags details are tokens');
equal(readDetailsContextLength({ context_length: 0 }), undefined, 'zero is not a window');

equal(
  selectContextLimit(ollamaState({ contextLength: 131072 })),
  131072,
  'ollama uses the reported window instead of 2048'
);
equal(
  selectContextLimit(ollamaState({ contextLength: 131072, numCtx: 8192 })),
  8192,
  'a num_ctx filled in settings overrides the model window'
);
equal(selectContextLimit(ollamaState({})), null, 'an unknown window does not fall back to 2048');

if (failed) throw new Error(`${failed} context limit check(s) failed`);
console.log('context limit fixtures passed');
