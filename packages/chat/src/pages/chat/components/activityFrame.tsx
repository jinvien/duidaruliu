import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@ddrl/ui';

import { copyWithNotice } from '../../../utils/copyToClipboard';

const TOKEN =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function prettyJson(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return null;
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return null;
  }
}

function JsonCode({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(text.slice(last, index));
    const key = `${index}-${match[0]}`;
    if (match[1] && match[2]) {
      nodes.push(
        <span key={key} className="text-brand">
          {match[1]}
        </span>
      );
      nodes.push(match[2]);
    } else if (match[1]) {
      nodes.push(
        <span key={key} className="text-success">
          {match[1]}
        </span>
      );
    } else if (match[3]) {
      nodes.push(
        <span key={key} className="text-foreground">
          {match[3]}
        </span>
      );
    } else if (match[4]) {
      nodes.push(
        <span key={key} className="text-warning">
          {match[4]}
        </span>
      );
    }
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

/** 折叠面板里的信息块：只有细边，圆角用输入框那一档。能解析成 JSON 时做简单高亮。 */
export function ActivityFrame({ children, copyText }: { children: ReactNode; copyText?: string }) {
  const { t } = useTranslation();
  return (
    <div className="relative mb-2 overflow-hidden rounded-control border border-line">
      {children}
      {copyText != null ? (
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-1 right-1 text-muted-foreground"
          aria-label={t('chat.activity.copyOutput')}
          onClick={() => void copyWithNotice(copyText)}
        >
          <Copy className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}

export function ActivityBody({ content, error }: { content: string; error?: boolean }) {
  const pretty = prettyJson(content);
  const shown = pretty ?? content;
  return (
    <ActivityFrame copyText={shown}>
      <pre
        className={`m-0 overflow-x-auto py-2 pr-10 pl-3 text-xs wrap-anywhere whitespace-pre-wrap ${
          error ? 'text-danger' : ''
        }`}
      >
        {pretty ? <JsonCode text={shown} /> : shown}
      </pre>
    </ActivityFrame>
  );
}
