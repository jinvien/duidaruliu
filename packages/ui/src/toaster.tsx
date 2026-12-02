import { useEffect } from 'react';
import { toast, Toaster } from 'sonner';

import { setNotifyImpl } from './notify';

export function AppToaster() {
  useEffect(() => {
    setNotifyImpl((kind, message) => {
      toast[kind](message);
    });
  }, []);
  return (
    <Toaster
      position="top-center"
      offset={56}
      toastOptions={{
        className: 'glass-toast',
      }}
    />
  );
}
