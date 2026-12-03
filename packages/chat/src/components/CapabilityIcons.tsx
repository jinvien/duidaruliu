import React from 'react';
import { useTranslation } from 'react-i18next';

/** 能力标记。false 不渲染；pending/unknown 用更淡的字色表示尚未确认。 */
export type CapabilityKind = 'vision' | 'tools' | 'thinking' | 'web';
export type CapabilityMarkState = boolean | 'pending' | 'unknown';

const LABEL_KEYS: Record<CapabilityKind, string> = {
  vision: 'chat.capability.vision',
  tools: 'chat.capability.tools',
  thinking: 'chat.capability.thinking',
  web: 'chat.capability.web',
};

/** 视觉 / 工具 / 思考 / 联网的纯文字。不用图标，避免在下拉里悬停提示被挡住。 */
function CapabilityIcons({
  marks,
}: {
  marks: Partial<Record<CapabilityKind, CapabilityMarkState>>;
}) {
  const { t } = useTranslation();
  const order: CapabilityKind[] = ['vision', 'tools', 'thinking', 'web'];
  const shown = order.filter((kind) => marks[kind]);
  if (!shown.length) return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      {shown.map((kind) => {
        const state = marks[kind] as CapabilityMarkState;
        const pending = state === 'pending' || state === 'unknown';
        return (
          <span key={kind} className={pending ? 'text-muted-foreground/60' : undefined}>
            {t(LABEL_KEYS[kind])}
          </span>
        );
      })}
    </span>
  );
}

export default CapabilityIcons;
