import {
  Clipboard,
  Image as ImageIcon,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from '../toast';
import { ToastHost } from '../ToastHost';
import { buildShareCard, shareText, type ShareData } from '../share';
import { copyText, DarkButton, GoldButton } from '../ui';

type Card = { blob: Blob; url: string };

// Full-screen dark overlay (portalled to <body> so it covers the whole post, tab bar included):
// the generated card and every way to send it, with an X to close.
export const ShareSheet = ({
  data,
  permalink,
  onClose,
}: {
  data: ShareData;
  permalink: string | null;
  onClose: () => void;
}) => {
  const [card, setCard] = useState<Card | null>(null);
  const [failed, setFailed] = useState(false);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const text = shareText(data, permalink);
  const canShare = typeof navigator.share === 'function';
  const canCopyImage =
    typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write);

  useEffect(() => {
    let off = false;
    let url = '';
    buildShareCard(data)
      .then((blob) => {
        if (off) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      })
      .catch(() => {
        if (!off) setFailed(true);
      });
    return () => {
      off = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const nativeShare = async () => {
    try {
      const file = card
        ? new File([card.blob], 'glyph-cipher.png', { type: 'image/png' })
        : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          text,
          title: `GLYPH CIPHER #${data.day}`,
        });
      } else {
        await navigator.share({ text, title: `GLYPH CIPHER #${data.day}` });
      }
    } catch (e) {
      // the user closing the native sheet is not an error
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        toast('Sharing is not available here', 'error');
    }
  };

  const copyImage = async () => {
    if (!card) return;
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': card.blob }),
      ]);
      toast('Image copied', 'ok');
    } catch {
      toast('Could not copy the image', 'error');
    }
  };

  // Real Reddit comment written as the player; if Reddit refuses, the result is copied instead.
  const postToThread = async () => {
    if (posting || posted) return;
    setPosting(true);
    try {
      const r = await fetch('/api/share-comment', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day: data.day }),
      });
      if (r.ok) {
        setPosted(true);
        toast('Posted to the thread', 'ok');
      } else {
        const j: { message?: string } = await r.json().catch(() => ({}));
        if (r.status === 409) setPosted(true);
        else await copyText(text);
        toast(
          r.status === 409
            ? 'Already posted to the thread'
            : `${j.message ?? 'Could not post'} Result copied instead.`,
          r.status === 409 ? 'info' : 'error'
        );
      }
    } catch {
      toast('Network error', 'error');
    } finally {
      setPosting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center overflow-y-auto bg-[rgba(2,4,14,0.96)] px-[18px] py-[14px]"
      onClick={onClose}
      style={{
        fontFamily: '"Nunito Variable", system-ui, sans-serif',
        color: '#fff',
      }}
    >
      <ToastHost className="fixed top-[60px]" />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="fixed top-[12px] right-[12px] z-10 flex h-[40px] w-[40px] items-center justify-center rounded-full border border-[rgba(190,205,245,0.45)] bg-[rgba(20,32,72,0.85)] active:scale-95"
      >
        <X size={22} />
      </button>
      <div
        className="my-auto flex w-full max-w-[420px] flex-col items-center gap-[12px] py-[44px]"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-[18px] font-extrabold">Share your result</p>
        <div className="flex items-center justify-center">
          {card ? (
            <img
              src={card.url}
              alt="Result card"
              className="pop w-auto rounded-[14px] border border-[rgba(190,205,245,0.4)]"
              style={{
                maxHeight: 'clamp(120px, calc(100dvh - 310px), 560px)',
                maxWidth: '100%',
              }}
            />
          ) : (
            <p className="blink py-[60px] text-[14px] font-bold text-[#c8d6ff]">
              {failed ? 'Could not draw the card' : 'Making your card…'}
            </p>
          )}
        </div>
        <div className="grid w-full grid-cols-2 gap-[8px]">
          {canShare && (
            <GoldButton
              onClick={() => void nativeShare()}
              icon={<Share2 size={18} />}
              className="col-span-2 h-[44px] text-[18px]"
            >
              Share…
            </GoldButton>
          )}
          {canCopyImage && (
            <DarkButton
              onClick={() => void copyImage()}
              icon={<ImageIcon size={16} />}
              className="h-[38px] text-[14px]"
            >
              Copy image
            </DarkButton>
          )}
          <DarkButton
            onClick={() => void copyText(text)}
            icon={<Clipboard size={16} />}
            className="h-[38px] text-[14px]"
          >
            Copy text
          </DarkButton>
          <DarkButton
            onClick={() => void postToThread()}
            disabled={posting || posted}
            icon={<MessageCircle size={16} />}
            className={`h-[38px] text-[14px] ${canCopyImage ? 'col-span-2' : ''}`}
          >
            {posted
              ? 'Posted to thread'
              : posting
                ? 'Posting…'
                : 'Post as comment'}
          </DarkButton>
        </div>
      </div>
    </div>,
    document.body
  );
};
