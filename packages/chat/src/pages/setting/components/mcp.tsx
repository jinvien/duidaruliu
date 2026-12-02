import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Collapsible, Switch, Textarea, notify } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

import { getChatHost, storageSet } from '../../../host';
import { getMcpRuntime, subscribeMcpRuntime, type McpServerRuntime } from '../../../mcp/session';
import { parseMcpServersDocument, serversToMcpDocument, type McpConfigIssue } from '../../../mcp/jsonConfig';
import { summarizeSavedServer, type SavedServerStatus } from '../../../mcp/serverSummary';
import { MCP_MODEL_TOOL_CAP } from '../../../mcp/tools';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import { setMcpServers, setMcpToolsEnabled } from '../../../store/mcpSlice';

const ISSUE_KEY: Record<McpConfigIssue['code'], string> = {
  json: 'issueJson',
  shape: 'issueShape',
  name: 'issueName',
  stdio: 'issueStdio',
  sse: 'issueSse',
  oauth: 'issueOauth',
  unsupported: 'issueUnsupported',
  invalid: 'issueInvalid',
  duplicate: 'issueDuplicate',
};

const McpSetting: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const servers = useAppSelector((state) => state.mcp.servers);
  const loaded = useAppSelector((state) => state.mcp.loaded);
  const toolsEnabled = useAppSelector((state) => state.mcp.toolsEnabled);
  const [runtime, setRuntime] = useState<McpServerRuntime[]>([]);
  const [text, setText] = useState('');
  const [issues, setIssues] = useState<McpConfigIssue[]>([]);
  const dirty = useRef(false);
  const hydrated = useRef(false);

  useEffect(() => {
    if (!loaded) return;
    if (dirty.current && hydrated.current) return;
    setText(serversToMcpDocument(servers));
    hydrated.current = true;
  }, [loaded, servers]);

  useEffect(() => {
    const watch = getChatHost().watchMcpRuntime;
    if (watch) return watch((next) => setRuntime(next as McpServerRuntime[]));
    setRuntime(getMcpRuntime());
    return subscribeMcpRuntime(() => setRuntime(getMcpRuntime()));
  }, []);

  const save = async () => {
    const parsed = parseMcpServersDocument(text);
    if (!parsed.ok) {
      setIssues(parsed.issues);
      return;
    }
    await storageSet('local', { mcpServers: parsed.servers });
    dispatch(setMcpServers(parsed.servers));
    dirty.current = false;
    setText(serversToMcpDocument(parsed.servers));
    setIssues([]);
    notify.success(t('mcpSetting.jsonSaved'));
  };

  const statusLabel = (status: SavedServerStatus, detail?: string) => {
    if (status === 'disabled') return t('mcpSetting.statusDisabled');
    if (status === 'connecting') return t('mcpSetting.statusConnecting');
    if (status === 'connected') return t('mcpSetting.statusConnected');
    if (status === 'auth') return t('mcpSetting.authRequired');
    if (status === 'stdio') return t('mcpSetting.stdioOnly');
    if (status === 'error') return detail ? t('mcpSetting.statusErrorDetail', { detail }) : t('mcpSetting.statusError');
    return t('mcpSetting.statusIdle');
  };

  const connectedToolCount = runtime.reduce(
    (count, server) => (server.status === 'connected' ? count + server.tools.length : count),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-foreground/5 px-3 py-3">
        <div>
          <div className="text-sm font-medium">{t('mcpSetting.toolsEnabled')}</div>
          <p className="text-xs text-muted-foreground">{t('mcpSetting.toolsEnabledExtra')}</p>
        </div>
        <Switch
          checked={toolsEnabled}
          onCheckedChange={(checked) => {
            dispatch(setMcpToolsEnabled(checked));
            void storageSet('local', { mcpToolsEnabled: checked });
          }}
        />
      </div>
      <section className="space-y-2">
        <div className="text-sm font-medium">{t('mcpSetting.savedServers')}</div>
        <p className="text-xs text-muted-foreground">{t('mcpSetting.connectionIsNotChat')}</p>
        {!loaded ? <p className="text-xs text-muted-foreground">{t('mcpSetting.loading')}</p> : null}
        {loaded && servers.length === 0 ? <p className="text-xs text-muted-foreground">{t('mcpSetting.noServers')}</p> : null}
        {servers.map((server) => {
          const current = runtime.find((item) => item.name === server.name);
          const summary = summarizeSavedServer(server, current);
          const tools = summary.status === 'connected' ? (current?.tools ?? []) : [];
          return (
            <div key={server.name} className="rounded-2xl bg-foreground/5 px-2">
              <Collapsible
                title={
                  <span className="flex items-center gap-2">
                    <span>{server.name}</span>
                    <span className="text-xs text-muted-foreground">{statusLabel(summary.status)}</span>
                    {summary.status === 'connected' ? (
                      <span className="text-xs text-muted-foreground">
                        {t('mcpSetting.toolCount', { count: summary.toolCount })}
                      </span>
                    ) : null}
                  </span>
                }
              >
                {summary.status === 'connected' ? (
                  tools.length ? (
                    tools.map((tool) => (
                      <div key={tool.name} className="py-1">
                        <div className="text-sm">{tool.name}</div>
                        {tool.description ? <p className="line-clamp-2 text-xs text-muted-foreground">{tool.description}</p> : null}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">{t('mcpSetting.noTools')}</p>
                  )
                ) : (
                  <p className="text-xs">{statusLabel(summary.status, summary.detail)}</p>
                )}
              </Collapsible>
            </div>
          );
        })}
        {connectedToolCount > MCP_MODEL_TOOL_CAP ? (
          <Alert tone="warning">{t('mcpSetting.toolCap', { count: MCP_MODEL_TOOL_CAP })}</Alert>
        ) : null}
      </section>
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{t('mcpSetting.jsonLabel')}</span>
          <Button variant="prominent" size="sm" disabled={!loaded} onClick={() => void save()}>
            {t('formAction.save')}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t('mcpSetting.storageNotice')}</p>
        <Textarea
          className="font-mono text-xs"
          value={text}
          spellCheck={false}
          rows={12}
          disabled={!loaded}
          onChange={(event) => {
            dirty.current = true;
            setText(event.target.value);
          }}
        />
        {issues.length ? (
          <Alert tone="danger">
            <div>{t('mcpSetting.jsonRejected')}</div>
            <ul className="mt-1 list-disc pl-4">
              {issues.map((item, index) => (
                <li key={`${item.code}-${item.server ?? ''}-${index}`}>
                  {t(`mcpSetting.${ISSUE_KEY[item.code]}`, {
                    server: item.server ?? '',
                    detail: item.detail ?? '',
                  }).trim()}
                </li>
              ))}
            </ul>
          </Alert>
        ) : null}
      </section>
      <Collapsible title={t('mcpSetting.helpTitle')}>
        <p className="text-xs text-muted-foreground">{t('mcpSetting.jsonHelp')}</p>
        <p className="mt-2 text-xs text-muted-foreground">{t('mcpSetting.jsonExamples')}</p>
      </Collapsible>
    </div>
  );
};

export default McpSetting;
