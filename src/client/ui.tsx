import { ArrowLeft, CircleDot, House, Pencil, Trophy } from 'lucide-react';
import { context, navigateTo } from '@devvit/web/client';
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ImgHTMLAttributes,
  type ReactNode,
} from 'react';
import { sfx } from './sound';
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

// Resilient image wrapper: retries transient proxy/CDN failures instead of staying stuck as a broken icon.
const UiImgInner = ({
  src,
  alt = '',
  draggable = false,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement> & { src: string }) => {
  const [attempt, setAttempt] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  return (
    <img
      key={attempt}
      {...rest}
      src={src}
      alt={alt}
      draggable={draggable}
      onError={() => {
        if (attempt < 3 && timerRef.current === null) {
          timerRef.current = window.setTimeout(
            () => {
              timerRef.current = null;
              setAttempt((a) => (a < 3 ? a + 1 : a));
            },
            220 * (attempt + 1)
          );
        }
      }}
    />
  );
};

export const UiImg = (
  props: ImgHTMLAttributes<HTMLImageElement> & { src: string }
) => <UiImgInner key={props.src} {...props} />;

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
      onClick={() => {
        sfx('nav');
        onHome();
      }}
      aria-label="Home"
      className="tabbar absolute top-[10px] left-[12px] flex h-[44px] w-[44px] items-center justify-center rounded-full text-[#f6d98f] active:scale-95"
    >
      <House size={18} strokeWidth={2.2} />
    </button>
    {!homeOnly && (
      <nav
        aria-label="Primary"
        className="tabbar absolute top-[9px] right-[12px] left-[62px] flex h-[46px] items-center rounded-full p-[2px]"
      >
        {TABS.map(({ id, label, Icon }) => {
          const on = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                sfx('nav');
                onSelect(id);
              }}
              aria-current={on ? 'page' : undefined}
              className={`flex h-full flex-1 items-center justify-center gap-[6px] rounded-full text-[15px] font-bold ${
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
  <UiImg
    src={`/ui/laurel-${flip ? 'r' : 'l'}.webp`}
    alt=""
    height={40}
    className="h-[40px] w-auto shrink-0"
  />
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
    <div className="flex min-h-[34px] items-center gap-[10px] text-[#f6c25a]">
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

export type IcoName =
  | 'alert'
  | 'back'
  | 'bars'
  | 'bulb'
  | 'chat'
  | 'check'
  | 'circle'
  | 'copy'
  | 'crown'
  | 'eye'
  | 'feather'
  | 'fire'
  | 'flag'
  | 'grid'
  | 'heart'
  | 'help'
  | 'home'
  | 'image'
  | 'infinity'
  | 'info'
  | 'next'
  | 'no'
  | 'pencil'
  | 'people'
  | 'play'
  | 'prev'
  | 'ring'
  | 'send'
  | 'share'
  | 'star'
  | 'timer'
  | 'trash'
  | 'user'
  | 'x';

export const Ico = ({
  name,
  size = 24,
  className = '',
}: {
  name: IcoName;
  size?: number;
  className?: string;
}) => (
  <UiImg
    src={`/ui/ico-${name}.webp`}
    alt=""
    width={size}
    height={size}
    className={`shrink-0 object-contain ${className}`}
  />
);

export const BackButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={() => {
      sfx('nav');
      onClick();
    }}
    aria-label="Back"
    className="absolute top-[16px] left-[14px] z-20 flex h-[44px] w-[44px] items-center justify-center rounded-full border border-[rgba(190,205,245,0.3)] bg-[rgba(14,24,56,0.7)] text-[#f6d98f] active:scale-95"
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

// Shown where a feature needs a Reddit account and the viewer is logged out (the server answers 401).
export const LoginNote = () => (
  <div className="absolute inset-0 flex flex-col items-center justify-center gap-[8px] px-[34px] text-center">
    <p className="title-cream text-[22px] leading-tight font-extrabold">
      Log in to play
    </p>
    <p className="text-[14px] leading-snug font-semibold text-[#c8d6ff]">
      Playing needs a Reddit account. Log in to Reddit, then come back to this
      post. You can still browse the Atlas, Fastest times and Scribes from Home.
    </p>
  </div>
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

// Snoovatar (or nothing): hides itself if the image cannot load in this webview.
export const Avatar = ({
  url,
  size = 30,
}: {
  url: string | null;
  size?: number;
}) => {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return null;
  return (
    <img
      src={url}
      alt=""
      width={size}
      height={size}
      draggable={false}
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full border border-[rgba(246,194,90,0.6)] bg-[rgba(14,24,56,0.7)] object-cover"
    />
  );
};
