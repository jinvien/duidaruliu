import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Button,
  Checkbox,
  Collapsible,
  ConfirmDialog,
  Field,
  Input,
  Select,
  Sheet,
  notify,
} from '@ddrl/ui';
import { Check, Plus, X } from 'lucide-react';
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
import {
  removeCustomService,
  saveCustomService,
  setActiveCustomModel,
} from '../../../store/customModelSlice';
import { ActionRow, EmptyRow, Group } from './list';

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
    const parts = raw
      .split(/[,，\s\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!parts.length) return;
    onChange(cleanModelNames([...value, ...parts]));
    setDraft('');
  };
  return (
    <div className="rounded-xl border bg-background px-3 py-2" onFocus={onFocus}>
      <div className="flex flex-wrap gap-1">
        {value.map((item) => (
          <button
            key={item}
            type="button"
            className="inline-flex h-6 items-center gap-1 rounded-full bg-foreground/8 pr-1.5 pl-2.5 text-xs transition-colors hover:bg-foreground/12"
            onClick={() => onChange(value.filter((entry) => entry !== item))}
          >
            {item}
            <X className="size-3 text-muted-foreground" />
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
              <button
                key={item}
                type="button"
                className="text-xs text-[var(--accent-blue)]"
                onClick={() => onChange(cleanModelNames([...value, item]))}
              >
                {item}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}

const ServiceDialog: React.FC<{ draft: CustomServiceDraft; onClose: () => void }> = ({
  draft,
  onClose,
}) => {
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
  const maxOutputTokens = form.watch('maxOutputTokens');
  const protocol = form.watch('protocol');
  const advancedSummary = [
    customProtocol ? PROTOCOL_LABEL[protocol] : '',
    contextWindows.length ? contextWindows.map(formatTokens).join(' / ') : '',
    maxOutputTokens ? `${t('customModel.output')} ${formatTokens(maxOutputTokens)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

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
        }))
      );
      const failures = results.flatMap(({ name, result }) =>
        result.ok ? [] : [`${name}: ${result.error}`]
      );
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
      await dispatch(
        saveCustomService(
          draftToCustomService({ ...draft, ...values, models: cleanModelNames(values.models) })
        )
      );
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
      closeLabel={t('formAction.close')}
      side="bottom"
      footer={
        <>
          <Button
            variant="secondary"
            className="mr-auto"
            disabled={testing}
            onClick={() => void testConnection()}
          >
            {t('customModel.testConnection')}
          </Button>
          <Button variant="prominent" disabled={saving} onClick={() => void save()}>
            {t('customModel.save')}
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(event) => void save(event)}>
        <Field
          label="URL"
          hint={t('customModel.urlExtra')}
          error={form.formState.errors.url?.message}
        >
          <Input
            placeholder="https://api.example.com/v1/chat/completions"
            autoComplete="off"
            spellCheck={false}
            {...form.register('url', {
              validate: (value) => isValidModelUrl(value) || t('customModel.urlInvalid'),
            })}
          />
        </Field>
        <Field label="API Key">
          <Input
            type="password"
            autoComplete="off"
            placeholder={t('customModel.apiKeyPlaceholder')}
            {...form.register('apiKey')}
          />
        </Field>
        <Field
          label={t('customModel.modelName')}
          hint={t('customModel.modelNameExtra')}
          error={form.formState.errors.models?.message}
        >
          <TagsField
            value={models}
            placeholder={t('customModel.modelNamePlaceholder')}
            suggestions={remoteModels}
            onFocus={() => void loadRemoteModels()}
            onChange={(next) => form.setValue('models', next, { shouldValidate: true })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-xl bg-foreground/5 px-3 py-3 text-sm">
          {(
            [
              ['tools', t('customModel.toolCalling')],
              ['vision', t('customModel.imageInput')],
              ['thinking', t('customModel.thinking')],
              ['webSearch', t('customModel.webSearch')],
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
        <p className="-mt-2 text-xs text-muted-foreground">{t('customModel.sharedHint')}</p>
        {form.watch('webSearch') ? (
          <p className="-mt-2 text-xs text-muted-foreground">{t('customModel.webSearchExtra')}</p>
        ) : null}
        <div className="rounded-xl bg-foreground/5 px-3">
          <Collapsible
            title={
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="shrink-0">{t('customModel.advanced')}</span>
                {advancedSummary ? (
                  <span className="truncate text-xs text-muted-foreground">{advancedSummary}</span>
                ) : null}
              </span>
            }
          >
            <div className="space-y-4 pt-1 pb-3">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={Boolean(customProtocol)}
                  onCheckedChange={(checked) => form.setValue('customProtocol', checked)}
                />
                {t('customModel.customProtocol')}
              </label>
              {customProtocol ? (
                <div className="space-y-2 rounded-xl bg-foreground/5 p-3">
                  <Field label={t('customModel.protocol')}>
                    <Select className="w-full" {...form.register('protocol')}>
                      {(Object.keys(PROTOCOL_LABEL) as CustomProtocol[]).map((value) => (
                        <option key={value} value={value}>
                          {PROTOCOL_LABEL[value]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={Boolean(form.watch('sessionHeaders'))}
                      onCheckedChange={(checked) => form.setValue('sessionHeaders', checked)}
                    />
                    {t('customModel.sessionHeaders')}
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {t('customModel.sessionHeadersExtra')}
                  </p>
                </div>
              ) : null}
              <Field label={t('customModel.context')} hint={t('customModel.contextExtra')}>
                <TagsField
                  value={contextWindows.map(formatTokens)}
                  placeholder={t('customModel.contextPlaceholder')}
                  onChange={(items) =>
                    form.setValue(
                      'contextWindows',
                      cleanContextWindows(items.map((item) => parseTokenCount(item)))
                    )
                  }
                />
                <div className="flex flex-wrap gap-1.5">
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
                          picked.includes(tokens)
                            ? picked.filter((item) => item !== tokens)
                            : cleanContextWindows([...picked, tokens])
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
                <div className="flex flex-wrap gap-1.5">
                  {OUTPUT_CHIPS.map((value) => (
                    <Button
                      key={value}
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => form.setValue('maxOutputTokens', value * TOKEN_K)}
                    >
                      {value}K
                    </Button>
                  ))}
                </div>
              </Field>
            </div>
          </Collapsible>
        </div>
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
    <section className="space-y-4">
      <p className="px-1 text-[13px] leading-relaxed text-muted-foreground">
        {t('customModel.description')}
      </p>
      {services.map((service) => {
        const summary = [
          PROTOCOL_LABEL[effectiveProtocol(service)],
          service.tools ? t('chat.tools') : '',
          service.vision ? t('chat.vision') : '',
          service.thinking ? t('customModel.thinking') : '',
          service.webSearch ? t('customModel.webSearch') : '',
          service.contextWindows.length
            ? `${t('customModel.context')} ${service.contextWindows.map(formatTokens).join(' / ')}`
            : '',
          service.maxOutputTokens
            ? `${t('customModel.output')} ${formatTokens(service.maxOutputTokens)}`
            : '',
        ].filter(Boolean);
        return (
          <article key={service.id} className="rounded-xl bg-foreground/5 p-3">
            <div className="truncate text-[15px] font-semibold">{serviceTitle(service.url)}</div>
            <div className="truncate text-xs text-muted-foreground">{service.url}</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {expandCustomService(service).map((model) => {
                const active = model.id === activeId;
                return (
                  <button
                    key={model.id}
                    type="button"
                    aria-pressed={active}
                    className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[13px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40 ${
                      active
                        ? 'bg-[var(--accent-blue)] text-white'
                        : 'bg-background shadow-[0_0_0_0.5px_var(--border)] hover:bg-foreground/4'
                    }`}
                    onClick={() => void dispatch(setActiveCustomModel(model.id))}
                  >
                    {active ? <Check className="size-3.5" /> : null}
                    {model.model}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
              {summary.join(' · ')}
            </p>
            <div className="mt-2.5 flex justify-end gap-1 border-t border-foreground/8 pt-2.5">
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() => setRemoving(service)}
              >
                {t('formAction.delete')}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setEditing({ ...service })}>
                {t('customModel.editAction')}
              </Button>
            </div>
          </article>
        );
      })}
      <Group>
        {services.length === 0 ? <EmptyRow>{t('customModel.empty')}</EmptyRow> : null}
        <ActionRow
          icon={<Plus className="size-4" />}
          onClick={() => setEditing(emptyCustomServiceDraft())}
        >
          {t('customModel.add')}
        </ActionRow>
      </Group>
      {editing ? (
        <ServiceDialog key={editing.id ?? 'new'} draft={editing} onClose={() => setEditing(null)} />
      ) : null}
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
