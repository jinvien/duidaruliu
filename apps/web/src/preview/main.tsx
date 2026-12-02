import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  ChatRoot,
  OPEN_SETTINGS_EVENT,
  installChatHost,
  setServiceFetch,
  store,
} from '@ddrl/chat';
import { createWebServiceFetch } from '../dev/serviceFetch';
import { createIndexedDbStorage } from './idbStorage';

import './preview.css';

const localHost =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname === '[::1]' ||
  window.location.hostname === '::1';

installChatHost({
  storage: createIndexedDbStorage(),
  layout: 'desktop',
  openSettings(tab) {
    window.dispatchEvent(new CustomEvent(OPEN_SETTINGS_EVENT, { detail: { tab } }));
  },
});

setServiceFetch(
  createWebServiceFetch(() => {
    const state = store.getState();
    return { ollamaUrl: state.ollama.ollamaUrl, servers: state.mcp.servers };
  }),
);

const Preview = () => (
  <div className="preview-page">
    {localHost ? null : (
      <p className="preview-note">
        公开站点访问不到你电脑上的 Ollama 或 MCP。本地预览请运行 pnpm --filter web dev，然后打开
        /app.html。
      </p>
    )}
    <div className="preview-frame">
      <ChatRoot ownsRuntime />
    </div>
  </div>
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Preview />
  </React.StrictMode>,
);
