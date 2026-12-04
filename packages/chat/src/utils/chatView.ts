import type { Message, MessageUsage } from '../store/chatSlice';

import type { WebSearchStep } from '../agent/custom/webSearch';

/** 回答之前的过程：思考、联网搜索、工具调用。界面上连续的几步收进同一个工作条。 */
export type WorkStep =
  | { type: 'thinking'; text: string }
  | { type: 'search'; searches: WebSearchStep[] }
  | {
      type: 'tool';
      name: string;
      content: string;
      isError?: boolean;
      pending?: boolean;
      serverName?: string;
      /** 等用户确认。单独展开，不收进可折叠的步骤。 */
      confirm?: boolean;
    };

export type AssistantPart = { type: 'text'; text: string } | { type: 'work'; steps: WorkStep[] };

export type ChatBlock =
  | { kind: 'message'; message: Message; index: number }
  | {
      kind: 'assistant';
      model: string;
      parts: AssistantPart[];
      copyText: string;
      lastIndex: number;
      /** 这一块里每次模型调用的用量，按调用顺序。 */
      usages: MessageUsage[];
      /** 这一块第一条助手消息的时间，即回答开始的时间。 */
      createdAt: number;
    };

/** Pi 默认模型 id 是 unknown。它不是 Ollama 模型，历史标签和重新打开会话都要跳过。 */
export function answerModelName(model?: string): string {
  const value = model?.trim() ?? '';
  return value && value !== 'unknown' ? value : '';
}

function usableModel(model: string | undefined, fallback: string): string {
  return answerModelName(model) || (fallback === 'unknown' ? '' : fallback);
}

/** 从后往前找一条真正的助手模型。跟进消息上的 unknown 不能盖住前面的模型名，也不能当标签。 */
export function lastAnswerModel(messages: readonly Message[], lastModel?: string): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role !== 'assistant') continue;
    const name = answerModelName(message.model);
    if (name) return name;
  }
  return answerModelName(lastModel);
}

/** 展示名优先。没有标题时去掉 mcp__服务器__ 前缀，不再把 unknown 或整段协议名直接给用户。 */
export function readableToolName(displayName?: string, toolName?: string): string {
  const display = displayName?.trim();
  const raw = toolName?.trim();
  if (display && display !== 'unknown' && !display.includes('mcp__')) {
    if (/[_-]/.test(display) && display === display.toLowerCase())
      return prettifyToolSegment(display);
    return display;
  }
  const source = raw && raw !== 'unknown' ? raw : display;
  if (!source || source === 'unknown') return '';
  return prettifyToolSegment(source);
}

function prettifyToolSegment(name: string): string {
  const parts = name.split('__').filter((part) => part.length > 0);
  const segment =
    parts[0] === 'mcp' && parts.length >= 3 ? parts.slice(2).join(' ') : parts.join(' ');
  const words = segment.replace(/[_-]+/g, ' ').trim();
  if (!words) return '';
  return words.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

const THINK_TAG = /<think>([\s\S]*?)(?:<\/think>|$)/g;

/**
 * 部分本地模型把思考写在正文的 `<think>` 里，有的只输出闭合标签。
 * 拆出来和思考字段走同一个工作条，复制时也不会带上。
 */
export function splitThinkTags(content: string): { thinking: string; text: string } {
  if (!content.includes('<think>')) {
    const close = content.indexOf('</think>');
    if (close < 0) return { thinking: '', text: content };
    return {
      thinking: content.slice(0, close).trim(),
      text: content.slice(close + '</think>'.length).replace(/^\s+/, ''),
    };
  }
  const thoughts: string[] = [];
  const text = content.replace(THINK_TAG, (_, thought: string) => {
    thoughts.push(thought.trim());
    return '';
  });
  return { thinking: thoughts.filter(Boolean).join('\n\n'), text: text.replace(/^\s+/, '') };
}

/** 正在执行的工具还没有结果消息，先接在最后一个工作条后面。 */
export function withPendingTool(
  parts: readonly AssistantPart[],
  tool: { name: string; content: string; serverName?: string; confirm?: boolean } | null
): AssistantPart[] {
  if (!tool) return [...parts];
  const step: WorkStep = {
    type: 'tool',
    name: tool.name,
    content: tool.content,
    pending: !tool.confirm,
    ...(tool.serverName ? { serverName: tool.serverName } : {}),
    ...(tool.confirm ? { confirm: true } : {}),
  };
  const last = parts.at(-1);
  if (last?.type === 'work') {
    return [...parts.slice(0, -1), { type: 'work', steps: [...last.steps, step] }];
  }
  return [...parts, { type: 'work', steps: [step] }];
}

/**
 * 同一轮用户提问后的助手正文、工具结果和后续正文在界面上合成一块。
 * Redux 仍按条保存，避免跟进正文丢失。
 */
export function groupChatBlocks(messages: readonly Message[], selectedModel = ''): ChatBlock[] {
  const blocks: ChatBlock[] = [];
  let index = 0;
  while (index < messages.length) {
    const message = messages[index];
    if (!message || message.role !== 'assistant') {
      if (message) blocks.push({ kind: 'message', message, index });
      index += 1;
      continue;
    }
    const grouped = [message];
    let next = index + 1;
    while (
      next < messages.length &&
      (messages[next]?.role === 'assistant' || messages[next]?.role === 'tool')
    ) {
      grouped.push(messages[next] as Message);
      next += 1;
    }
    blocks.push(toAssistantBlock(grouped, next - 1, selectedModel));
    index = next;
  }
  return blocks;
}

function toAssistantBlock(
  messages: Message[],
  lastIndex: number,
  selectedModel: string
): Extract<ChatBlock, { kind: 'assistant' }> {
  const model = usableModel(
    messages.find((message) => message.role === 'assistant' && usableModel(message.model, ''))
      ?.model,
    selectedModel
  );
  const parts: AssistantPart[] = [];
  const answers: string[] = [];
  const usages: MessageUsage[] = [];
  const createdAt = messages[0]?.createdAt ?? 0;
  const pushStep = (step: WorkStep) => {
    const last = parts.at(-1);
    if (last?.type === 'work') last.steps.push(step);
    else parts.push({ type: 'work', steps: [step] });
  };
  for (const message of messages) {
    if (message.role === 'assistant') {
      if (message.usage) usages.push(message.usage);
      const inline = splitThinkTags(message.content);
      const thinking = [message.thinking?.trim(), inline.thinking].filter(Boolean).join('\n\n');
      if (thinking) pushStep({ type: 'thinking', text: thinking });
      if (message.searches?.length) pushStep({ type: 'search', searches: message.searches });
      if (inline.text.trim()) {
        parts.push({ type: 'text', text: inline.text });
        answers.push(inline.text.trim());
      }
      continue;
    }
    pushStep({
      type: 'tool',
      name: readableToolName(message.toolDisplayName, message.toolName),
      content: message.content,
      ...(message.isError ? { isError: true } : {}),
    });
  }
  return {
    kind: 'assistant',
    model,
    parts,
    copyText: answers.join('\n\n'),
    lastIndex,
    usages,
    createdAt,
  };
}
