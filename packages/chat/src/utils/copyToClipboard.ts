import { notify } from '@ddrl/ui/notify';

import i18n from '../i18n';

function legacyCopy(text: string): boolean {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  document.body.appendChild(textArea);
  textArea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textArea);
  }
}

/** 复制并提示结果。剪贴板 API 在页面失焦或没有权限时会失败，再退回 execCommand。 */
export async function copyWithNotice(text: string) {
  let copied: boolean;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    copied = legacyCopy(text);
  }
  if (copied) notify.success(i18n.t('chat.copied'));
  else notify.error(i18n.t('chat.copyFailed'));
}
