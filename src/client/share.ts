import { fmtTime } from './ui';

export type ShareData = {
  day: number;
  name: string;
  seconds: number;
  wrong: number;
  tries: number;
  streak: number;
  rank: number | null;
};

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

type Ctx = CanvasRenderingContext2D;

const roundRect = (
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

export const shareText = (d: ShareData, link: string | null): string =>
  [
    `GLYPH CIPHER #${d.day} · The ${d.name}`,
    `${d.seconds > 0 ? `Decoded in ${fmtTime(d.seconds)} · ${d.wrong} wrong` : 'Decoded'} · streak ${d.streak}${d.rank ? ` · #${d.rank} today` : ''}`,
    `Can you read it?${link ? ` ${link}` : ''}`,
  ].join('\n');

// Snow overhang in a top corner (dir 1 = left corner, -1 = right corner).
const snowCap = (ctx: Ctx, W: number, dir: 1 | -1) => {
  const lumps: [number, number, number][] = [
    [30, 10, 86],
    [120, 0, 70],
    [200, -6, 52],
    [260, -14, 36],
  ];
  const g = ctx.createLinearGradient(0, 0, 0, 100);
  g.addColorStop(0, '#f1f5ff');
  g.addColorStop(1, '#a9b8ee');
  ctx.fillStyle = g;
  for (const [x, y, r] of lumps) {
    ctx.beginPath();
    ctx.arc(dir === 1 ? x : W - x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
};

// One golden laurel branch; dir 1 bulges to the left of (x, y), -1 to the right.
const laurel = (ctx: Ctx, x: number, y: number, dir: 1 | -1) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const [x0, y0] = [18, 56];
  const [cx, cy] = [-34, 0];
  const [x1, y1] = [10, -58];
  ctx.strokeStyle = '#f2b84b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  const leaf = ctx.createLinearGradient(-30, -50, 10, 50);
  leaf.addColorStop(0, '#ffe08c');
  leaf.addColorStop(1, '#e8981f');
  ctx.fillStyle = leaf;
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.6) / 7.4;
    const px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const py = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const tx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const ty = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const ang = Math.atan2(ty, tx);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        px + Math.cos(ang + (side * Math.PI) / 2) * 11,
        py + Math.sin(ang + (side * Math.PI) / 2) * 11,
        17,
        7.5,
        ang + side * 0.6,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
};

type IconKind = 'try' | 'streak' | 'done' | 'time';

const drawIcon = (ctx: Ctx, kind: IconKind, cx: number, cy: number) => {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#eef3ff';
  ctx.lineWidth = 5;
  if (kind === 'try') {
    ctx.beginPath();
    ctx.arc(cx, cy, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 22, cy - 22);
    ctx.stroke();
  } else if (kind === 'streak') {
    const g = ctx.createLinearGradient(0, cy - 26, 0, cy + 26);
    g.addColorStop(0, '#ffd75e');
    g.addColorStop(1, '#f2761d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 28);
    ctx.bezierCurveTo(cx + 26, cy - 8, cx + 24, cy + 26, cx, cy + 26);
    ctx.bezierCurveTo(cx - 24, cy + 26, cx - 24, cy, cx - 8, cy - 10);
    ctx.bezierCurveTo(cx - 6, cy - 2, cx - 2, cy - 4, cx + 2, cy - 28);
    ctx.fill();
  } else if (kind === 'done') {
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy + 2);
    ctx.lineTo(cx - 6, cy + 16);
    ctx.lineTo(cx + 22, cy - 16);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy + 3);
    ctx.lineTo(cx, cy - 8);
    ctx.moveTo(cx - 7, cy - 24);
    ctx.lineTo(cx + 7, cy - 24);
    ctx.stroke();
  }
  ctx.restore();
};

