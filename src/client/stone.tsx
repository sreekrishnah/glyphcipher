import type { Glyph } from '../shared/glyphs';

// stone.webp is 189x147; glyph webps are glow-on-black, blended with `screen` so only the glow shows.
const RATIO = 189 / 147;

export const StoneGlyph = ({
  glyph,
  size = 56,
}: {
  glyph: Glyph;
  size?: number | undefined;
}) => {
  const g = Math.round(size * 0.78);
  return (
    <span
      className="relative isolate inline-block shrink-0"
      style={{ width: Math.round(size * RATIO), height: size }}
      role="img"
      aria-label={glyph}
    >
      <img
        src="/glyphs/stone.webp"
        alt=""
        className="absolute inset-0 h-full w-full"
        draggable={false}
      />
      <img
        src={`/glyphs/${glyph}.webp`}
        alt=""
        draggable={false}
        className="absolute mix-blend-screen"
        style={{
          width: g,
          height: g,
          left: '50%',
          top: '50%',
          transform: `translate(-50%, calc(-50% + ${size * 0.03}px))`,
        }}
      />
    </span>
  );
};
