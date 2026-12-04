import { findActiveCustomModel, selectActiveContextWindow } from '../models/selection';

import type { RootState } from '../store';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 上下文长度按 token 计。0、负数和非数字都当成没上报。 */
function positiveTokens(value: unknown): number | undefined {
  const parsed =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.floor(parsed);
}

/** `/api/tags` 的 details.context_length，是模型架构上的窗口，单位是 token。 */
export function readDetailsContextLength(details: unknown): number | undefined {
  if (!isRecord(details)) return undefined;
  return positiveTokens(details.context_length);
}

/** Modelfile 里的 num_ctx。同一段里出现多次时，后面的覆盖前面的。 */
export function readParameterNumCtx(parameters: unknown): number | undefined {
  if (typeof parameters !== 'string' || !parameters) return undefined;
  let found: number | undefined;
  for (const match of parameters.matchAll(/(?:^|\n)\s*num_ctx\s+(\d+)/g)) {
    const tokens = positiveTokens(Number(match[1]));
    if (tokens) found = tokens;
  }
  return found;
}

/**
 * `/api/show` 里能用作窗口的上限。
 * model_info 的 *.context_length 是模型原生窗口（token）。
 * parameters 里常年写着旧默认值 num_ctx 2048，它比原生窗口小时不能拿来当上限；
 * 用户在 Modelfile 里把 num_ctx 调得更大时，取两者中较大的那个。
 */
export function readShowContextLength(data: unknown): number | undefined {
  if (!isRecord(data)) return undefined;
  let native = 0;
  if (isRecord(data.model_info)) {
    for (const [key, value] of Object.entries(data.model_info)) {
      if (key !== 'context_length' && !key.endsWith('.context_length')) continue;
      const tokens = positiveTokens(value);
      if (tokens && tokens > native) native = tokens;
    }
  }
  const fromFile = readParameterNumCtx(data.parameters) ?? 0;
  const limit = Math.max(native, fromFile);
  return limit > 0 ? limit : undefined;
}

/**
 * 当前模型的上下文窗口，单位是 token。
 * 自定义模型没声明时返回 null，界面就不提示。
 * Ollama 以用户在设置里填的 num_ctx 为准；没填时用模型上报的窗口。
 * 不再把旧的 2048 默认值当成上限，否则长文章会被误判为超出窗口。
 */
export function selectContextLimit(state: RootState): number | null {
  const custom = findActiveCustomModel(state);
  if (custom) return selectActiveContextWindow(state) ?? null;
  const chosen = positiveTokens(state.ollama.ollamaModelParams.options?.num_ctx);
  if (chosen) return chosen;
  const name = state.ollama.ollamaModelParams.model;
  const listed = state.ollama.listedModels.find((item) => item.name === name);
  return listed?.contextLength ?? null;
}
