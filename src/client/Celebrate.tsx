import { useEffect, useState } from 'react';
import { sfx } from './sound';

const COLORS = [
  '#ffd37a',
  '#f6a93a',
  '#7ee0a0',
  '#7ab8ff',
  '#ff7a90',
  '#ffffff',
  '#c79bff',
];

type Piece = {
  dx: number;
  dy: number;
  rot: number;
  delay: number;
  size: number;
  color: string;
  round: boolean;
};

// One-shot victory burst: confetti shoots out from behind the banner, then falls. Mount it (with a new key
// to replay); it fades itself out and never blocks taps.
export const Celebrate = ({
  text = 'Decoded!',
  sub,
}: {
  text?: string;
  sub?: string | undefined;
}) => {
  const [pieces] = useState<Piece[]>(() =>
    Array.from({ length: 56 }, () => ({
      dx: (Math.random() - 0.5) * 380,
      dy: -60 - Math.random() * 230,
      rot: Math.random() * 900 - 450,
      delay: Math.random() * 180,
      size: 6 + Math.random() * 7,
      color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#ffd37a',
      round: Math.random() < 0.3,
    }))
  );
  useEffect(() => {
    sfx(
      text === 'Decoded!'
        ? 'solved'
        : text === 'Level up!'
          ? 'levelup'
          : 'correct'
    );
  }, [text]);
  return (
    <div
      aria-hidden
      className="celebrate pointer-events-none absolute inset-0 z-50 overflow-hidden"
    >
      <div className="celebrate-flash absolute inset-0" />
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti absolute top-[42%] left-1/2"
          style={{
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            background: p.color,
            borderRadius: p.round ? '50%' : 2,
            animationDelay: `${p.delay}ms`,
            ['--dx' as string]: `${p.dx}px`,
            ['--dy' as string]: `${p.dy}px`,
            ['--rot' as string]: `${p.rot}deg`,
          }}
        />
      ))}
      <div className="celebrate-banner absolute inset-x-0 top-[34%] text-center">
        <div className="title-cream inline-block text-[44px] leading-none font-extrabold tracking-wide drop-shadow-[0_0_18px_rgba(255,200,80,0.9)]">
          {text}
        </div>
        {sub && (
          <div className="mt-[6px] text-[15px] font-bold text-[#fff4d0]">
            {sub}
          </div>
        )}
      </div>
    </div>
  );
};
