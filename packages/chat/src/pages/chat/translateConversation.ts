import { settleAgent } from '../../agent/runtime';
import { clearSessionToolAllows } from '../../mcp/approval';
import store from '../../store';
import { setMessages } from '../../store/chatSlice';
import { storeCurrentMessages } from '../../store/historySlice';

import type { AppDispatch } from '../../store';
import type { OllamaModelParams } from '../../hooks/useOllama';
import type { Message } from '../../store/chatSlice';

/**
 * 划词翻译会整段换成新的转录。本会话允许不能跟着带过去。
 */
export async function replaceConversationForTranslate(options: {
  dispatch: AppDispatch;
  messages: Message[];
  saveCurrent: boolean;
  send: (override?: OllamaModelParams) => Promise<void>;
  override?: OllamaModelParams;
  onReplaced?: () => void;
}) {
  await settleAgent();
  clearSessionToolAllows();
  if (options.saveCurrent) {
    await options.dispatch(storeCurrentMessages(store.getState().chat.messages));
  }
  options.dispatch(setMessages({ messages: options.messages }));
  options.onReplaced?.();
  await options.send(options.override);
}
