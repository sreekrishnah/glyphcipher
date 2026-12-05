import { CheckCircle2, CircleAlert, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { onToast, type ToastKind, type ToastMsg } from './toast';

const LOOK: Record<ToastKind, { Icon: typeof Info; color: string }> = {
  ok: { Icon: CheckCircle2, color: '#7ee0a0' },
  error: { Icon: CircleAlert, color: '#ff9aa6' },
  info: { Icon: Info, color: '#f6d98f' },
};

// Rendered inside the scaled stage (and again inside the share overlay) so it always looks part of the app;
// it sits just under the top bar, clear of the bottom buttons.
export const ToastHost = ({
  className = 'absolute top-[60px]',
}: {
  className?: string;
}) => {
  const [msg, setMsg] = useState<ToastMsg | null>(null);

  useEffect(() => onToast(setMsg), []);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);

  if (!msg) return null;
  const { Icon, color } = LOOK[msg.kind];
  return (
    <div
      className={`pointer-events-none inset-x-0 z-[200] flex justify-center px-[16px] ${className}`}
      style={{ fontFamily: '"Nunito Variable", system-ui, sans-serif' }}
    >
      <button
        key={msg.id}
        type="button"
        role="status"
        aria-live="polite"
        onClick={() => setMsg(null)}
        className="rise pointer-events-auto flex max-w-full items-center gap-[9px] rounded-full border px-[16px] py-[9px] text-left text-[14px] leading-tight font-bold text-[#eef3ff] shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
        style={{
          background:
            'linear-gradient(180deg, rgba(34,52,108,0.97), rgba(14,24,62,0.97))',
          borderColor: `${color}88`,
        }}
      >
        <Icon size={19} strokeWidth={2.4} className="shrink-0" color={color} />
        <span>{msg.text}</span>
      </button>
    </div>
  );
};
