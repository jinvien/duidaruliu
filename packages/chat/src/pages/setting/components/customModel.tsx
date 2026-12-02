import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge, Button, Checkbox, ConfirmDialog, Field, Input, Sheet, notify } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

import { fetchRemoteModelIds, testCustomModelConnection } from '../../../agent/customStream';
import {
  TOKEN_K,
  cleanContextWindows,
  cleanModelNames,
  draftToCustomService,
  effectiveProtocol,
  emptyCustomServiceDraft,
  expandCustomService,
  formatTokens,
  isValidModelUrl,
  modelsListUrl,
  parseTokenCount,
  validateCustomService,
  type CustomProtocol,
  type CustomService,
  type CustomServiceDraft,
} from '../../../models/customModel';
import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import { removeCustomService, saveCustomService, setActiveCustomModel } from '../../../store/customModelSlice';

const PROTOCOL_LABEL: Record<CustomProtocol, string> = {
  chat_completions: 'Chat Completions',
  responses: 'Responses',
  messages: 'Claude Messages',
};

const CONTEXT_CHIPS = [128, 256, 512, 1024];
const OUTPUT_CHIPS = [8, 16, 32, 64];

function serviceTitle(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function TagsField({
  value,
  onChange,
  placeholder,
  suggestions,
  onFocus,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  onFocus?: () => void;
}) {
  const [draft, setDraft] = useState('');
  const commit = (raw: string) => {
    const parts = raw.split(/[,，\s\n]+/).map((item) => item.trim()).filter(Boolean);
    if (!parts.length) return;
    onChange(cleanModelNames([...value, ...parts]));
    setDraft('');
  };
  return (
    <div className="rounded-xl border bg-background px-2 py-1" onFocus={onFocus}>
      <div className="flex flex-wrap gap-1">
        {value.map((item) => (
          <button key={item} type="button" className="rounded-full bg-foreground/8 px-2 py-0.5 text-xs" onClick={() => onChange(value.filter((entry) => entry !== item))}>
            {item} ×
          </button>
        ))}
        <input
          className="min-w-24 flex-1 bg-transparent py-1 text-sm outline-none"
          value={draft}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              commit(draft);
            }
          }}
          onBlur={() => commit(draft)}
        />
      </div>
      {suggestions?.length ? (
        <div className="flex flex-wrap gap-1 pb-1">
          {suggestions
            .filter((item) => !value.includes(item))
            .slice(0, 8)
            .map((item) => (
              <button key={item} type="button" className="text-xs text-[var(--accent-blue)]" onClick={() => onChange(cleanModelNames([...value, item]))}>
                {item}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}

const ServiceDialog: React.FC<{ draft: CustomServiceDraft; onClose: () => void }> = ({ draft, onClose }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const form = useForm<CustomServiceDraft>({ defaultValues: draft });
  const customProtocol = form.watch('customProtocol');
  const models = form.watch('models') ?? [];
  const contextWindows = form.watch('contextWindows') ?? [];
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remoteModels, setRemoteModels] = useState<string[]>([]);
  const fetchedFor = useRef('');
  const isEdit = Boolean(draft.id);

  const loadRemoteModels = async () => {
    const { url, apiKey } = form.getValues();
    const listUrl = modelsListUrl(url);
    const signature = `${listUrl}|${apiKey}`;
    if (!listUrl || fetchedFor.current === signature) return;
    fetchedFor.current = signature;
    setRemoteModels(await fetchRemoteModelIds(listUrl, apiKey.trim()));
  };

  const testConnection = async () => {
    const values = form.getValues();
    if (validateCustomService(values)) {
      notify.warning(t('customModel.testNeedFields'));
      return;
    }
    setTesting(true);
    try {
      const results = await Promise.all(
        expandCustomService(draftToCustomService(values)).map(async (model) => ({
          name: model.model,
          result: await testCustomModelConnection(model),
        })),
      );
      const failures = results.flatMap(({ name, result }) => (result.ok ? [] : [`${name}: ${result.error}`]));
      if (failures.length) {
        notify.error(t('customModel.testFailed', { detail: failures.join('; ') }));
        return;
      }
      const elapsed = Math.max(...results.map(({ result }) => (result.ok ? result.elapsedMs : 0)));
      notify.success(t('customModel.testOk', { count: results.length, ms: elapsed }));
    } finally {
      setTesting(false);
    }
  };

  const save = form.handleSubmit(async (values) => {
    const issue = validateCustomService(values);
    if (issue === 'url') {
      form.setError('url', { message: t('customModel.urlInvalid') });
      return;
    }
    if (issue === 'model') {
      form.setError('models', { message: t('customModel.modelRequired') });
      return;
    }
    setSaving(true);
    try {
      await dispatch(saveCustomService(draftToCustomService({ ...draft, ...values, models: cleanModelNames(values.models) })));
      notify.success(t('customModel.saved'));
      onClose();
    } finally {
      setSaving(false);
    }
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      title={t(isEdit ? 'customModel.edit' : 'customModel.add')}
      side="bottom"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('customModel.cancel')}
          </Button>
          <Button variant="prominent" disabled={saving} onClick={() => void save()}>
            {t('customModel.save')}
          </Button>
        </>
      }
    >
      <form className="space-y-3" onSubmit={(event) => void save(event)}>
        <Field label="URL" hint={t('customModel.urlExtra')} error={form.formState.errors.url?.message}>
          <Input
            placeholder="https://api.example.com/v1/chat/completions"
            autoComplete="off"
            spellCheck={false}
            {...form.register('url', { validate: (value) => isValidModelUrl(value) || t('customModel.urlInvalid') })}
          />
        </Field>
        <Field label="API Key">
          <div className="flex gap-2">
            <Input type="password" autoComplete="off" placeholder={t('customModel.apiKeyPlaceholder')} {...form.register('apiKey')} />
            <Button type="button" variant="secondary" disabled={testing} onClick={() => void testConnection()}>
              {t('customModel.testConnection')}
            </Button>
          </div>
        </Field>
        <Field label={t('customModel.modelName')} hint={t('customModel.modelNameExtra')} error={form.formState.errors.models?.message}>
          <TagsField
            value={models}
            placeholder={t('customModel.modelNamePlaceholder')}
            suggestions={remoteModels}
            onFocus={() => void loadRemoteModels()}
            onChange={(next) => form.setValue('models', next, { shouldValidate: true })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {(
            [
              ['tools', t('customModel.toolCalling')],
              ['vision', t('customModel.imageInput')],
              ['thinking', t('customModel.thinking')],
              ['customProtocol', t('customModel.customProtocol')],
            ] as const
          ).map(([name, label]) => (
            <label key={name} className="flex items-center gap-2">
              <Checkbox
                checked={Boolean(form.watch(name))}
                onCheckedChange={(checked) => form.setValue(name, checked)}
              />
              {label}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t('customModel.sharedHint')}</p>
        {customProtocol ? (
          <div className="space-y-2 rounded-xl bg-foreground/5 p-3">
            <Field label={t('customModel.protocol')}>
              <select className="h-10 w-full rounded-xl border bg-background px-3" {...form.register('protocol')}>
                {(Object.keys(PROTOCOL_LABEL) as CustomProtocol[]).map((value) => (
                  <option key={value} value={value}>
                    {PROTOCOL_LABEL[value]}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(form.watch('sessionHeaders'))}
                onCheckedChange={(checked) => form.setValue('sessionHeaders', checked)}
              />
              {t('customModel.sessionHeaders')}
            </label>
            <p className="text-xs text-muted-foreground">{t('customModel.sessionHeadersExtra')}</p>
          </div>
        ) : null}
        <Field label={t('customModel.context')} hint={t('customModel.contextExtra')}>
          <TagsField
            value={contextWindows.map(formatTokens)}
            placeholder={t('customModel.contextPlaceholder')}
            onChange={(items) => form.setValue('contextWindows', cleanContextWindows(items.map((item) => parseTokenCount(item))))}
          />
          <div className="flex flex-wrap gap-1">
            {CONTEXT_CHIPS.map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  const tokens = value * TOKEN_K;
                  const picked = cleanContextWindows(form.getValues('contextWindows'));
                  form.setValue(
                    'contextWindows',
                    picked.includes(tokens) ? picked.filter((item) => item !== tokens) : cleanContextWindows([...picked, tokens]),
                  );
                }}
              >
                {value}K
              </Button>
            ))}
          </div>
        </Field>
        <Field label={t('customModel.output')} hint={t('customModel.outputExtra')}>
          <Input
            inputMode="numeric"
            placeholder={t('customModel.providerDefault')}
            {...form.register('maxOutputTokens', {
              setValueAs: (value) => {
                const parsed = Number(value);
                return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : undefined;
              },
            })}
          />
          <div className="flex flex-wrap gap-1">
            {OUTPUT_CHIPS.map((value) => (
              <Button key={value} type="button" size="sm" variant="ghost" onClick={() => form.setValue('maxOutputTokens', value * TOKEN_K)}>
                {value}K
              </Button>
            ))}
          </div>
        </Field>
      </form>
    </Sheet>
  );
};

const CustomModelSetting: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const services = useAppSelector((state) => state.customModel.services);
  const activeId = useAppSelector((state) => state.customModel.activeId);
  const [editing, setEditing] = useState<CustomServiceDraft | null>(null);
  const [removing, setRemoving] = useState<CustomService | null>(null);

  return (
    <section className="space-y-3">
      <p className="text-sm text-muted-foreground">{t('customModel.description')}</p>
      <div className="flex justify-end">
        <Button variant="prominent" onClick={() => setEditing(emptyCustomServiceDraft())}>
          {t('customModel.add')}
        </Button>
      </div>
      {services.length === 0 ? <p className="text-sm text-muted-foreground">{t('customModel.empty')}</p> : null}
      {services.map((service) => (
        <article key={service.id} className="rounded-2xl bg-foreground/5 p-3">
          <div className="font-medium">{serviceTitle(service.url)}</div>
          <div className="truncate text-xs text-muted-foreground">{service.url}</div>
          <div className="mt-2 flex flex-wrap gap-1">
            {expandCustomService(service).map((model) => (
              <button
                key={model.id}
                type="button"
                className={`rounded-full px-2 py-0.5 text-xs ${model.id === activeId ? 'bg-[var(--accent-blue)] text-white' : 'bg-background'}`}
                onClick={() => void dispatch(setActiveCustomModel(model.id))}
              >
                {model.model}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            <Badge>{PROTOCOL_LABEL[effectiveProtocol(service)]}</Badge>
            {service.tools ? <Badge>{t('chat.tools')}</Badge> : null}
            {service.vision ? <Badge>{t('chat.vision')}</Badge> : null}
            {service.thinking ? <Badge>{t('customModel.thinking')}</Badge> : null}
            {service.contextWindows.length ? <Badge>{service.contextWindows.map(formatTokens).join(' / ')}</Badge> : null}
            {service.maxOutputTokens ? <Badge>{formatTokens(service.maxOutputTokens)}</Badge> : null}
          </div>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEditing({ ...service })}>
              {t('customModel.editAction')}
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setRemoving(service)}>
              {t('formAction.delete')}
            </Button>
          </div>
        </article>
      ))}
      {editing ? <ServiceDialog key={editing.id ?? 'new'} draft={editing} onClose={() => setEditing(null)} /> : null}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={t('customModel.deleteConfirm', { name: removing ? serviceTitle(removing.url) : '' })}
        confirmLabel={t('formAction.delete')}
        cancelLabel={t('customModel.cancel')}
        destructive
        onConfirm={() => {
          if (!removing) return;
          void dispatch(removeCustomService(removing.id));
          notify.success(t('customModel.deleted'));
          setRemoving(null);
        }}
      />
    </section>
  );
};

export default CustomModelSetting;
