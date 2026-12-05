import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { UiImg } from './ui';

const H = 488; // minimum design height; taller posts get a taller canvas
const MAX_H = 760;
const MIN_W = 360;
const MAX_W = 520;

type Fit = { w: number; h: number; k: number };
const FitContext = createContext<Fit>({ w: 392, h: H, k: 1 });

// w, h = design-column size in design px (h is at least 488), k = size multiplier (1 on phones, up to 1.3 on wide posts).
export const useFit = () => useContext(FitContext);

// The frame fills the whole post (art + border); a design column of 488px height is
// scaled to the post height and centred, growing wider on wide posts instead of leaving gaps.
const FLAKES = [8, 21, 35, 48, 61, 74, 87, 14, 55, 92];
const SPARKS: [number, number][] = [
  [12, 14],
  [86, 20],
  [30, 8],
  [70, 11],
  [92, 46],
  [6, 40],
];

const Ambient = () => (
  <div
    className="pointer-events-none absolute inset-0 overflow-hidden"
    aria-hidden="true"
  >
    {FLAKES.map((x, i) => (
      <UiImg
        key={`f${i}`}
        src={i % 3 === 0 ? '/ui/flake-m.webp' : '/ui/flake-s.webp'}
        alt=""
        className="flake"
        style={{
          left: `${x}%`,
          width: i % 3 === 0 ? 14 : 9,
          ['--dx' as string]: `${(i % 2 ? 1 : -1) * (14 + i * 3)}px`,
          ['--dur' as string]: `${11 + (i % 5) * 2.5}s`,
          ['--del' as string]: `${-i * 1.7}s`,
        }}
      />
    ))}
    {SPARKS.map(([x, y], i) => (
      <UiImg
        key={`s${i}`}
        src="/ui/spark-m.webp"
        alt=""
        className="sparkle"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: 12 + (i % 3) * 3,
          ['--dur' as string]: `${2.4 + i * 0.5}s`,
          ['--del' as string]: `${-i * 0.9}s`,
        }}
      />
    ))}
  </div>
);

export const Stage = ({ children }: { children: ReactNode }) => {
  const host = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ scale: 0, w: 392, h: H, left: 0, top: 0 });

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const fit = () => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      const scale = Math.min(ch / H, cw / MIN_W);
      const w = Math.min(cw / scale, MAX_W);
      const h = Math.min(ch / scale, MAX_H);
      setM({
        scale,
        w,
        h,
        left: (cw - w * scale) / 2,
        top: (ch - h * scale) / 2,
      });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={host} className="frame">
      <Ambient />
      {m.scale > 0 && (
        <div
          className="absolute"
          style={{
            left: m.left,
            top: m.top,
            width: m.w,
            height: m.h,
            transform: `scale(${m.scale})`,
            transformOrigin: 'top left',
            ['--side' as string]: m.w < 420 ? '7%' : '12.3%',
          }}
        >
          <FitContext.Provider value={{ w: m.w, h: m.h, k: 1 }}>
            {children}
          </FitContext.Provider>
        </div>
      )}
    </div>
  );
};
