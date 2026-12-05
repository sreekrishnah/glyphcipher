import { useState } from 'react';
import type { RiddleCard } from '../../shared/api';
import { GlyphRow } from '../glyph';
import { topLiked } from '../../shared/rules';
import { Celebrate } from '../Celebrate';
import { toast } from '../toast';
import { DarkButton, GoldButton, Heading, Ico } from '../ui';

export const RiddlesView = ({
  riddles,
  loading,
  focusedId,
  onClearFocus,
  onUpdated,
  onDeleted,
  onGoScribe,
  onTop,
}: {
  riddles: RiddleCard[];
  loading: boolean;
  focusedId: string | null;
  onClearFocus: () => void;
  onUpdated: (card: RiddleCard) => void;
  onDeleted: (riddleId: string) => void;
  onGoScribe: () => void;
  onTop: () => void;
}) => {
  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState(false);
  const [cheer, setCheer] = useState(0);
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
    if (data.correct) setCheer((n) => n + 1);
  };

  const handleLike = async () => {
    if (busy || card.isMine) return;
    const before = card;
    // optimistic: flip the heart now, roll back if the server refuses
    onUpdated({
      ...card,
      likedByMe: !card.likedByMe,
      likes: Math.max(0, card.likes + (card.likedByMe ? -1 : 1)),
    });
    const r = await call('/api/scribe/like', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ riddleId: card.id }),
    });
    if (!r) return onUpdated(before);
    const data: { likes?: number; likedByMe?: boolean; message?: string } =
      await r.json();
    if (!r.ok || data.likes === undefined) {
      onUpdated(before);
      toast(data.message ?? 'Could not like riddle', 'error');
      return;
    }
    onUpdated({
      ...card,
      likes: data.likes,
      likedByMe: data.likedByMe === true,
    });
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
    <div className="absolute inset-x-(--side) top-[62px] bottom-[14px] flex flex-col">
      {cheer > 0 && (
        <Celebrate key={cheer} text="Correct!" sub="You cracked it" />
      )}
      <Heading
        icon={<Ico name="people" size={32} />}
        sub={
          <>
            By{' '}
            <strong className="font-extrabold text-[#f6d98f]">
              {card.isSeeded ? card.authorName : `u/${card.authorName}`}
            </strong>
            {card.isSeeded && ' · starter riddle'}
            {card.id === topLiked(riddles)?.id && (
              <>
                {' · '}
                <Ico
                  name="star"
                  size={18}
                  className="inline-block align-middle"
                />{' '}
                Players’ Pick
              </>
            )}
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
          // your own right answer turns green; when you miss, the right one shows in the wood/gold style
          const hit = truth && card.userSolved === true && !card.isMine;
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
                hit
                  ? 'choice-ok pop'
                  : wrongPick
                    ? 'choice-bad pop'
                    : truth
                      ? 'gold pop'
                      : pending
                        ? 'dark-btn !border-[#f6c25a] !bg-none !bg-[#3a3a5c]'
                        : 'dark-btn'
              } ${faded ? 'opacity-60' : ''}`}
            >
              <span
                className={`flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border-2 ${
                  hit
                    ? 'border-[#86efac]'
                    : wrongPick
                      ? 'border-[#ff9aa6]'
                      : truth
                        ? 'border-[#3b2208]'
                        : pending
                          ? 'border-[#f6c25a]'
                          : 'border-[#9fb4e6]'
                }`}
              >
                {(hit || wrongPick || truth) && (
                  <span
                    className={`h-[9px] w-[9px] rounded-full ${truth && !hit ? 'bg-[#3b2208]' : 'bg-white'}`}
                  />
                )}
                {pending && (
                  <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-[#f6c25a]" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{choice}</span>
              {hit && <Ico name="check" size={26} />}
              {wrongPick && <Ico name="x" size={22} />}
              {truth && !hit && <Ico name="check" size={26} />}
            </button>
          );
        })}
      </div>

      <div className="mt-[8px] flex items-center justify-center gap-[10px]">
        {revealed && !card.isMine ? (
          <div
            className={`pop flex min-h-[46px] min-w-0 flex-1 items-center gap-[10px] rounded-[16px] px-[12px] ${
              card.userSolved
                ? 'gold win-pulse'
                : 'panel !border-[#e06a78] !bg-[#4a1a28]'
            }`}
          >
            <span
              className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full ${
                card.userSolved
                  ? 'bg-[#3b2208] text-[#ffd37a]'
                  : 'bg-[#7f1d3a] text-[#ffd3da]'
              }`}
            >
              {card.userSolved ? (
                <Ico name="crown" size={24} />
              ) : (
                <Ico name="x" size={22} />
              )}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block text-[17px] font-extrabold">
                {card.userSolved ? 'Correct!' : 'Not quite'}
              </span>
              <span
                className={`block truncate text-[12px] font-bold ${card.userSolved ? 'text-[#4a3010]' : 'text-[#ffb3be]'}`}
              >
                {card.userSolved
                  ? 'You decoded it'
                  : 'Right answer shown in gold'}
                {card.userSolved && card.solveRate !== null
                  ? ` · ${card.solveRate}% solved`
                  : ''}
              </span>
            </span>
          </div>
        ) : (
          <p className="min-w-0 flex-1 truncate text-center text-[12.5px] font-bold text-[#eef3ff] drop-shadow-[0_1px_4px_rgba(4,8,24,0.95)]">
            {revealed
              ? `Your riddle · ${
                  card.solveRate === null
                    ? 'no attempts yet'
                    : `${card.solveRate}% solved · ${card.attempts} ${card.attempts === 1 ? 'try' : 'tries'}`
                }`
              : busy
                ? 'Checking…'
                : 'Tap the matching English meaning'}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleLike()}
          disabled={busy || card.isMine}
          aria-pressed={card.likedByMe}
          aria-label={card.likedByMe ? 'Unlike riddle' : 'Like riddle'}
          className={`hit flex h-[40px] shrink-0 items-center gap-[6px] rounded-full border px-[12px] text-[14.5px] font-extrabold tabular-nums transition-transform active:scale-95 ${
            card.likedByMe
              ? 'border-[#ff7a90] bg-[#4a1a28] text-[#ffd3da] shadow-[0_0_12px_rgba(255,122,144,0.45)]'
              : 'dark-btn text-[#eef3ff]'
          }`}
        >
          <Ico
            name="heart"
            size={22}
            className={
              card.likedByMe
                ? 'brightness-125 drop-shadow-[0_0_6px_rgba(255,122,144,0.9)]'
                : ''
            }
          />
          <span>{card.likes}</span>
        </button>
      </div>

      <div className="mt-auto flex items-center justify-between">
        <DarkButton
          onClick={() => go(-1)}
          icon={<Ico name="prev" size={18} />}
          className="hit h-[38px] w-[88px] text-[14.5px]"
        >
          Prev
        </DarkButton>
        <div className="flex items-center gap-[10px]">
          <button
            type="button"
            onClick={onTop}
            aria-label="Top Scribes"
            className="hit flex items-center justify-center"
          >
            <Ico name="crown" size={22} />
          </button>
          <span className="text-[15px] font-extrabold tabular-nums">
            {activeIdx + 1} / {riddles.length}
          </span>
          <button
            type="button"
            onClick={card.isMine ? handleDelete : handleReport}
            disabled={busy}
            aria-label={card.isMine ? 'Delete riddle' : 'Report riddle'}
            className="hit flex items-center justify-center"
          >
            {card.isMine ? (
              <Ico name="trash" size={20} />
            ) : (
              <Ico name="flag" size={20} />
            )}
          </button>
        </div>
        <DarkButton
          onClick={() => go(1)}
          className="hit h-[38px] w-[88px] flex-row-reverse text-[14.5px]"
          icon={<Ico name="next" size={18} />}
        >
          Next
        </DarkButton>
      </div>
    </div>
  );
};
