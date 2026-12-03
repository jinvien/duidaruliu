export { default as ChatRoot } from './shell/ChatRoot';
export { default as store } from './store';
export { OPEN_SETTINGS_EVENT } from './shell/types';
export { mcpPageOwnsRuntime } from './mcp/page';
export { MCP_RUNTIME_PUSH, MCP_RUNTIME_QUERY } from './mcp/bridge';
export { getMcpRuntime, subscribeMcpRuntime } from './mcp/session';
export { installChatHost, setServiceFetch } from './host';

export { PageCaptureError } from './page/types';

export type { PageSnapshot, PageRef } from './page/types';
export type {
  ChatHost,
  HostCommand,
  PageRequest,
  KeyValueStorage,
  SettingTab,
  StorageArea,
  StorageChange,
  StorageItems,
} from './host';
