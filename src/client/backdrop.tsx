import type { Glyph } from '../shared/glyphs';
import { GlyphTile, STONE_RATIO } from './glyph';
import { useFit } from './stage';

// angle from straight up (negative = left), radius as a share of the box, twinkle delay
const SPARKS: [number, number, number][] = [
  [-67.5, 0.36, 0],
  [-22.5, 0.31, 0.7],
  [22.5, 0.34, 1.4],
  [67.5, 0.38, 2.1],
];

// Static half-sunburst (8 beams over 180 degrees) with 4 tiny stars sitting in the gaps.
export const Rays = ({ className }: { className: string }) => (
  <div
    className={`pointer-events-none absolute ${className}`}
    aria-hidden="true"
  >
    <div className="rays absolute inset-0" />
    {SPARKS.map(([a, r, d]) => (
      <img
        key={a}
        src="/ui/spark-s.webp"
        alt=""
        className="twinkle absolute w-[9px]"
        style={{
          left: `${50 + r * 100 * Math.sin((a * Math.PI) / 180)}%`,
          top: `${50 - r * 100 * Math.cos((a * Math.PI) / 180)}%`,
          animationDelay: `${d}s`,
        }}
        draggable={false}
      />
    ))}
  </div>
);

// Sunburst + one stone per decoded glyph (or a single stone with a golden quill for published riddles).
export const StoneCrest = ({
  glyphs,
  quill = false,
}: {
  glyphs?: Glyph[];
  quill?: boolean;
}) => {
  const { w } = useFit();
  const list = (glyphs ?? []).slice(0, 6);
  const n = Math.max(1, list.length);
  const size = Math.floor(
    Math.min(64, (w - 52 - 8 * (n - 1)) / (n * STONE_RATIO))
  );
  return (
    <div
      className="pointer-events-none relative flex h-[96px] items-center justify-center"
      aria-hidden="true"
    >
      <Rays className="top-1/2 left-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2" />
      {quill ? (
        <img
          src="/ui/stone-quill.webp"
          alt=""
          className="pop relative h-[92px] w-auto"
          style={{ animationDelay: '60ms' }}
          draggable={false}
        />
      ) : (
        <div className="relative flex items-center" style={{ gap: 8 }}>
          {list.map((g, i) => (
            <GlyphTile
              key={`${g}-${i}`}
              glyph={g}
              size={size}
              delay={120 + i * 140}
            />
          ))}
        </div>
      )}
    </div>
  );
};
