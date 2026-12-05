export type ToastKind = 'ok' | 'error' | 'info';
export type ToastMsg = { id: number; text: string; kind: ToastKind };

// Tiny store: any view calls toast(); <ToastHost/> renders it inside the app (not Reddit's native toast).
let seq = 0;
const listeners = new Set<(t: ToastMsg) => void>();

export const toast = (text: string, kind: ToastKind = 'info') => {
  const msg = { id: ++seq, text, kind };
  listeners.forEach((l) => l(msg));
};

export const onToast = (l: (t: ToastMsg) => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
