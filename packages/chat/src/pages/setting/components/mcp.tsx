import { useEffect, useRef, useState } from 'react';
import { Alert, Card, Collapsible, Switch, Textarea } from '@ddrl/ui';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { getChatHost } from '../../../host';
import { getMcpRuntime, subscribeMcpRuntime, type McpServerRuntime } from '../../../mcp/session';
import {
  parseMcpServersDocument,
  serversToMcpDocument,
  type McpConfigIssue,
} from '../../../mcp/jsonConfig';
import { summarizeSavedServer, type SavedServerStatus } from '../../../mcp/serverSummary';
import { MCP_MODEL_TOOL_CAP } from '../../../mcp/tools';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import { saveMcpServers, saveMcpToolsEnabled } from '../../../store/mcpSlice';
import { EmptyRow, Group, Row } from './list';

const STATUS_DOT: Partial<Record<SavedServerStatus, string>> = {
  connected: 'bg-success',
  connecting: 'bg-warning animate-pulse',
  auth: 'bg-warning',
  error: 'bg-destructive',
};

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
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'invalid'>('idle');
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

  const toggleServer = (name: string, enabled: boolean) => {
    dispatch(
      saveMcpServers(
        servers.map((server) => (server.name === name ? { ...server, enabled } : server))
      )
    );
  };

  const save = () => {
    const parsed = parseMcpServersDocument(text);
    if (!parsed.ok) {
      setIssues(parsed.issues);
      setSaveState('invalid');
      return;
    }
    dispatch(saveMcpServers(parsed.servers));
    dirty.current = false;
    setText(serversToMcpDocument(parsed.servers));
    setIssues([]);
    setSaveState('saved');
  };

  const statusLabel = (status: SavedServerStatus, detail?: string) => {
    if (status === 'disabled') return t('mcpSetting.statusDisabled');
    if (status === 'connecting') return t('mcpSetting.statusConnecting');
    if (status === 'connected') return t('mcpSetting.statusConnected');
    if (status === 'auth') return t('mcpSetting.authRequired');
    if (status === 'stdio') return t('mcpSetting.stdioOnly');
    if (status === 'error')
      return detail ? t('mcpSetting.statusErrorDetail', { detail }) : t('mcpSetting.statusError');
    return t('mcpSetting.statusIdle');
  };

  const connectedToolCount = runtime.reduce(
    (count, server) => (server.status === 'connected' ? count + server.tools.length : count),
    0
  );

  return (
    <div className="space-y-5">
      <Group note={t('mcpSetting.toolsEnabledExtra')}>
        <Row label={t('mcpSetting.toolsEnabled')}>
          <Switch
            aria-label={t('mcpSetting.toolsEnabled')}
            checked={toolsEnabled}
            onCheckedChange={(checked) => dispatch(saveMcpToolsEnabled(checked))}
          />
        </Row>
      </Group>

      <Group label={t('mcpSetting.savedServers')} note={t('mcpSetting.connectionIsNotChat')}>
        {!loaded ? <EmptyRow>{t('mcpSetting.loading')}</EmptyRow> : null}
        {loaded && servers.length === 0 ? <EmptyRow>{t('mcpSetting.noServers')}</EmptyRow> : null}
        {servers.map((server) => {
          const current = runtime.find((item) => item.name === server.name);
          const summary = summarizeSavedServer(server, current);
          const tools = summary.status === 'connected' ? (current?.tools ?? []) : [];
          return (
            <div key={server.name} className="relative border-b border-line px-3 last:border-0">
              <Collapsible
                triggerClassName="-mx-3 h-12 w-[calc(100%+1.5rem)] rounded-none py-0 pr-16 pl-3"
                title={
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`size-2 shrink-0 rounded-full ${STATUS_DOT[summary.status] ?? 'bg-foreground/25'}`}
                    />
                    <span className="truncate text-body">{server.name}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      {summary.status === 'connected'
                        ? t('mcpSetting.toolCount', { count: summary.toolCount })
                        : summary.status === 'disabled'
                          ? null
                          : statusLabel(summary.status)}
                    </span>
                  </span>
                }
              >
                <div className="pr-1 pb-2">
                  {summary.status === 'connected' ? (
                    tools.length ? (
                      tools.map((tool) => (
                        <div key={tool.name} className="py-1">
                          <div className="text-sm">{tool.name}</div>
                          {tool.description ? (
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {tool.description}
                            </p>
                          ) : null}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">{t('mcpSetting.noTools')}</p>
                    )
                  ) : (
                    <p className="text-xs">{statusLabel(summary.status, summary.detail)}</p>
                  )}
                </div>
              </Collapsible>
              <div className="absolute top-0 right-3 flex h-12 items-center">
                <Switch
                  aria-label={t('mcpSetting.serverToggle', { name: server.name })}
                  checked={server.enabled}
                  onCheckedChange={(checked) => toggleServer(server.name, checked)}
                />
              </div>
            </div>
          );
        })}
      </Group>
      {connectedToolCount > MCP_MODEL_TOOL_CAP ? (
        <Alert tone="warning">{t('mcpSetting.toolCap', { count: MCP_MODEL_TOOL_CAP })}</Alert>
      ) : null}

      <Group
        label={t('mcpSetting.jsonLabel')}
        action={
          saveState === 'saved' ? (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Check className="size-3.5" />
              {t('mcpSetting.jsonSavedShort')}
            </span>
          ) : saveState === 'invalid' ? (
            <span className="text-xs text-destructive">{t('mcpSetting.jsonUnsaved')}</span>
          ) : null
        }
        note={`${t('formAction.autoSaveHint')} · ${t('mcpSetting.storageNotice')}`}
      >
        <Textarea
          className="min-h-56 rounded-none border-0 bg-transparent font-mono text-xs leading-relaxed focus-visible:ring-0"
          value={text}
          spellCheck={false}
          rows={12}
          disabled={!loaded}
          onChange={(event) => {
            dirty.current = true;
            setSaveState('idle');
            setText(event.target.value);
          }}
          onBlur={() => {
            if (dirty.current) void save();
          }}
        />
      </Group>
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

      <Card className="overflow-hidden px-3">
        <Collapsible
          triggerClassName="-mx-3 w-[calc(100%+1.5rem)] rounded-none px-3"
          title={<span className="text-body">{t('mcpSetting.helpTitle')}</span>}
        >
          <div className="pb-3">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('mcpSetting.jsonHelp')}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {t('mcpSetting.jsonExamples')}
            </p>
          </div>
        </Collapsible>
      </Card>
    </div>
  );
};

export default McpSetting;
