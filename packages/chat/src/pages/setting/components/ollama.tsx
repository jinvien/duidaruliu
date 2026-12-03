import { useEffect, useState } from 'react';
import { Collapsible, ConfirmDialog, Input } from '@ddrl/ui';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { storageGet, storageSet } from '../../../host';
import { DEFAULT_OLLAMA_URL } from '../../../constants/command';
import type { OllamaModelParams } from '../../../hooks/useOllama';
import { ActionRow, Group } from './list';

type Params = Pick<OllamaModelParams, 'keep_alive' | 'options'>;
type ParamKey = 'keep_alive' | keyof NonNullable<OllamaModelParams['options']>;

const ADVANCED: ParamKey[] = [
  'top_k',
  'top_p',
  'min_p',
  'mirostat',
  'mirostat_eta',
  'mirostat_tau',
  'repeat_last_n',
  'repeat_penalty',
  'seed',
];

const URL_PATTERN = /^https?:\/\/\S+$/i;

function readParam(params: Params, key: ParamKey): string {
  const value =
    key === 'keep_alive'
      ? params.keep_alive
      : (params.options as Record<string, unknown> | undefined)?.[key];
  return value == null ? '' : String(value);
}

function parseParam(key: ParamKey, raw: string): number | string | undefined {
  const text = raw.trim();
  if (!text) return undefined;
  if (key === 'stop') return text;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** 空值要从对象里删掉，不然会把 undefined 当成参数写进同步存储。 */
function writeParam(params: Params, key: ParamKey, value: number | string | undefined): Params {
  if (key === 'keep_alive') {
    const next = { ...params };
    if (value === undefined) delete next.keep_alive;
    else next.keep_alive = value as number;
    return next;
  }
  const options = { ...(params.options ?? {}) } as Record<string, unknown>;
  if (value === undefined) delete options[key];
  else options[key] = value;
  return { ...params, options: options as Params['options'] };
}

function ParamRow({
  label,
  hint,
  value,
  wide,
  onCommit,
}: {
  label: string;
  hint?: string;
  value: string;
  wide?: boolean;
  onCommit: (raw: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="flex items-center gap-3 border-b border-foreground/6 px-3 py-2.5 last:border-0">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px]">{label}</span>
        {hint ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>
        ) : null}
      </span>
      <Input
        value={draft}
        inputMode={wide ? undefined : 'decimal'}
        placeholder="—"
        className={`h-8 shrink-0 rounded-lg px-2.5 text-right ${wide ? 'w-32' : 'w-24'}`}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== value) onCommit(draft);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
    </label>
  );
}