// Spoiler-free result card (no answer glyphs): time, tries and streak only.
export const buildShareCard = async (d: ShareData): Promise<Blob> => {
  const W = 900;
  const H = 1260;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  await document.fonts
    .load('800 60px "Nunito Variable"')
    .catch(() => undefined);
  await document.fonts
    .load('700 30px "Nunito Variable"')
    .catch(() => undefined);
  const font = (w: number, px: number) =>
    `${w} ${px}px "Nunito Variable", system-ui, sans-serif`;
  const [plaque, ribbon, treeL, treeM] = await Promise.all([
    loadImg('/ui/plaque.webp'),
    loadImg('/ui/ribbon-decoded.webp'),
    loadImg('/ui/tree-l.webp'),
    loadImg('/ui/tree-m.webp'),
  ]);

  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1230');
  bg.addColorStop(0.55, '#14275a');
  bg.addColorStop(1, '#223c80');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = `rgba(220,232,255,${0.2 + ((i * 7) % 5) / 10})`;
    ctx.fillRect((i * 197) % W, (i * 331) % 860, 3, 3);
  }
  snowCap(ctx, W, 1);
  snowCap(ctx, W, -1);

  // snowy ground + trees in the bottom corners
  const mound = ctx.createLinearGradient(0, H - 150, 0, H);
  mound.addColorStop(0, '#cfd9ff');
  mound.addColorStop(1, '#7f93d6');
  ctx.fillStyle = mound;
  for (const [x, r] of [
    [60, 120],
    [840, 120],
    [200, 80],
    [700, 80],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x, H + 20, r * 1.6, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tl = (150 / treeL.width) * treeL.height;
  ctx.drawImage(treeL, 8, H - tl - 24, 150, tl);
  ctx.drawImage(treeL, W - 158, H - tl - 24, 150, tl);
  const tm = (84 / treeM.width) * treeM.height;
  ctx.drawImage(treeM, 150, H - tm - 20, 84, tm);
  ctx.drawImage(treeM, W - 234, H - tm - 20, 84, tm);

  ctx.textAlign = 'center';

  // brand plaque + title
  const pw = 540;
  const ph = (pw / plaque.width) * plaque.height;
  ctx.drawImage(plaque, (W - pw) / 2, 56, pw, ph);
  const title = `#${d.day} · The ${d.name}`;
  let tsize = 58;
  ctx.font = font(800, tsize);
  while (ctx.measureText(title).width > 780 && tsize > 34) {
    tsize -= 2;
    ctx.font = font(800, tsize);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, W / 2, 56 + ph + 84);

  // "Today's Puzzle" divider
  const dy = 56 + ph + 150;
  ctx.fillStyle = '#9fb4e6';
  ctx.font = font(700, 36);
  ctx.fillText("Today's Puzzle", W / 2, dy + 12);
  ctx.strokeStyle = 'rgba(159,180,230,0.7)';
  ctx.lineWidth = 3;
  for (const [a, b] of [
    [130, 320],
    [580, 770],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(a, dy);
    ctx.lineTo(b, dy);
    ctx.stroke();
  }

  // big ribbon
  const rw = 780;
  const rh = (rw / ribbon.width) * ribbon.height;
  const ry = dy + 40;
  ctx.drawImage(ribbon, (W - rw) / 2, ry, rw, rh);

  // check badge between laurels
  const by = ry + rh + 90;
  laurel(ctx, W / 2 - 128, by, 1);
  laurel(ctx, W / 2 + 128, by, -1);
  const bs = 130;
  const bx = W / 2 - bs / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(110,255,150,0.55)';
  ctx.shadowBlur = 36;
  roundRect(ctx, bx, by - bs / 2, bs, bs, 34);
  ctx.fillStyle = '#3a4054';
  ctx.fill();
  ctx.restore();
  const gg = ctx.createLinearGradient(0, by - bs / 2, 0, by + bs / 2);
  gg.addColorStop(0, '#3ea35f');
  gg.addColorStop(1, '#16452b');
  roundRect(ctx, bx + 9, by - bs / 2 + 9, bs - 18, bs - 18, 26);
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = '#ffd75e';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#ffe486';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 28, by + 2);
  ctx.lineTo(W / 2 - 8, by + 24);
  ctx.lineTo(W / 2 + 30, by - 22);
  ctx.stroke();
  ctx.restore();

  // stat chips (icon above the label)
  const timed = d.seconds > 0;
  const chips: [IconKind, string][] = [
    ['try', `${d.tries} ${d.tries === 1 ? 'try' : 'tries'}`],
    ['streak', `Streak ${d.streak}`],
    timed ? ['time', fmtTime(d.seconds)] : ['done', 'Decoded'],
  ];
  const cw = 250;
  const cg = 24;
  const cx0 = (W - (3 * cw + 2 * cg)) / 2;
  const cy = by + bs / 2 + 40;
  chips.forEach(([kind, label], i) => {
    const x = cx0 + i * (cw + cg);
    roundRect(ctx, x, cy, cw, 112, 30);
    ctx.fillStyle = 'rgba(16,30,72,0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,190,238,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawIcon(ctx, kind, x + cw / 2, cy + 36);
    ctx.fillStyle = '#eef3ff';
    ctx.font = font(800, 34);
    ctx.fillText(label, x + cw / 2, cy + 92);
  });

  let fy = cy + 112 + 56;
  if (d.rank) {
    ctx.fillStyle = '#ffd37a';
    ctx.font = font(800, 34);
    ctx.fillText(`#${d.rank} on today's board`, W / 2, fy);
    fy += 56;
  }
  ctx.fillStyle = '#f6c25a';
  ctx.font = font(800, 52);
  ctx.fillText('Can you read it?', W / 2, fy + 12);
  ctx.fillStyle = '#c8d6ff';
  ctx.font = font(700, 33);
  ctx.fillText('Play GLYPH CIPHER on Reddit', W / 2, fy + 64);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('toBlob failed'))),
      'image/png'
    )
  );
};
