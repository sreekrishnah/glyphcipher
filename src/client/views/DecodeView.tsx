import {
  Check,
  Lightbulb,
  Share2,
  Snowflake,
  Target,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NOUNS, VERBS, type Glyph, type Meaning } from '../../shared/glyphs';
import type {
  DailyResponse,
  SolvedInfo,
  ValidateResponse,
} from '../../shared/api';
import { useFit } from '../stage';
import { GlyphRow } from '../glyph';
import type { ShareData } from '../share';
import { DarkButton, fmtTime, GoldButton, Stat } from '../ui';
import { ShareSheet } from './ShareSheet';

const START: Meaning = {
  noun: 'cat',
  plural: false,
  verb: 'run',
  negated: false,
};

const Chip = ({
  on,
  label,
  onClick,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={on}
    className={`h-[29px] flex-1 rounded-[10px] text-[13.5px] font-bold transition-transform active:scale-95 ${
      on
        ? 'gold !shadow-[0_0_10px_rgba(255,190,70,0.5),inset_0_1px_0_rgba(255,255,255,0.7)]'
        : 'dark-btn !shadow-none'
    }`}
  >
    {label}
  </button>
);

const ResultCard = ({
  daily,
  info,
  tries,
  onSummary,
}: {
  daily: DailyResponse;
  info: SolvedInfo;
  tries: number;
  onSummary: () => void;
}) => {
  const narrow = useFit().w < 430; // phone width: shorter chips so nothing is clipped
  const [sharing, setSharing] = useState(false);
  const shareData: ShareData = {
    day: daily.day,
    name: daily.name,
    seconds: info.seconds,
    wrong: info.wrong,
    tries,
    streak: info.streak,
    rank: info.rank,
  };

  return (
    <>
      <div className="absolute inset-x-[26px] top-[56px] bottom-[16px] flex flex-col justify-between">
        <div>
          <div className="flex justify-center">
            <img
              src="/ui/stone-glyph.webp"
              alt=""
              className="pop h-[128px] w-auto"
              draggable={false}
            />
          </div>
          <div
            className="drop-in -mt-[26px] flex justify-center"
            style={{ animationDelay: '650ms' }}
          >
            <img
              src="/ui/ribbon-decoded.webp"
              alt="Decoded!"
              className="h-[66px] w-auto"
              draggable={false}
            />
          </div>
        </div>

        <div
          className="parch parch-plain rise mt-[8px] rounded-[14px] py-[5px] text-center text-[23px] leading-tight font-extrabold"
          style={{ animationDelay: '800ms' }}
        >
          {info.english}
        </div>

        <div
          className="panel rise mt-[8px] rounded-[16px] px-[16px] py-[8px]"
          style={{ animationDelay: '900ms' }}
        >
          <p className="mb-[3px] text-[15.5px] font-extrabold text-white">
            Rules you discovered
          </p>
          <ul className="flex flex-col gap-[2px] text-[13.5px] font-semibold text-[#eef3ff]">
            {info.rules.map((r) => (
              <li key={r} className="flex items-center gap-[9px] leading-[1.3]">
                <Check
                  size={16}
                  strokeWidth={3}
                  className="shrink-0 text-[#7ee0a0]"
                />
                {r}
              </li>
            ))}
          </ul>
        </div>

        <div
          className={`rise grid gap-[6px] pt-[10px] ${narrow ? 'grid-cols-[0.85fr_0.8fr_1.35fr_1fr]' : 'grid-cols-[0.8fr_1.1fr_1.25fr_0.95fr]'}`}
          style={{ animationDelay: '1000ms' }}
        >
          <Stat
            icon={narrow ? null : <Target size={16} />}
            className="h-[42px] !gap-[4px] whitespace-nowrap !text-[12.5px]"
          >
            {tries} {tries === 1 ? 'try' : 'tries'}
          </Stat>
          <Stat
            icon={
              <img
                src="/ui/ico-fire.webp"
                alt=""
                className="h-[20px] w-auto"
                draggable={false}
              />
            }
            className="h-[42px] !gap-[4px] whitespace-nowrap !text-[12.5px]"
          >
            {narrow ? `${info.streak}d` : `Streak ${info.streak}`}
          </Stat>
          <button
            type="button"
            onClick={onSummary}
            aria-label="Open my summary"
            className="panel flex h-[42px] items-center justify-center gap-[4px] rounded-[16px] font-bold whitespace-nowrap active:scale-95"
          >
            <Timer size={16} className="text-[#f6d98f]" />
            <span className="flex flex-col text-center leading-[1.05]">
              <span className="text-[13.5px] font-extrabold">
                {info.seconds > 0 ? fmtTime(info.seconds) : '—'}
              </span>
              <span className="text-[10px] font-semibold text-[#9fb4e6]">
                {info.seconds > 0 && info.rank
                  ? `#${info.rank} · summary ›`
                  : 'summary ›'}
              </span>
            </span>
          </button>
          <GoldButton
            onClick={() => setSharing(true)}
            icon={<Share2 size={15} />}
            className="h-[42px] !gap-[4px] !px-[6px] text-[13.5px]"
          >
            Share
          </GoldButton>
        </div>
      </div>
      {sharing && (
        <ShareSheet
          data={shareData}
          permalink={daily.postPermalink}
          onClose={() => setSharing(false)}
        />
      )}
    </>
  );
};

export const DecodeView = ({
  daily,
  onSolvedUpdate,
  onHome,
  onSummary,
}: {
  daily: DailyResponse;
  onSolvedUpdate: (res: ValidateResponse) => void;
  onHome: () => void;
  onSummary: () => void;
}) => {
  const [answer, setAnswer] = useState<Meaning>(START);
  const [result, setResult] = useState<ValidateResponse | null>(null);
  const [hints, setHints] = useState<string[]>(daily.revealedHints);
  const [checking, setChecking] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const { k, w } = useFit();
  const narrow = w < 430; // phone-width posts get a tighter glyph column so sentences stay on one line

  const solved = result?.solved ?? daily.solved;
  const tries = result?.attempts ?? daily.attempts;

  // The leaderboard clock starts when an unsolved puzzle is first opened.
  const { day, solved: wasSolved } = daily;
  useEffect(() => {
    if (wasSolved) return;
    void fetch('/api/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ day }),
    }).catch(() => undefined);
  }, [day, wasSolved]);

  const submit = async () => {
    if (checking) return;
    setChecking(true);
    setStatusMessage(null);
    try {
      const r = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ answer, day: daily.day }),
      });
      if (!r.ok) {
        setStatusMessage('Could not check answer. Try again.');
        return;
      }
      const data: ValidateResponse = await r.json();
      setResult(data);
      onSolvedUpdate(data);
      if (!data.correct) {
        const rightCount = Object.values(data.hits).filter(Boolean).length;
        setStatusMessage(`Not yet — ${rightCount}/4 parts right.`);
        setShake((n) => n + 1);
      }
    } catch {
      setStatusMessage('Connection error. Try again.');
    } finally {
      setChecking(false);
    }
  };

  const revealHint = async () => {
    if (hintLoading || hints.length >= daily.rulesCount) {
      if (hints.length > 0)
        setStatusMessage(`Hint: ${hints[hints.length - 1]}`);
      return;
    }
    setHintLoading(true);
    try {
      const r = await fetch('/api/hint', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day: daily.day, index: hints.length }),
      });
      if (!r.ok) return;
      const data: { rule: string } = await r.json();
      if (data.rule && !hints.includes(data.rule))
        setHints((prev) => [...prev, data.rule]);
      setStatusMessage(`Hint: ${data.rule}`);
    } finally {
      setHintLoading(false);
    }
  };

  // Day 1: pre-highlight the repeated glyph in the plural example so players learn by pattern.
  const getHighlightIndices = (
    exampleIndex: number,
    glyphs: Glyph[]
  ): number[] => {
    if (daily.day !== 1 || exampleIndex !== 1) return [];
    return glyphs[0] && glyphs[0] === glyphs[1] ? [0, 1] : [];
  };

  if (solved)
    return (
      <ResultCard
        daily={daily}
        info={solved}
        tries={tries}
        onSummary={onSummary}
      />
    );

  const latestHint = hints.length > 0 ? hints[hints.length - 1] : null;
  const feedbackText =
    statusMessage ?? (latestHint ? `Hint: ${latestHint}` : null);
  const isError = Boolean(
    result && !result.correct && statusMessage?.startsWith('Not yet')
  );

  return (
    <div className="absolute inset-x-[26px] top-[8px] bottom-[10px] flex flex-col">
      <button
        type="button"
        onClick={onHome}
        aria-label="Home"
        className="rise mx-auto block"
      >
        <img
          src="/ui/plaque.webp"
          alt="GLYPH CIPHER"
          className="h-[58px] w-auto"
          draggable={false}
        />
      </button>
      <div className="plank rise flex h-[46px] items-center justify-between px-[8px]">
        <Snowflake size={18} strokeWidth={1.7} className="text-[#2a1b0c]" />
        <div className="min-w-0 truncate text-center text-[15.5px] font-extrabold whitespace-nowrap">
          #{daily.day} · The {daily.name}
        </div>
        <Snowflake size={18} strokeWidth={1.7} className="text-[#2a1b0c]" />
      </div>

      <section
        className="plank rise mt-[8px]"
        style={{ animationDelay: '80ms' }}
      >
        {daily.examples.map((ex, i) => (
          <div
            key={i}
            className={`flex items-center ${i > 0 ? 'border-t border-[rgba(120,80,30,0.35)]' : ''}`}
            style={{ height: 36 * k }}
          >
            <div
              className="shrink-0"
              style={{ width: (narrow ? 112 : 138) * k }}
            >
              <GlyphRow
                glyphs={ex.glyphs}
                size={Math.round(
                  (ex.glyphs.length > 2
                    ? narrow
                      ? 25
                      : 28
                    : narrow
                      ? 30
                      : 33) * k
                )}
                gap={5}
                highlightIndices={getHighlightIndices(i, ex.glyphs)}
              />
            </div>
            <span
              className={`leading-tight font-extrabold ${narrow ? 'text-[12.5px]' : 'text-[13.5px]'}`}
            >
              {ex.english}
            </span>
          </div>
        ))}
      </section>

      <div
        key={shake}
        className={`mt-[12px] flex justify-center ${shake ? 'shake' : ''}`}
      >
        <GlyphRow
          glyphs={daily.target}
          size={Math.round(46 * k)}
          gap={8}
          stagger={110}
        />
      </div>

      <div className="mt-[12px] flex flex-col gap-[6px]">
        <div className="flex gap-[6px]">
          {NOUNS.map((n) => (
            <Chip
              key={n}
              on={answer.noun === n}
              label={n}
              onClick={() => setAnswer((p) => ({ ...p, noun: n }))}
            />
          ))}
          <Chip
            on={answer.plural}
            label="many"
            onClick={() => setAnswer((p) => ({ ...p, plural: !p.plural }))}
          />
        </div>
        <div className="flex gap-[6px]">
          {VERBS.map((v) => (
            <Chip
              key={v}
              on={answer.verb === v}
              label={v}
              onClick={() => setAnswer((p) => ({ ...p, verb: v }))}
            />
          ))}
          <Chip
            on={answer.negated}
            label="not"
            onClick={() => setAnswer((p) => ({ ...p, negated: !p.negated }))}
          />
        </div>
      </div>

      <div className="mt-auto flex items-center gap-[12px] pt-[10px]">
        <DarkButton
          onClick={revealHint}
          disabled={hintLoading}
          icon={<Lightbulb size={17} />}
          className="h-[44px] w-[128px] text-[15px]"
        >
          Hint +30s
        </DarkButton>
        <GoldButton
          onClick={submit}
          disabled={checking}
          className="h-[44px] flex-1 text-[22px]"
        >
          <Check size={24} strokeWidth={3.4} />
          {checking ? 'Checking…' : 'Check'}
        </GoldButton>
      </div>

      <div className="flex h-[16px] items-center justify-center pt-[3px]">
        {feedbackText ? (
          <p
            className={`truncate text-[12px] font-bold ${isError ? 'text-[#ff9aa8]' : 'text-[#9fe8c4]'}`}
          >
            {feedbackText}
          </p>
        ) : (
          <p className="truncate text-[11.5px] font-semibold text-[#9fb4e6]">
            {daily.decodedToday > 0
              ? `${daily.decodedToday} players solved · `
              : ''}
            {daily.tagline}
          </p>
        )}
      </div>
    </div>
  );
};
