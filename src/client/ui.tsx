import { context, navigateTo } from '@devvit/web/client';
import { ArrowLeft, CircleDot, House, Pencil, Trophy } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { toast } from './toast';

export const BRAND = 'GLYPH CIPHER';

export const fmtTime = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

// Clipboard works in most Reddit webviews; fall back to a hidden textarea where it is blocked.
export const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard', 'ok');
    return;
  } catch {
    // fall through to the legacy path
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(ta);
  if (ok) toast('Copied to clipboard', 'ok');
  else toast('Could not copy here', 'error');
};

export const openPost = (permalink: string | null) => {
  if (permalink) navigateTo(permalink);
  else if (context.postId)
    navigateTo(
      `https://www.reddit.com/comments/${context.postId.replace(/^t3_/, '')}`
    );
  else toast('Open the post comments to discuss!');
};

export type Tab = 'decode' | 'scribe' | 'riddles';

const TABS: { id: Tab; label: string; Icon: typeof Pencil }[] = [
  { id: 'decode', label: 'Decode', Icon: CircleDot },
  { id: 'scribe', label: 'Scribe', Icon: Pencil },
  { id: 'riddles', label: 'Riddles', Icon: Trophy },
];

export const TabBar = ({
  active,
  onSelect,
  onHome,
  homeOnly = false,
}: {
  active: Tab | null;
  onSelect: (t: Tab) => void;
  onHome: () => void;
  homeOnly?: boolean; // focused play: just the way home, no other tabs
}) => (
  <>
    <button
      type="button"
      onClick={onHome}
      aria-label="Home"
      className="tabbar absolute top-[14px] left-[16px] flex h-[38px] w-[38px] items-center justify-center rounded-full text-[#f6d98f] active:scale-95"
    >
      <House size={18} strokeWidth={2.2} />
    </button>
    {!homeOnly && (
      <nav
        aria-label="Primary"
        className="tabbar absolute top-[14px] right-[16px] left-[62px] flex h-[38px] items-center rounded-full p-[3px]"
      >
        {TABS.map(({ id, label, Icon }) => {
          const on = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={on ? 'page' : undefined}
              className={`flex h-full flex-1 items-center justify-center gap-[7px] rounded-full text-[15px] font-bold ${
                on
                  ? 'gold !border-0 !shadow-[0_0_14px_rgba(255,190,70,0.55),inset_0_1px_0_rgba(255,255,255,0.7)]'
                  : 'text-[#eef3ff]'
              }`}
            >
              <Icon size={17} strokeWidth={2.2} />
              {label}
            </button>
          );
        })}
      </nav>
    )}
  </>
);

export const Laurel = ({ flip = false }: { flip?: boolean }) => (
  <svg
    width="24"
    height="36"
    viewBox="0 0 26 36"
    aria-hidden="true"
    style={{
      transform: flip ? 'scaleX(-1)' : undefined,
      filter: 'drop-shadow(0 0 4px rgba(255,190,70,0.45))',
    }}
  >
    <path
      d="M14 34 C7 26 6 14 10 3"
      stroke="#f2b84b"
      strokeWidth="1.7"
      fill="none"
      strokeLinecap="round"
    />
    {[
      [8, 28, -45],
      [7, 21, -38],
      [8, 14, -28],
      [10, 8, -15],
      [16, 27, 40],
      [16, 20, 34],
      [14, 13, 24],
    ].map(([cx, cy, r], i) => (
      <ellipse
        key={i}
        cx={cx}
        cy={cy}
        rx="4.4"
        ry="2"
        fill="#f6c25a"
        transform={`rotate(${r} ${cx} ${cy})`}
      />
    ))}
  </svg>
);

export const Wordmark = ({
  children,
  size = 30,
  laurel = true,
}: {
  children: ReactNode;
  size?: number;
  laurel?: boolean;
}) => (
  <div className="flex items-center justify-center gap-[10px]">
    {laurel && <Laurel />}
    <h1
      className="title-cream font-extrabold whitespace-nowrap tracking-[0.01em]"
      style={{ fontSize: size, lineHeight: 1.1 }}
    >
      {children}
    </h1>
    {laurel && <Laurel flip />}
  </div>
);

export const Heading = ({
  icon,
  children,
  sub,
}: {
  icon?: ReactNode;
  children: ReactNode;
  sub?: ReactNode;
}) => (
  <div className="flex flex-col items-center text-center">
    <div className="flex items-center gap-[10px] text-[#f6c25a]">
      {icon}
      <h2 className="title-cream text-[27px] leading-tight font-extrabold">
        {children}
      </h2>
    </div>
    {sub && (
      <p className="mt-[2px] text-[15px] leading-snug font-semibold text-[#eef3ff]">
        {sub}
      </p>
    )}
  </div>
);

export const BackButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="Back"
    className="absolute z-20 top-[18px] left-[18px] flex h-[40px] w-[44px] items-center justify-center rounded-[16px] border border-[rgba(190,205,245,0.3)] bg-[rgba(14,24,56,0.7)] text-[#f6d98f] active:scale-95"
  >
    <ArrowLeft size={22} strokeWidth={2.2} />
  </button>
);

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode };

export const GoldButton = ({
  icon,
  children,
  className = '',
  ...rest
}: BtnProps) => (
  <button
    type="button"
    {...rest}
    className={`gold flex items-center justify-center gap-[8px] rounded-full font-extrabold ${className}`}
  >
    {icon}
    {children}
  </button>
);

export const DarkButton = ({
  icon,
  children,
  className = '',
  ...rest
}: BtnProps) => (
  <button
    type="button"
    {...rest}
    className={`dark-btn flex items-center justify-center gap-[7px] rounded-full font-bold ${className}`}
  >
    {icon}
    {children}
  </button>
);

export const Banner = ({ children }: { children: ReactNode }) => (
  <div className="banner mx-[28px] rounded-[3px] px-[26px] py-[3px] text-center text-[26px] leading-tight font-extrabold">
    {children}
  </div>
);

export const Stat = ({
  icon,
  children,
  className = '',
}: {
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={`panel flex items-center justify-center gap-[8px] rounded-[16px] text-[15px] font-bold ${className}`}
  >
    {icon}
    {children}
  </div>
);
