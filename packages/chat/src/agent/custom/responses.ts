import {
  imageUrl,
  isOfficialOpenAi,
  systemText,
  thinkingMode,
  type CustomStreamRequest,
  type NeutralMessage,
  type NeutralTool,
} from './neutral';
import { obj, parseEventData, str, usageNumber, type ChunkSink } from './core';

import type { WebSearchHit, WebSearchStep } from './webSearch';
import type { SseEvent } from '../../utils/sseFetch';

const MAX_SEARCH_RESULTS = 8;

function inputItems(messages: readonly NeutralMessage[]): Record<string, unknown>[] {
  const items: Record<string, unknown>[] = [];
  for (const message of messages) {
    // system 统一进 instructions。
    if (message.role === 'system') continue;

    if (message.role === 'user') {
      items.push({
        role: 'user',
        content: [
          ...(message.text || !message.images.length
            ? [{ type: 'input_text', text: message.text }]
            : []),
          ...message.images.map((image) => ({ type: 'input_image', image_url: imageUrl(image) })),
        ],
      });
      continue;
    }

    if (message.role === 'assistant') {
      if (message.text) {
        items.push({ role: 'assistant', content: [{ type: 'output_text', text: message.text }] });
      }
      for (const call of message.toolCalls) {
        items.push({
          type: 'function_call',
          call_id: call.id,
          name: call.name,
          arguments: JSON.stringify(call.arguments ?? {}),
        });
      }
      continue;
    }

    items.push({ type: 'function_call_output', call_id: message.callId, output: message.text });
  }
  return items;
}

export function buildResponsesBody(
  messages: readonly NeutralMessage[],
  tools: readonly NeutralTool[],
  request: CustomStreamRequest
): Record<string, unknown> {
  const { model } = request;
  const body: Record<string, unknown> = {
    model: model.model,
    input: inputItems(messages),
    stream: true,
  };
  const instructions = systemText(messages);
  if (instructions) body.instructions = instructions;
  if (request.temperature !== undefined) body.temperature = request.temperature;
  if (model.maxOutputTokens) body.max_output_tokens = model.maxOutputTokens;
  const thinking = thinkingMode(request);
  if (thinking === 'on') body.reasoning = { effort: 'high' };
  // 混元的关闭值是 no_think，OpenAI 官方是 none。
  else if (thinking === 'off') {
    body.reasoning = { effort: isOfficialOpenAi(model.url) ? 'none' : 'no_think' };
  }
  if (model.sessionHeaders && request.tracking) body.prompt_cache_key = request.tracking.sessionId;
  // 联网是聊天里的动态开关：服务声明支持、且这次没关，才带内置 web_search。
  const webSearchOn = model.webSearch && request.webSearchEnabled !== false;
  const declared = [
    ...tools.map((tool) => ({
      type: 'function',
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    })),
    // 混元在服务端执行 web_search，不需要客户端回填结果。
    ...(webSearchOn ? [{ type: 'web_search' }] : []),
  ];
  if (declared.length) body.tools = declared;
  if (webSearchOn) body.include = ['web_search_call.results'];
  return body;
}

function textList(value: unknown): string[] {
  const raw = typeof value === 'string' ? [value] : Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const items: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const text = item.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    items.push(text);
  }
  return items;
}

function searchHits(value: unknown): WebSearchHit[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const hits: WebSearchHit[] = [];
  for (const item of value) {
    const row = obj(item);
    const url = str(row?.url)?.trim();
    if (!url) continue;
    const title = str(row?.title)?.trim() || url;
    const siteName = str(row?.site_name)?.trim();
    hits.push(siteName ? { title, url, siteName } : { title, url });
    if (hits.length >= MAX_SEARCH_RESULTS) break;
  }
  return hits.length ? hits : undefined;
}

function webSearchStep(id: string, item: Record<string, unknown>, done: boolean): WebSearchStep {
  const action = obj(item.action);
  const kind = str(action?.type);
  const query = textList(action?.query);
  const queries = textList(action?.queries).filter((item) => !query.includes(item));
  const joined = [...query, ...queries].join(' / ');
  const urls = textList(action?.url);
  const goal = str(action?.goal)?.trim();
  const results = searchHits(item.results);
  const step: WebSearchStep = {
    id,
    status: done || str(item.status) === 'completed' ? 'done' : 'running',
  };
  if (kind === 'search' || kind === 'visit') step.action = kind;
  if (joined) step.query = joined;
  if (urls.length) step.urls = urls;
  if (goal) step.goal = goal;
  if (results) step.results = results;
  return step;
}

