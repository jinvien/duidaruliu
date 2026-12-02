import { storageGet, storageSet } from '../../../host';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Field, Input, notify } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

import { DEFAULT_OLLAMA_URL } from '../../../constants/command';
import type { OllamaModelParams } from '../../../hooks/useOllama';

type UrlForm = { url: string };
type ModelForm = OllamaModelParams;

function num(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const OllamaSetting: React.FC = () => {
  const { t } = useTranslation();
  const urlForm = useForm<UrlForm>({ defaultValues: { url: DEFAULT_OLLAMA_URL } });
  const modelForm = useForm<ModelForm>({ defaultValues: { model: '', options: {} } });

  useEffect(() => {
    void (async () => {
      const { ollamaSettings, ollamaModelParams } = await storageGet('sync', ['ollamaSettings', 'ollamaModelParams']);
      if (ollamaSettings?.url) urlForm.reset({ url: ollamaSettings.url });
      if (ollamaModelParams) modelForm.reset(ollamaModelParams);
    })();
  }, [urlForm, modelForm]);

  return (
    <div className="space-y-8">
      <form
        className="space-y-3"
        onSubmit={urlForm.handleSubmit(async (values) => {
          const current = await storageGet('sync', 'ollamaSettings');
          await storageSet('sync', { ollamaSettings: { ...current.ollamaSettings, url: values.url } });
          notify.success(t('ollamaSetting.ollamaSettingSuccess'));
        })}
      >
        <h2 className="text-sm font-semibold">{t('ollamaSetting.baseSetting')}</h2>
        <Field label="Ollama URL" error={urlForm.formState.errors.url?.message}>
          <Input {...urlForm.register('url', { required: true })} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => urlForm.reset({ url: DEFAULT_OLLAMA_URL })}>
            {t('ollamaSetting.reset')}
          </Button>
          <Button type="submit" variant="prominent">
            {t('formAction.save')}
          </Button>
        </div>
      </form>

      <form
        className="space-y-3"
        onSubmit={modelForm.handleSubmit(async (values) => {
          const current = await storageGet('sync', 'ollamaModelParams');
          const options = {
            ...current.ollamaModelParams?.options,
            ...values.options,
          };
          await storageSet('sync', {
            ollamaModelParams: { ...current.ollamaModelParams, ...values, options },
          });
          notify.success(t('ollamaSetting.modelSettingSuccess'));
        })}
      >
        <h2 className="text-sm font-semibold">{t('ollamaSetting.modelParamsTip')}</h2>
        <p className="text-xs text-muted-foreground">
          {t('ollamaSetting.modelParamsTip1')}{' '}
          <a className="underline" href="https://github.com/ollama/ollama/blob/main/docs/api.md" target="_blank" rel="noreferrer">
            Ollama API
          </a>
        </p>
        {(
          [
            ['keep_alive', t('ollamaSetting.keepAliveLabel'), t('ollamaSetting.keepAliveExtra')],
            ['options.temperature', t('ollamaSetting.temperatureLabel'), t('ollamaSetting.temperatureExtra')],
            ['options.num_ctx', t('ollamaSetting.numCtxLabel'), t('ollamaSetting.numCtxExtra')],
            ['options.num_predict', t('ollamaSetting.numPredictLabel'), t('ollamaSetting.numPredictExtra')],
            ['options.top_k', 'top_k', ''],
            ['options.top_p', 'top_p', ''],
            ['options.min_p', 'min_p', ''],
            ['options.mirostat', 'mirostat', ''],
            ['options.mirostat_eta', 'mirostat_eta', ''],
            ['options.mirostat_tau', 'mirostat_tau', ''],
            ['options.repeat_last_n', 'repeat_last_n', ''],
            ['options.repeat_penalty', 'repeat_penalty', ''],
            ['options.seed', 'seed', ''],
          ] as const
        ).map(([name, label, hint]) => (
          <Field key={name} label={label} hint={hint}>
            <Input
              inputMode="decimal"
              defaultValue=""
              {...modelForm.register(name, { setValueAs: (value: string) => num(String(value ?? '')) })}
            />
          </Field>
        ))}
        <Field label="stop">
          <Input {...modelForm.register('options.stop')} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => modelForm.reset({ model: '', options: {} })}>
            {t('formAction.clear')}
          </Button>
          <Button type="submit" variant="prominent">
            {t('formAction.save')}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default OllamaSetting;