const OllamaSetting: React.FC = () => {
  const { t } = useTranslation();
  const [url, setUrl] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [params, setParams] = useState<Params>({ options: {} });
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    void (async () => {
      const { ollamaSettings, ollamaModelParams } = await storageGet('sync', [
        'ollamaSettings',
        'ollamaModelParams',
      ]);
      const stored = ollamaSettings?.url || DEFAULT_OLLAMA_URL;
      setUrl(stored);
      setSavedUrl(stored);
      setParams({
        keep_alive: ollamaModelParams?.keep_alive,
        options: ollamaModelParams?.options ?? {},
      });
    })();
  }, []);

  const saveUrl = async (next: string) => {
    const value = next.trim();
    if (!URL_PATTERN.test(value)) {
      setUrlError(t('ollamaSetting.urlInvalid'));
      return;
    }
    setUrlError('');
    setUrl(value);
    if (value === savedUrl) return;
    const current = await storageGet('sync', 'ollamaSettings');
    await storageSet('sync', { ollamaSettings: { ...current.ollamaSettings, url: value } });
    setSavedUrl(value);
  };

  // 只写 keep_alive 和 options。model 是当前选中的模型，由模型菜单负责。
  const saveParams = async (next: Params) => {
    setParams(next);
    const current = await storageGet('sync', 'ollamaModelParams');
    const merged = { ...current.ollamaModelParams, options: next.options ?? {} };
    if (next.keep_alive === undefined) delete merged.keep_alive;
    else merged.keep_alive = next.keep_alive;
    await storageSet('sync', { ollamaModelParams: merged });
  };

  const commit = (key: ParamKey) => (raw: string) =>
    void saveParams(writeParam(params, key, parseParam(key, raw)));

  const basic: { key: ParamKey; label: string; hint: string }[] = [
    {
      key: 'keep_alive',
      label: t('ollamaSetting.keepAliveLabel'),
      hint: t('ollamaSetting.keepAliveExtra'),
    },
    {
      key: 'temperature',
      label: t('ollamaSetting.temperatureLabel'),
      hint: t('ollamaSetting.temperatureExtra'),
    },
    { key: 'num_ctx', label: t('ollamaSetting.numCtxLabel'), hint: t('ollamaSetting.numCtxExtra') },
    {
      key: 'num_predict',
      label: t('ollamaSetting.numPredictLabel'),
      hint: t('ollamaSetting.numPredictExtra'),
    },
  ];

  return (
    <div className="space-y-5">
      <Group
        label={t('ollamaSetting.baseSetting')}
        note={urlError ? <span className="text-destructive">{urlError}</span> : null}
      >
        <div className="border-b border-foreground/6 px-3 py-2.5 last:border-0">
          <Input
            aria-label="Ollama URL"
            value={url}
            spellCheck={false}
            autoComplete="off"
            placeholder={DEFAULT_OLLAMA_URL}
            onChange={(event) => setUrl(event.target.value)}
            onBlur={() => void saveUrl(url)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
        </div>
        {savedUrl !== DEFAULT_OLLAMA_URL ? (
          <ActionRow
            icon={<RotateCcw className="size-4" />}
            onClick={() => void saveUrl(DEFAULT_OLLAMA_URL)}
          >
            {t('ollamaSetting.resetUrl')}
          </ActionRow>
        ) : null}
      </Group>

      <Group
        label={t('ollamaSetting.modelParamsTip')}
        note={
          <>
            {t('formAction.autoSaveHint')}
            <br />
            {t('ollamaSetting.modelParamsTip1')}{' '}
            <a
              className="text-[var(--accent-blue)] hover:underline"
              href="https://github.com/ollama/ollama/blob/main/docs/api.md"
              target="_blank"
              rel="noreferrer"
            >
              Ollama API
            </a>
          </>
        }
      >
        {basic.map((item) => (
          <ParamRow
            key={item.key}
            label={item.label}
            hint={item.hint}
            value={readParam(params, item.key)}
            onCommit={commit(item.key)}
          />
        ))}
      </Group>

      <div className="overflow-hidden rounded-xl bg-foreground/5">
        <Collapsible
          triggerClassName="px-3"
          title={<span className="text-[15px]">{t('ollamaSetting.moreParams')}</span>}
        >
          <div className="-ml-6 w-[calc(100%+1.5rem)] pb-1">
            {ADVANCED.map((key) => (
              <ParamRow
                key={key}
                label={key}
                value={readParam(params, key)}
                onCommit={commit(key)}
              />
            ))}
            <ParamRow
              label="stop"
              wide
              value={readParam(params, 'stop')}
              onCommit={commit('stop')}
            />
          </div>
        </Collapsible>
      </div>

      <Group>
        <ActionRow
          tone="destructive"
          icon={<Trash2 className="size-4" />}
          onClick={() => setClearing(true)}
        >
          {t('ollamaSetting.clearParams')}
        </ActionRow>
      </Group>

      <ConfirmDialog
        open={clearing}
        onOpenChange={setClearing}
        title={t('ollamaSetting.clearParams')}
        description={t('ollamaSetting.clearParamsConfirm')}
        confirmLabel={t('formAction.clear')}
        cancelLabel={t('customModel.cancel')}
        destructive
        onConfirm={() => void saveParams({ options: {} })}
      />
    </div>
  );
};

export default OllamaSetting;
