import { createSlice, PayloadAction, current } from '@reduxjs/toolkit';
import { storeCurrentMessagesFunc } from './historySlice';
import type { PageRef } from '../page/types';
import type { WebSearchStep } from '../agent/custom/webSearch';

// waiting 接口尚未响应 | outputting 流式输出中 | tool 工具执行中 | end 输出结束
export type ResponseStatus = 'waiting' | 'outputting' | 'tool' | 'end';

export type ToolCallRecord = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
};

export type RoleType = 'user' | 'assistant' | 'system' | 'tool';

/** 本地展示与历史用的图片。发给 Ollama 时去掉 data URL 前缀。 */
export type ChatImage = {
  dataUrl: string;
};

/** 一次模型调用的 token 用量。input 是输入总量，已包含命中缓存的 cached。 */
export type MessageUsage = {
  input: number;
  output: number;
  cached: number;
  total: number;
  /** 调用时模型的上下文窗口，没声明时没有这个字段。 */
  contextLimit?: number;
};

// 消息类型。content 保持字符串，旧历史没有 images 也能读。
export type Message = {
  role: RoleType;
  content: string;
  createdAt: number;
  model?: string;
  images?: ChatImage[];
  /** 用户引用的网页。正文只在发给模型时拼进去，气泡里只显示卡片。 */
  page?: PageRef;
  thinking?: string;
  /** 内置联网搜索的过程。服务端已执行完，历史里只留查询词和链接。 */
  searches?: WebSearchStep[];
  toolCalls?: ToolCallRecord[];
  /** 助手消息的 token 用量。旧历史和不返回统计的服务没有这个字段。 */
  usage?: MessageUsage;
  toolCallId?: string;
  toolName?: string;
  /** 气泡上的名字。回放仍用 toolName。 */
  toolDisplayName?: string;
  isError?: boolean;
};

export type PendingTool = {
  id: string;
  name: string;
  displayName?: string;
  argumentsText: string;
};

const initialState: {
  messages: Message[];
  responseStatus: ResponseStatus;
  pendingTool: PendingTool | null;
} = {
  messages: [],
  responseStatus: 'end',
  pendingTool: null,
};

const chatSlice = createSlice({
  name: 'messages',
  initialState,
  reducers: {
    setResponseStatus: (state, action: PayloadAction<ResponseStatus>) => {
      state.responseStatus = action.payload;
    },
    addMessage: (state, action: PayloadAction<Message>) => {
      state.messages.push(action.payload);
    },
    setMessages: (
      state,
      action: PayloadAction<{ messages: Message[]; isSaveCurrent?: boolean }>
    ) => {
      const { messages, isSaveCurrent } = action.payload;
      const currentMessages = current(state.messages);
      if (isSaveCurrent && currentMessages.length) {
        storeCurrentMessagesFunc(currentMessages);
      }
      state.messages = messages;
      state.pendingTool = null;
    },
    updateLastMessage: (state, action: PayloadAction<string>) => {
      const last = state.messages[state.messages.length - 1];
      // 进行中的回复被换成用户消息或清空后，不能把增量写进去。
      if (!last || last.role !== 'assistant') return;
      last.content = action.payload;
    },
    patchLastAssistant: (
      state,
      action: PayloadAction<{
        thinking?: string;
        toolCalls?: ToolCallRecord[];
        searches?: WebSearchStep[];
        usage?: MessageUsage;
      }>
    ) => {
      const last = state.messages[state.messages.length - 1];
      if (!last || last.role !== 'assistant') return;
      if (action.payload.thinking) last.thinking = action.payload.thinking;
      if (action.payload.toolCalls?.length) last.toolCalls = action.payload.toolCalls;
      if (action.payload.searches?.length) last.searches = action.payload.searches;
      if (action.payload.usage) last.usage = action.payload.usage;
    },
    setPendingTool: (state, action: PayloadAction<PendingTool | null>) => {
      state.pendingTool = action.payload;
    },
  },
});

export const {
  setMessages,
  addMessage,
  updateLastMessage,
  patchLastAssistant,
  setPendingTool,
  setResponseStatus,
} = chatSlice.actions;
export default chatSlice;
