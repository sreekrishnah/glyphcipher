import { ChevronLeft, ChevronRight, Flag, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import type { RiddleCard } from '../../shared/api';
import { GlyphRow } from '../glyph';
import { toast } from '../toast';
import { DarkButton, GoldButton, Heading } from '../ui';

export const RiddlesView = ({
  riddles,
  loading,
  focusedId,
  onClearFocus,
  onUpdated,
  onDeleted,
  onGoScribe,
}: {
  riddles: RiddleCard[];
  loading: boolean;
  focusedId: string | null;
  onClearFocus: () => void;
  onUpdated: (card: RiddleCard) => void;
  onDeleted: (riddleId: string) => void;
  onGoScribe: () => void;
}) => {
  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState(false);
  // what the player tapped, per riddle: shown instantly, before the server answers
  const [picked, setPicked] = useState<Record<string, string>>({});

  if (loading && riddles.length === 0) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-[14px] font-semibold text-[#c8d6ff]">
        Loading community riddles…
      </div>
    );
  }

  if (riddles.length === 0) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[14px] px-[30px] text-center">
        <p className="text-[16px] font-bold text-[#eef3ff]">
          No riddles yet. Be the first!
        </p>
        <GoldButton
          onClick={onGoScribe}
          className="h-[46px] px-[26px] text-[18px]"
        >
          Write a Riddle
        </GoldButton>
      </div>
    );
  }

  const focusedIdx = focusedId
    ? riddles.findIndex((r) => r.id === focusedId)
    : -1;
  const activeIdx =
    focusedIdx >= 0 ? focusedIdx : Math.min(cursor, riddles.length - 1);
  const card = riddles[activeIdx] ?? riddles[0];
  if (!card) return null;
  const revealed = card.userAttempted || card.isMine;

  const call = async (url: string, init: RequestInit) => {
    setBusy(true);
    try {
      return await fetch(url, init);
    } catch {
      toast('Network error', 'error');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const submitChoice = async (choice: string) => {
    if (busy || revealed) return;
    const id = card.id;
    setPicked((p) => ({ ...p, [id]: choice }));
    const undo = () =>
      setPicked((p) => {
        const { [id]: _drop, ...rest } = p;
        return rest;
      });
    const r = await call('/api/scribe/attempt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ riddleId: card.id, choice }),
    });
    if (!r) return undo();
    const data: { riddle?: RiddleCard; correct?: boolean; message?: string } =
      await r.json();
    if (!r.ok || !data.riddle) {
      undo();
      toast(data.message ?? 'Could not submit answer', 'error');
      return;
    }
    onUpdated(data.riddle);
  };

  const handleReport = async () => {
    if (busy) return;
    const r = await call('/api/scribe/report', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ riddleId: card.id }),
    });
    if (!r?.ok) {
      if (r) toast('Could not submit report', 'error');
      return;
    }
    const data: { hidden?: boolean } = await r.json();
    toast(
      data.hidden ? 'Riddle hidden for review' : 'Reported to moderators',
      'ok'
    );
    if (data.hidden) onDeleted(card.id);
  };

  const handleDelete = async () => {
    if (busy || !card.isMine) return;
    const r = await call(`/api/scribe/${card.id}`, { method: 'DELETE' });
    if (!r?.ok) {
      if (r) toast('Could not delete riddle', 'error');
      return;
    }
    onDeleted(card.id);
    setCursor((p) => Math.max(0, p - 1));
    toast('Riddle deleted', 'ok');
  };

  const go = (d: number) => {
    onClearFocus();
    setCursor((activeIdx + d + riddles.length) % riddles.length);
  };

  return (
    <div className="absolute inset-x-[26px] top-[62px] bottom-[14px] flex flex-col">
      <Heading
        icon={<Users size={26} strokeWidth={1.8} />}
        sub={
          <>
            By{' '}
            <strong className="font-extrabold text-[#f6d98f]">
              {card.isSeeded ? card.authorName : `u/${card.authorName}`}
            </strong>
            {card.isSeeded && ' · starter riddle'}
          </>
        }
      >
        Community Riddle
      </Heading>

      <div className="parch parch-plain mt-[10px] flex justify-center rounded-[14px] py-[7px]">
        <GlyphRow
          glyphs={card.glyphs}
          size={card.glyphs.length > 4 ? 40 : 48}
          gap={6}
        />
      </div>

      <div className="mt-[10px] flex flex-col gap-[7px]">
        {card.choices.map((choice) => {
          const mine = picked[card.id] === choice;
          const truth = revealed && card.correctChoice === choice;
          const wrongPick = revealed && mine && !truth;
          const pending = !revealed && mine;
          const faded =
            (revealed || Boolean(picked[card.id])) && !truth && !mine;
          return (
            <button
              key={choice}
              type="button"
              disabled={busy || revealed}
              onClick={() => void submitChoice(choice)}
              className={`flex h-[38px] items-center gap-[10px] rounded-full px-[14px] text-left text-[14.5px] font-bold transition-opacity ${
                truth
                  ? 'gold'
                  : wrongPick
                    ? 'dark-btn !border-[#e06a78] !bg-none !bg-[#5a1f2e]'
                    : pending
                      ? 'dark-btn !border-[#f6c25a] !bg-none !bg-[#3a3a5c]'
                      : 'dark-btn'
              } ${faded ? 'opacity-60' : ''}`}
            >
              <span
                className={`flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full border-2 ${
                  truth
                    ? 'border-[#3b2208]'
                    : wrongPick
                      ? 'border-[#ff9aa6]'
                      : pending
                        ? 'border-[#f6c25a]'
                        : 'border-[#9fb4e6]'
                }`}
              >
                {truth && (
                  <span className="h-[7px] w-[7px] rounded-full bg-[#3b2208]" />
                )}
                {wrongPick && (
                  <span className="text-[11px] leading-none font-extrabold text-[#ff9aa6]">
                    ✕
                  </span>
                )}
                {pending && (
                  <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-[#f6c25a]" />
                )}
              </span>
              <span className="truncate">{choice}</span>
            </button>
          );
        })}
      </div>

      <p
        className={`mt-[6px] truncate text-center text-[12px] font-semibold ${
          revealed && !card.isMine
            ? card.userSolved
              ? 'text-[#7ee0a0]'
              : 'text-[#ff9aa6]'
            : 'text-[#c8d6ff]'
        }`}
      >
        {revealed
          ? `${card.isMine ? 'Your riddle' : card.userSolved ? 'Correct!' : 'Not quite'} · ${
              card.solveRate === null
                ? 'no attempts yet'
                : `${card.solveRate}% solved · ${card.attempts} ${card.attempts === 1 ? 'try' : 'tries'}`
            }`
          : busy
            ? 'Checking…'
            : 'Tap the matching English meaning'}
      </p>

      <div className="mt-auto flex items-center justify-between">
        <DarkButton
          onClick={() => go(-1)}
          icon={<ChevronLeft size={16} />}
          className="h-[38px] w-[88px] text-[14.5px]"
        >
          Prev
        </DarkButton>
        <div className="flex items-center gap-[10px]">
          <span className="text-[15px] font-extrabold tabular-nums">
            {activeIdx + 1} / {riddles.length}
          </span>
          <button
            type="button"
            onClick={card.isMine ? handleDelete : handleReport}
            disabled={busy}
            aria-label={card.isMine ? 'Delete riddle' : 'Report riddle'}
            className="text-[#9fb4e6]"
          >
            {card.isMine ? <Trash2 size={16} /> : <Flag size={16} />}
          </button>
        </div>
        <DarkButton
          onClick={() => go(1)}
          className="h-[38px] w-[88px] flex-row-reverse text-[14.5px]"
          icon={<ChevronRight size={16} />}
        >
          Next
        </DarkButton>
      </div>
    </div>
  );
};
