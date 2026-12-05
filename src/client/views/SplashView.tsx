import { useEffect, useState } from 'react';
import type { Glyph } from '../../shared/glyphs';
import { GlyphTile } from '../glyph';
import { Rays } from '../backdrop';
import { UiImg } from '../ui';

const STONES: Glyph[] = ['cat', 'run', 'not', 'sleep'];

// Animated brand splash: stones pop in, wordmark shimmers, tap (or wait) to enter.
export const SplashView = ({
  ready,
  onDone,
}: {
  ready: boolean;
  onDone: () => void;
}) => {
  const [minDone, setMinDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (minDone && ready) onDone();
  }, [minDone, ready, onDone]);

  return (
    <button
      type="button"
      onClick={() => ready && onDone()}
      aria-label="Start"
      className="absolute inset-0 flex flex-col items-center justify-center gap-[10px] text-center"
    >
      <Rays className="top-[44%] left-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 opacity-70" />
      <div className="float relative flex gap-[8px]">
        {STONES.map((g, i) => (
          <GlyphTile key={g} glyph={g} size={58} delay={200 + i * 180} />
        ))}
      </div>
      <UiImg
        src="/ui/plaque.webp"
        alt="GLYPH CIPHER"
        className="drop-in relative mt-[4px] h-[128px] w-auto"
        style={{ animationDelay: '900ms' }}
      />
      <p
        className="rise relative text-[16px] font-bold text-[#c8d6ff]"
        style={{ animationDelay: '1200ms' }}
      >
        A new language every day. Can you read it?
      </p>
      <p className="blink relative mt-[22px] text-[13px] font-bold tracking-[0.18em] text-[#f6d98f] uppercase">
        {ready ? 'Tap to skip' : 'Carving stones…'}
      </p>
    </button>
  );
};
