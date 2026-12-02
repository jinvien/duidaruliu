import { useEffect } from 'react';
import { notify } from '@ddrl/ui/notify';
import i18n from '../i18n';

import { abortAgent, setChatErrorReporter, startAssistantTurn } from '../agent/runtime';

export const useChat = () => {
  useEffect(() => {
    setChatErrorReporter((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (error instanceof Error && error.name === 'AbortError') return;
      const detail = error instanceof Error ? error.message.trim() : '';
      const statusOnly = detail.match(/^HTTP (\d+)$/);
      if (statusOnly) {
        notify.error(i18n.t('chat.requestFailedStatus', { status: statusOnly[1] }));
        return;
      }
      if (!detail || /failed to fetch|networkerror|load failed/i.test(detail)) {
        notify.error(i18n.t('chat.requestFailed'));
        return;
      }
      notify.error(i18n.t('chat.requestFailedDetail', { detail }));
    });
  }, []);

  return {
    sendMessage: startAssistantTurn,
    abortControl: abortAgent,
  };
};
