export type NotifyKind = 'success' | 'info' | 'warning' | 'error';

type NotifyImpl = (kind: NotifyKind, message: string) => void;

let impl: NotifyImpl = () => {};

/** ChatRoot mounts the toaster and installs the sonner implementation. */
export function setNotifyImpl(next: NotifyImpl) {
  impl = next;
}

export const notify = {
  success: (message: string) => impl('success', message),
  info: (message: string) => impl('info', message),
  warning: (message: string) => impl('warning', message),
  error: (message: string) => impl('error', message),
};
