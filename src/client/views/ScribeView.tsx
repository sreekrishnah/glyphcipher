import { ChevronLeft, ChevronRight, Send, Trash2, X } from 'lucide-react';
import { sfx } from '../sound';
import { toast } from '../toast';
import { useState } from 'react';
import {
  ALL_GLYPHS,
  renderMeaning,
  specForDay,
  type Glyph,
} from '../../shared/glyphs';
import type { RiddleCard } from '../../shared/api';
import { StoneCrest } from '../backdrop';
import { GlyphRow, GlyphTile, STONE_RATIO } from '../glyph';
import { useFit } from '../stage';
import { DarkButton, GoldButton, Heading, Ico, UiImg } from '../ui';

const PAGE = 4;

// Writing riddles reveals a language's rules and meanings, so it opens once the day's puzzle is decoded.
export const ScribeGate = ({ onPlay }: { onPlay: () => void }) => (
  <div className="absolute inset-x-(--side) top-[70px] bottom-[20px] flex flex-col items-center justify-center gap-[14px] text-center">
    <UiImg src="/ui/lock.webp" alt="" className="h-[64px] w-auto" />
    <h2 className="title-cream text-[24px] leading-tight font-extrabold">
      Riddles open after you decode
    </h2>
    <p className="text-[15px] leading-snug font-semibold text-[#c8d6ff]">
      Solve today’s puzzle first, then write your own glyph sentence for the
      community.
    </p>
    <GoldButton onClick={onPlay} className="h-[46px] px-[28px] text-[18px]">
      Play Today’s Puzzle
    </GoldButton>
  </div>
);

