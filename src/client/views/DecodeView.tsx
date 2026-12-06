import {
  Check,
  ChevronRight,
  Infinity as InfinityIcon,
  Lightbulb,
  Share2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NOUNS, VERBS, type Glyph, type Meaning } from '../../shared/glyphs';
import type {
  DailyResponse,
  SolvedInfo,
  ValidateResponse,
} from '../../shared/api';
import { Celebrate } from '../Celebrate';
import { useFit } from '../stage';
import { GlyphRow } from '../glyph';
import type { ShareData } from '../share';
import { sfx } from '../sound';
import {
  DarkButton,
  fmtTime,
  GoldButton,
  Ico,
  LoginNote,
  Stat,
  UiImg,
} from '../ui';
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
    className={`hit h-[29px] flex-1 rounded-[10px] text-[13.5px] font-bold transition-transform active:scale-95 ${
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
  onRun,
}: {
  daily: DailyResponse;
  info: SolvedInfo;
  tries: number;
  onSummary: () => void;
  onRun: () => void;
}) => {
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
      <div className="absolute inset-x-(--side) top-[56px] bottom-[16px] flex flex-col">
        <div className="flex flex-1 flex-col justify-center gap-[10px]">
          <div className="relative">
            <GoldButton
              onClick={() => setSharing(true)}
              icon={<Share2 size={14} />}
              className="rise absolute top-[6px] right-0 z-10 h-[34px] !gap-[5px] !px-[12px] text-[13px]"
              style={{ animationDelay: '750ms' }}
            >
              Share
            </GoldButton>
            <div className="flex justify-center">
              <UiImg
                src="/ui/stone-glyph.webp"
                alt=""
                className="pop h-[76px] w-auto"
              />
            </div>
            <div
              className="drop-in -mt-[24px] flex justify-center"
              style={{ animationDelay: '650ms' }}
            >
              <UiImg
                src="/ui/ribbon-decoded.webp"
                alt="Decoded!"
                className="h-[60px] w-auto"
              />
            </div>
          </div>

          {daily.target.length > 0 && (
            <div className="flex justify-center">
              <GlyphRow
                glyphs={daily.target}
                size={daily.target.length > 4 ? 40 : 46}
                gap={6}
                stagger={90}
                highlightIndices={daily.target.map((_, i) => i)}
              />
            </div>
          )}

          <div
            className="parch parch-plain rise rounded-[14px] py-[5px] text-center text-[22px] leading-tight font-extrabold"
            style={{ animationDelay: '800ms' }}
          >
            {info.english}
          </div>

          <div
            className="panel rise rounded-[16px] px-[16px] py-[8px]"
            style={{ animationDelay: '900ms' }}
          >
            <p className="mb-[3px] text-[15px] font-extrabold text-white">
              Rules you discovered
            </p>
            <ul className="flex flex-col gap-[2px] text-[13.5px] font-semibold text-[#eef3ff]">
              {info.rules.map((r) => (
                <li
                  key={r}
                  className="flex items-center gap-[9px] leading-[1.3]"
                >
                  <Ico name="check" size={26} />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          className="rise grid grid-cols-[1fr_1.3fr_0.95fr] gap-[8px] pt-[8px]"
          style={{ animationDelay: '1000ms' }}
        >
          <Stat
            icon={<Ico name="fire" size={28} />}
            className="h-[44px] !gap-[5px] px-[8px] whitespace-nowrap !text-[13px]"
          >
            {`Streak ${info.streak}`}
          </Stat>
          <button
            type="button"
            onClick={onSummary}
            aria-label="Open my summary"
            className="panel flex h-[44px] items-center justify-center gap-[6px] rounded-[16px] px-[8px] font-bold whitespace-nowrap active:scale-95"
          >
            <Ico name="timer" size={26} />
            <span className="flex flex-col leading-[1.05]">
              <span className="text-[13.5px] font-extrabold">
                {info.seconds > 0 ? fmtTime(info.seconds) : '—'}
              </span>
              <span className="flex items-center text-[11px] font-semibold text-[#9fb4e6]">
                {info.seconds > 0 && info.rank
                  ? `#${info.rank} · summary`
                  : 'summary'}
                <ChevronRight size={11} />
              </span>
            </span>
          </button>
          <DarkButton
            onClick={onRun}
            icon={<InfinityIcon size={16} className="text-[#f6d98f]" />}
            className="h-[44px] !gap-[6px] !px-[10px] text-[13.5px]"
          >
            Run
          </DarkButton>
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
  onRun,
  onReload,
}: {
  daily: DailyResponse;
  onSolvedUpdate: (res: ValidateResponse) => void;
  onHome: () => void;
  onSummary: () => void;
  onRun: () => void;
  onReload: () => void;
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

  // The clock starts when an unsolved puzzle is first opened; the server only reveals the puzzle after that.
  const { day, solved: wasSolved } = daily;
  const hidden = !wasSolved && daily.examples.length === 0;
  const [needLogin, setNeedLogin] = useState(false);
  const startPuzzle = () =>
    fetch('/api/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ day }),
    })
      .then((r) => {
        if (r.status === 401) setNeedLogin(true);
        else onReload();
      })
      .catch(() => undefined);
  useEffect(() => {
    if (hidden) void startPuzzle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, hidden]);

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
        sfx('wrong');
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
      sfx('hint');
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

  if (hidden && needLogin) return <LoginNote />;

  if (hidden)
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[12px]">
        <p className="blink text-[14px] font-bold text-[#c8d6ff]">
          Carving stones…
        </p>
        <DarkButton
          onClick={() => void startPuzzle()}
          className="hit h-[36px] px-[18px] text-[14px]"
        >
          Retry
        </DarkButton>
      </div>
    );

  if (solved)
    return (
      <>
        <ResultCard
          daily={daily}
          info={solved}
          tries={tries}
          onSummary={onSummary}
          onRun={onRun}
        />
        {result?.correct && (
          <Celebrate
            sub={
              solved.seconds > 0
                ? `Cracked in ${fmtTime(solved.seconds)}${solved.rank ? ` · #${solved.rank} today` : ''}`
                : undefined
            }
          />
        )}
      </>
    );

  const latestHint = hints.length > 0 ? hints[hints.length - 1] : null;
  const feedbackText =
    statusMessage ?? (latestHint ? `Hint: ${latestHint}` : null);
  const isError = Boolean(
    result && !result.correct && statusMessage?.startsWith('Not yet')
  );

  return (
    <div className="absolute inset-x-(--side) top-[8px] bottom-[10px] flex flex-col">
      <button
        type="button"
        onClick={onHome}
        aria-label="Home"
        className="rise mx-auto block"
      >
        <UiImg
          src="/ui/plaque.webp"
          alt="GLYPH CIPHER"
          className="h-[58px] w-auto"
        />
      </button>
      <div className="plank rise flex h-[46px] items-center justify-between px-[8px]">
        <UiImg
          src="/ui/flake-m.webp"
          alt=""
          className="h-[18px] w-[18px] shrink-0 object-contain"
        />
        <div className="min-w-0 truncate text-center text-[15.5px] font-extrabold whitespace-nowrap">
          #{daily.day} · The {daily.name}
        </div>
        <UiImg
          src="/ui/flake-m.webp"
          alt=""
          className="h-[18px] w-[18px] shrink-0 object-contain"
        />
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
