// Preloads UI sprites and icons gently in batches so Reddit's webview proxy never drops a screen transition.

const CORE_UI_ASSETS = [
  '/bg.webp',
  '/glyphs/stone.webp',
  '/ui/plaque.webp',
  '/ui/plank.webp',
  '/ui/ico-back.webp',
  '/ui/ico-check.webp',
  '/ui/ico-x.webp',
  '/ui/ico-eye.webp',
  '/ui/ico-bulb.webp',
  '/ui/ico-grid.webp',
  '/ui/medal-1.webp',
  '/ui/medal-2.webp',
  '/ui/medal-3.webp',
  '/ui/ribbon-decoded.webp',
  '/ui/ribbon-published.webp',
  '/ui/stone-glyph.webp',
  '/ui/stone-quill.webp',
  '/ui/crystal.webp',
  '/ui/lock.webp',
  '/ui/laurel-l.webp',
  '/ui/laurel-r.webp',
  '/ui/flake-s.webp',
  '/ui/flake-m.webp',
  '/ui/flake-l.webp',
  '/ui/spark-m.webp',
  '/ui/ico-alert.webp',
  '/ui/ico-bars.webp',
  '/ui/ico-chat.webp',
  '/ui/ico-circle.webp',
  '/ui/ico-copy.webp',
  '/ui/ico-crown.webp',
  '/ui/ico-feather.webp',
  '/ui/ico-fire.webp',
  '/ui/ico-flag.webp',
  '/ui/ico-heart.webp',
  '/ui/ico-help.webp',
  '/ui/ico-home.webp',
  '/ui/ico-image.webp',
  '/ui/ico-infinity.webp',
  '/ui/ico-info.webp',
  '/ui/ico-next.webp',
  '/ui/ico-pencil.webp',
  '/ui/ico-people.webp',
  '/ui/ico-play.webp',
  '/ui/ico-prev.webp',
  '/ui/ico-send.webp',
  '/ui/ico-share.webp',
  '/ui/ico-star.webp',
  '/ui/ico-timer.webp',
  '/ui/ico-trash.webp',
  '/ui/ico-user.webp',
];

let started = false;

export const preloadUiAssets = () => {
  if (started || typeof Image === 'undefined') return;
  started = true;

  const BATCH = 6;
  let idx = 0;

  const loadOne = (src: string, retries = 1) => {
    const img = new Image();
    img.onerror = () => {
      if (retries > 0) {
        setTimeout(() => loadOne(src, retries - 1), 350);
      }
    };
    img.src = src;
  };

  const pump = () => {
    const end = Math.min(idx + BATCH, CORE_UI_ASSETS.length);
    for (; idx < end; idx++) {
      const src = CORE_UI_ASSETS[idx];
      if (src) loadOne(src);
    }
    if (idx < CORE_UI_ASSETS.length) {
      setTimeout(pump, 160);
    }
  };

  pump();
};
