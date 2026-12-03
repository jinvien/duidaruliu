import { storageGet, storageSet } from '../host';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

import { normalizeStoredMcpServers, type McpServerRecord } from '../mcp/types';
import { normalizeApprovalMode, type ToolApprovalMode } from '../mcp/approval';

type McpState = {
  servers: McpServerRecord[];
  loaded: boolean;
  toolsEnabled: boolean;
  approvalMode: ToolApprovalMode;
};

const initialState: McpState = {
  servers: [],
  loaded: false,
  toolsEnabled: false,
  approvalMode: 'ask',
};

export const initializeMcp = createAsyncThunk('mcp/initialize', async () => {
  const stored = await storageGet('local', [
    'mcpServers',
    'mcpToolsEnabled',
    'mcpToolApprovalMode',
  ]);
  return {
    servers: normalizeStoredMcpServers(stored.mcpServers),
    toolsEnabled: stored.mcpToolsEnabled === true,
    approvalMode: normalizeApprovalMode(stored.mcpToolApprovalMode),
  };
});

const mcpSlice = createSlice({
  name: 'mcp',
  initialState,
  reducers: {
    setMcpServers(state, action: PayloadAction<McpServerRecord[]>) {
      state.servers = action.payload;
      state.loaded = true;
    },
    setMcpToolsEnabled(state, action: PayloadAction<boolean>) {
      state.toolsEnabled = action.payload;
    },
    setToolApprovalMode(state, action: PayloadAction<ToolApprovalMode>) {
      state.approvalMode = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(initializeMcp.fulfilled, (state, action) => {
      state.servers = action.payload.servers;
      state.toolsEnabled = action.payload.toolsEnabled;
      state.approvalMode = action.payload.approvalMode;
      state.loaded = true;
    });
  },
});

export const { setMcpServers, setMcpToolsEnabled, setToolApprovalMode } = mcpSlice.actions;

/** 开关的改动要落到存储里，设置页和其它侧栏靠存储变更同步。 */
export function saveMcpToolsEnabled(enabled: boolean) {
  void storageSet('local', { mcpToolsEnabled: enabled });
  return setMcpToolsEnabled(enabled);
}

export function saveToolApprovalMode(mode: ToolApprovalMode) {
  void storageSet('local', { mcpToolApprovalMode: mode });
  return setToolApprovalMode(mode);
}

export function saveMcpServers(servers: McpServerRecord[]) {
  void storageSet('local', { mcpServers: servers });
  return setMcpServers(servers);
}

export default mcpSlice;
