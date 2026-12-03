import { useEffect } from 'react';
import { toast, Toaster } from 'sonner';

import { setNotifyImpl } from './notify';

export function AppToaster() {
  useEffect(() => {
    setNotifyImpl((kind, message) => {
      toast[kind](message);
    });
  }, []);
  // 视口 ≤600px 时 sonner 改用 mobileOffset，默认 16px，会盖住顶栏。
  // 顶边对齐正文起点（顶栏渐隐之下再留空隙），左右仍用库默认边距。
  const belowHeader = 'var(--overlay-inset)';
  return (
    <Toaster
      position="top-center"
      offset={{ top: belowHeader }}
      mobileOffset={{ top: belowHeader }}
      toastOptions={{
        className: 'glass-toast',
      }}
    />
  );
}
