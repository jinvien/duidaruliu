import { notify } from '@ddrl/ui/notify';
import dayjs from 'dayjs';

import i18n from '../i18n';
import { storageGet, storageSet } from '../host';
import { normalizeConversation, type Conversation } from '../store/historySlice';

function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** 导出单段对话（chat）或全部历史（history），文件名带日期。 */
export function exportConversations(kind: 'chat' | 'history', conversations: Conversation[]) {
  if (!conversations.length) return;
  downloadJson(conversations, `ddrl_${kind}_${dayjs().format('YYYY_MM_DD')}.json`);
  notify.success(i18n.t('chat.exportSuccess'));
}

/**
 * 导入导出的历史文件，和读取本地历史走同一套校验。
 * 有任何一条不合法就整份拒绝，不会只导入一半。
 */
export async function importConversations(file: File): Promise<'ok' | 'invalid' | 'error'> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return 'error';
  }
  if (!Array.isArray(parsed) || !parsed.length) return 'invalid';
  const exportedAt = Date.now();
  const imported: Conversation[] = [];
  for (const item of parsed) {
    const conversation = normalizeConversation(item);
    if (!conversation) return 'invalid';
    imported.push({ ...conversation, exportedAt });
  }
  const { historyConversations } = await storageGet('local', 'historyConversations');
  const stored = Array.isArray(historyConversations)
    ? (historyConversations as Conversation[])
    : [];
  await storageSet('local', {
    historyConversations: [...stored, ...imported].sort(
      (a, b) => b.lastUpdatedAt - a.lastUpdatedAt
    ),
  });
  return 'ok';
}
