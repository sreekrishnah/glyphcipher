import type { Glyph } from '../shared/glyphs';
import { sfx } from './sound';
import { UiImg } from './ui';

// Glyph art: glow-on-black WebPs, blended with `screen` so only the amber glow shows on the stone.
export const GlyphImg = ({ glyph, size }: { glyph: Glyph; size: number }) => (
  <UiImg
    src={`/glyphs/${glyph}.webp`}
    alt=""
    width={size}
    height={size}
    style={{ mixBlendMode: 'screen' }}
  />
);

// stone.webp is 189x147
export const STONE_RATIO = 1.286;

// Every glyph sits on its own snow-capped stone. `size` is the stone height.
export const GlyphTile = ({
  glyph,
  size = 44,
  highlighted = false,
  onClick,
  label,
  delay,
}: {
  glyph: Glyph;
  size?: number;
  highlighted?: boolean;
  onClick?: () => void;
  label?: string;
  delay?: number;
}) => {
  const cls = `tile pop inline-flex shrink-0 items-center justify-center ${highlighted ? 'tile-hl' : ''}`;
  const style = {
    width: Math.round(size * STONE_RATIO),
    height: size,
    animationDelay: `${delay ?? 0}ms`,
  };
  const inner = (
    <span className="mt-[14%]">
      <GlyphImg glyph={glyph} size={Math.round(size * 0.78)} />
    </span>
  );
  return onClick ? (
    <button
      type="button"
      onClick={() => {
        sfx('tap');
        onClick();
      }}
      aria-label={label ?? glyph}
      style={style}
      className={`${cls} active:scale-95`}
    >
      {inner}
    </button>
  ) : (
    <span role="img" aria-label={glyph} style={style} className={cls}>
      {inner}
    </span>
  );
};

export const GlyphRow = ({
  glyphs,
  size = 44,
  gap = 6,
  highlightIndices,
  stagger = 70,
}: {
  glyphs: Glyph[];
  size?: number;
  gap?: number;
  highlightIndices?: number[];
  stagger?: number;
}) => (
  <div className="flex items-center" style={{ gap }}>
    {glyphs.map((g, i) => (
      <GlyphTile
        key={`${g}-${i}`}
        glyph={g}
        size={size}
        delay={i * stagger}
        highlighted={highlightIndices?.includes(i) ?? false}
      />
    ))}
  </div>
);