function emitWebSearch(data: Record<string, unknown>, sink: ChunkSink, done: boolean) {
  const item = obj(data.item);
  const named = item?.type === 'web_search_call' ? item : undefined;
  const inline = (str(data.type) ?? '').startsWith('response.web_search_call.');
  if (!named && !inline) return;
  const body = named ?? data;
  const id =
    str(named?.id) ||
    str(data.item_id) ||
    (typeof data.output_index === 'number' ? `o${data.output_index}` : '') ||
    'web-search';
  sink.webSearch?.(webSearchStep(id, body, done));
}

function emitCompletedSearches(data: Record<string, unknown>, sink: ChunkSink) {
  const output = obj(data.response)?.output;
  if (!Array.isArray(output)) return;
  output.forEach((entry, index) => {
    const item = obj(entry);
    if (item?.type !== 'web_search_call') return;
    sink.webSearch?.(webSearchStep(str(item.id) || `o${index}`, item, true));
  });
}

function callKey(data: Record<string, unknown>, item?: Record<string, unknown>): string {
  if (typeof data.output_index === 'number') return `o${data.output_index}`;
  return `id${str(data.item_id) ?? str(item?.id) ?? ''}`;
}

function failureMessage(data: Record<string, unknown>): string {
  const response = obj(data.response);
  const error = obj(response?.error) ?? obj(data.error);
  return (
    str(error?.message)?.trim() ||
    str(data.message)?.trim() ||
    str(response?.status) ||
    'response failed'
  );
}

function reportUsage(data: Record<string, unknown>, sink: ChunkSink) {
  const usage = obj(obj(data.response)?.usage);
  if (!usage) return;
  sink.usage({
    input: usageNumber(usage.input_tokens),
    output: usageNumber(usage.output_tokens),
    cached: usageNumber(obj(usage.input_tokens_details)?.cached_tokens),
    total: usageNumber(usage.total_tokens),
  });
}

export function handleResponsesEvent(event: SseEvent, sink: ChunkSink): void {
  if (event.data.trim() === '[DONE]') {
    sink.finish();
    return;
  }
  const data = parseEventData(event);
  if (!data) return;
  const type = str(data.type) || event.event;

  switch (type) {
    case 'response.output_text.delta': {
      const delta = str(data.delta);
      if (delta) sink.text(delta);
      return;
    }
    case 'response.reasoning_summary_text.delta':
    case 'response.reasoning_text.delta': {
      const delta = str(data.delta);
      if (delta) sink.thinking(delta);
      return;
    }
    case 'response.output_item.added': {
      const item = obj(data.item);
      if (item?.type === 'web_search_call') {
        emitWebSearch(data, sink, false);
        return;
      }
      if (item?.type !== 'function_call') return;
      const key = callKey(data, item);
      sink.toolStart(key, { id: str(item.call_id) || str(item.id), name: str(item.name) });
      const args = str(item.arguments);
      if (args) sink.toolArgsDelta(key, args);
      return;
    }
    case 'response.function_call_arguments.delta': {
      const delta = str(data.delta);
      if (delta) sink.toolArgsDelta(callKey(data), delta);
      return;
    }
    case 'response.function_call_arguments.done': {
      const key = callKey(data);
      sink.toolArgsFull(key, data.arguments);
      return;
    }
    case 'response.web_search_call.in_progress':
    case 'response.web_search_call.searching':
    case 'response.web_search_call.completed':
      emitWebSearch(data, sink, type.endsWith('.completed'));
      return;
    case 'response.output_item.done': {
      const item = obj(data.item);
      if (item?.type === 'web_search_call') {
        emitWebSearch(data, sink, true);
        return;
      }
      if (item?.type !== 'function_call') return;
      const key = callKey(data, item);
      // 个别实现不发 added，直接在 done 里给完整调用。
      sink.toolStart(key, { id: str(item.call_id) || str(item.id), name: str(item.name) });
      sink.toolArgsFull(key, item.arguments);
      sink.toolEnd(key);
      return;
    }
    case 'response.incomplete': {
      emitCompletedSearches(data, sink);
      const reason = str(obj(obj(data.response)?.incomplete_details)?.reason);
      sink.stopReason(reason === 'max_output_tokens' ? 'length' : 'stop');
      reportUsage(data, sink);
      sink.finish();
      return;
    }
    case 'response.completed':
      emitCompletedSearches(data, sink);
      sink.stopReason('stop');
      reportUsage(data, sink);
      sink.finish();
      return;
    case 'response.failed':
    case 'error':
      sink.fail(new Error(failureMessage(data)));
      return;
    default:
  }
}
