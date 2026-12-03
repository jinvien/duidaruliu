import { mcpOriginRewriteDefault, normalizeStoredMcpServers, type McpServerRecord } from './types';
import { normalizeApprovalMode, type ToolApprovalMode } from './approval';

/** 设置页是另一个 sidepanel.html。只有聊天侧栏持有 MCP 连接和 Origin 规则。 */
export function mcpPageOwnsRuntime(appMode: string | null | undefined): boolean {
  return appMode !== 'setting';
}

type McpLocalChange = {
  servers?: McpServerRecord[];
  toolsEnabled?: boolean;
  approvalMode?: ToolApprovalMode;
};

/**
 * 设置页写入 local 存储区。聊天页只认 MCP 的几个键，不跟 sync 广播。
 * 返回 null 表示这次变更与 MCP 无关。
 */
export function readMcpLocalChange(
  area: string,
  changes: Record<string, { newValue?: unknown } | undefined> | null | undefined
): McpLocalChange | null {
  if (area !== 'local' || !changes) return null;
  const next: McpLocalChange = {};
  if (changes.mcpServers) next.servers = normalizeStoredMcpServers(changes.mcpServers.newValue);
  if (changes.mcpToolsEnabled) next.toolsEnabled = changes.mcpToolsEnabled.newValue === true;
  if (changes.mcpToolApprovalMode) {
    next.approvalMode = normalizeApprovalMode(changes.mcpToolApprovalMode.newValue);
  }
  return Object.keys(next).length ? next : null;
}

/** 没动过开关时，保存按地址决定是否重写 Origin，而不是一直留着新增时的 false。 */
export function rewriteOriginForSave(
  url: string,
  rewriteOrigin: boolean,
  touched: boolean
): boolean {
  if (touched) return rewriteOrigin;
  return mcpOriginRewriteDefault(url);
}