export const ScribeView = ({
  day,
  languageName,
  onPublished,
  onDeleted,
  onViewInRiddles,
}: {
  day: number;
  languageName: string;
  onPublished: (riddle: RiddleCard) => void;
  onDeleted: (riddleId: string) => void;
  onViewInRiddles: (riddleId: string) => void;
}) => {
  const { w } = useFit();
  const pickSize = Math.floor(Math.min(54, (w - 126) / (4 * STONE_RATIO)));
  const [draft, setDraft] = useState<Glyph[]>([]);
  const [page, setPage] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [published, setPublished] = useState<RiddleCard | null>(null);

  const spec = specForDay(day);
  const parsedMeaning = draft.length > 0 ? spec.parse(draft) : null;
  const pages = Math.ceil(ALL_GLYPHS.length / PAGE);
  const shown = ALL_GLYPHS.slice(page * PAGE, page * PAGE + PAGE);

  const appendGlyph = (g: Glyph) => {
    if (draft.length >= 6) {
      toast('Max 6 glyphs per riddle', 'error');
      return;
    }
    setDraft((prev) => [...prev, g]);
  };

  const publish = async () => {
    if (!parsedMeaning || publishing) return;
    setPublishing(true);
    try {
      const r = await fetch('/api/scribe/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ glyphs: draft, day }),
      });
      const data: { riddle?: RiddleCard; message?: string } = await r.json();
      if (!r.ok || !data.riddle) {
        toast(data.message ?? 'Could not publish riddle', 'error');
        return;
      }
      setPublished(data.riddle);
      sfx('publish');
      setDraft([]);
      onPublished(data.riddle);
    } catch {
      toast('Network error while publishing', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async () => {
    if (!published || deleting) return;
    setDeleting(true);
    try {
      const r = await fetch(`/api/scribe/${published.id}`, {
        method: 'DELETE',
      });
      if (!r.ok) {
        toast('Could not delete riddle', 'error');
        return;
      }
      const id = published.id;
      setPublished(null);
      onDeleted(id);
      toast('Riddle deleted', 'ok');
    } catch {
      toast('Network error while deleting', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (published) {
    const cells: [string, string][] = [
      [String(published.solves), 'solves'],
      [String(published.attempts), 'attempts'],
      [
        published.solveRate === null ? '—' : `${published.solveRate}%`,
        'solve rate',
      ],
    ];
    return (
      <div className="absolute inset-x-(--side) top-[56px] bottom-[14px] flex flex-col">
        <div className="-mb-[16px]">
          <StoneCrest quill />
        </div>
        <div
          className="drop-in -mt-[14px] flex justify-center"
          style={{ animationDelay: '500ms' }}
        >
          <UiImg
            src="/ui/ribbon-published.webp"
            alt="Riddle Published!"
            className="h-[70px] w-auto"
          />
        </div>
        <p className="mt-[8px] text-center text-[14.5px] leading-snug font-semibold text-[#eef3ff]">
          Your riddle is live. Others can now
          <br />
          decode it in the Riddles tab.
        </p>
        <div className="parch parch-plain mt-[8px] flex justify-center rounded-[14px] py-[6px]">
          <GlyphRow glyphs={published.glyphs} size={38} gap={6} />
        </div>
        <div className="panel mt-[10px] grid grid-cols-3 rounded-[16px] py-[8px] text-center">
          {cells.map(([v, l], i) => (
            <div
              key={l}
              className={
                i > 0 ? 'border-l border-[rgba(190,205,245,0.25)]' : ''
              }
            >
              <div className="text-[21px] leading-tight font-extrabold">
                {v}
              </div>
              <div className="text-[12px] font-semibold text-[#c8d6ff]">
                {l}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-auto flex gap-[12px]">
          <DarkButton
            onClick={handleDelete}
            disabled={deleting}
            icon={<Trash2 size={16} />}
            className="h-[44px] w-[112px] text-[15px]"
          >
            {deleting ? '…' : 'Delete'}
          </DarkButton>
          <GoldButton
            onClick={() => onViewInRiddles(published.id)}
            className="h-[44px] flex-1 text-[17px]"
          >
            View in Riddles
          </GoldButton>
        </div>
      </div>
    );
  }

  const state = draft.length === 0 ? 'idle' : parsedMeaning ? 'ok' : 'bad';
  const pill = {
    idle: 'border-[rgba(190,205,245,0.3)] bg-[rgba(14,24,56,0.7)] text-[#c8d6ff]',
    ok: 'border-[#4ade80]/70 bg-[#14532d]/70 text-[#c9f7d9]',
    bad: 'border-[#fb7185]/60 bg-[#7f1d3a]/60 text-[#ffd3da]',
  }[state];

  return (
    <div className="absolute inset-x-(--side) top-[62px] bottom-[14px] flex flex-col">
      <Heading
        icon={<Ico name="feather" size={28} />}
        sub={`Write a sentence in ${languageName}`}
      >
        Become a Scribe
      </Heading>

      <div className="panel mt-[10px] flex min-h-[68px] items-center justify-between gap-[8px] rounded-[16px] px-[12px]">
        <div className="flex flex-1 flex-wrap items-center justify-center gap-[6px]">
          {draft.length === 0 ? (
            <span className="text-[13.5px] font-semibold text-[#9fb4e6]">
              Tap glyphs below (2–6)
            </span>
          ) : (
            draft.map((g, i) => (
              <GlyphTile
                key={`${g}-${i}`}
                glyph={g}
                size={draft.length > 4 ? 42 : 52}
                onClick={() => setDraft((p) => p.filter((_, j) => j !== i))}
              />
            ))
          )}
        </div>
        {draft.length > 0 && (
          <button
            type="button"
            onClick={() => setDraft([])}
            aria-label="Clear glyphs"
            className="hit flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full border border-[rgba(190,205,245,0.4)] text-[#e8f0ff]"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div
        className={`mt-[8px] truncate rounded-full border px-[12px] py-[5px] text-center text-[13.5px] font-bold ${pill}`}
      >
        {state === 'idle'
          ? spec.tagline
          : state === 'ok' && parsedMeaning
            ? `Valid · Meaning: ${renderMeaning(parsedMeaning)}`
            : 'Not valid yet — follow the rules below'}
      </div>

      <div className="mt-[8px] flex items-center justify-between gap-[2px]">
        <button
          type="button"
          aria-label="Previous glyphs"
          onClick={() => setPage((p) => (p - 1 + pages) % pages)}
          className="hit flex items-center justify-center"
        >
          <ChevronLeft size={24} />
        </button>
        <div className="flex gap-[6px]">
          {shown.map((g) => (
            <div key={g} className="flex flex-col items-center gap-[3px]">
              <GlyphTile
                glyph={g}
                size={pickSize}
                onClick={() => appendGlyph(g)}
              />
              <span className="text-[11.5px] font-bold text-[#e8f0ff]">
                {g}
              </span>
            </div>
          ))}
        </div>
        <button
          type="button"
          aria-label="Next glyphs"
          onClick={() => setPage((p) => (p + 1) % pages)}
          className="hit flex items-center justify-center"
        >
          <ChevronRight size={24} />
        </button>
      </div>
      <div className="mt-[6px] flex justify-center gap-[6px]">
        {Array.from({ length: pages }).map((_, i) => (
          <span
            key={i}
            className={`h-[7px] rounded-full ${i === page ? 'w-[18px] bg-[#f6c25a]' : 'w-[7px] bg-[#4f6db1]'}`}
          />
        ))}
      </div>

      <div className="panel mt-[8px] mb-[8px] rounded-[16px] px-[12px] py-[6px]">
        <p className="mb-[2px] text-[11.5px] font-extrabold tracking-wide text-[#f6d98f] uppercase">
          Rules of {languageName}
        </p>
        {spec.rules.map((r) => (
          <p
            key={r}
            className="truncate text-[12.5px] leading-[1.45] font-semibold text-[#dbe6ff]"
          >
            • {r}
          </p>
        ))}
      </div>

      <GoldButton
        onClick={publish}
        disabled={!parsedMeaning || publishing}
        icon={<Send size={20} />}
        className="mt-auto h-[48px] w-full text-[21px] disabled:opacity-60"
      >
        {publishing ? 'Publishing…' : 'Publish Riddle'}
      </GoldButton>
    </div>
  );
};
