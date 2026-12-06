import { Check, ChevronRight, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  RunAnswerRequest,
  RunAnswerResponse,
  RunResponse,
} from '../../shared/api';
import { ALL_GLYPHS, specForDay, type Glyph } from '../../shared/glyphs';
import { Celebrate } from '../Celebrate';
import { GlyphRow, GlyphTile, STONE_RATIO } from '../glyph';
import { useFit } from '../stage';
import { sfx } from '../sound';
import { toast } from '../toast';
import { DarkButton, GoldButton, Laurel, Ico, LoginNote, UiImg } from '../ui';

type Cheer = { text: string; sub?: string | undefined };

// One round of the endless ladder. The server issues the round and judges the answer and the clock; this
// view only shows the task and sends what the player picked. Each round is a different language with its
// rules on screen, alternating between writing a sentence and spotting the broken one.
const Round = ({
  data,
  onSubmit,
  onNext,
}: {
  data: RunResponse;
  onSubmit: (
    a: Omit<RunAnswerRequest, 'round'>
  ) => Promise<RunAnswerResponse | null>;
  onNext: () => void;
}) => {
  const { w, h } = useFit();
  const { task } = data;
  const spec = specForDay(task.round + 1);
  const [draft, setDraft] = useState<Glyph[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [brokenIndex, setBrokenIndex] = useState<number | null>(null);
  const [phase, setPhase] = useState<'play' | 'sending' | 'won' | 'lost'>(
    'play'
  );
  const [msg, setMsg] = useState('');
  const [cheer, setCheer] = useState<Cheer | null>(null);
  const total = task.seconds * 1000;
  const [left, setLeft] = useState(total);
  const startedAt = useRef(0);
  // palette: 4 stones a row, as large as the column allows (but short enough for two rows to fit)
  const tile = Math.floor(Math.min(34, (w - 40 - 24) / (4 * STONE_RATIO)));
  const inputTile = draft.length >= 4 ? 30 : 34;

  const submit = async (a: Omit<RunAnswerRequest, 'round'>, why: string) => {
    if (phase !== 'play') return;
    setPhase('sending');
    const s = await onSubmit(a);
    if (!s) {
      setPhase('play'); // network hiccup: the round is still open on the server
      return;
    }
    if (s.reveal.answer) setDraft(s.reveal.answer);
    setBrokenIndex(s.reveal.brokenIndex);
    if (s.correct) {
      setPhase('won');
      setMsg(
        s.leveledUp
          ? 'Level up!'
          : s.combo > 1
            ? `${s.combo} in a row!`
            : 'Correct!'
      );
      setCheer(
        s.leveledUp
          ? { text: 'Level up!', sub: `Level ${s.level} · ${s.title}` }
          : {
              text: 'Correct!',
              sub: s.combo > 1 ? `${s.combo} in a row` : undefined,
            }
      );
      setTimeout(onNext, s.leveledUp ? 2100 : 1200);
    } else {
      setPhase('lost');
      if (why !== 'Time’s up') sfx('wrong'); // time-up has its own cue
      setMsg(`${why} · combo reset`);
    }
  };

  // the on-screen clock mirrors the server's; the server is the one that enforces it
  useEffect(() => {
    if (phase !== 'play') return;
    startedAt.current = Date.now();
    let lastTick = -1;
    const id = setInterval(() => {
      const l = total - (Date.now() - startedAt.current);
      setLeft(Math.max(0, l));
      const s = Math.ceil(l / 1000);
      if (s > 0 && s <= 5 && s !== lastTick) {
        lastTick = s;
        sfx('tick');
      }
      if (l <= 0) {
        clearInterval(id);
        sfx('timeup');
        void submit({ glyphs: [], pick: -1 }, 'Time’s up');
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'play']);

  const stats = data;
  const isWrite = task.kind === 'write';
  const done = phase === 'won' || phase === 'lost';
  const secs = Math.ceil(left / 1000);
  const clock = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const urgent = left < total * 0.3;
  const statusColor =
    phase === 'lost'
      ? 'text-[#ff9aa6]'
      : phase === 'won'
        ? 'text-[#7ee0a0]'
        : 'text-[#dbe6ff]';
  // one caption line under the play area: instructions while playing, the verdict afterwards
  const caption = done ? msg : 'Tap glyphs below to build your answer';
  // spot rounds: the four sentences share what is left of the column, and the stones fill their rows
  const rowH = Math.max(40, (h - 278 - 18) / 4);
  const spotStone = Math.floor(
    Math.min(54, rowH - 6, (w - 40 - 24 - 18) / (4 * STONE_RATIO))
  );

  return (
    <>
      {cheer && (
        <Celebrate key={task.round} text={cheer.text} sub={cheer.sub} />
      )}

      <div className="flex flex-col items-center">
        <div className="flex items-center gap-[6px]">
          <Laurel />
          <Ico name="infinity" size={26} />
          <h2 className="title-cream text-[26px] leading-tight font-extrabold whitespace-nowrap">
            Cipher Run
          </h2>
          <Laurel flip />
        </div>
        <span className="panel -mt-[2px] rounded-full px-[16px] py-[1px] text-[13px] font-bold whitespace-nowrap text-[#eef3ff]">
          Level {stats.level} · {stats.title}
        </span>
      </div>

      <div className="mt-[8px] flex gap-[6px]">
        <div
          className={`panel flex w-[104px] shrink-0 items-center gap-[7px] rounded-[16px] px-[9px] py-[3px] ${urgent ? '!border-[#ff7a90] !shadow-[0_0_12px_rgba(255,122,144,0.55)]' : '!border-[#f6c25a] !shadow-[0_0_12px_rgba(255,190,70,0.4)]'}`}
        >
          <Ico name="timer" size={26} />
          <span className="flex flex-col leading-[1.05]">
            <span className="text-[11.5px] font-semibold text-[#cfe0ff]">
              Time Left
            </span>
            <span
              className={`text-[21px] font-extrabold tabular-nums ${urgent ? 'text-[#ff9aa8]' : 'text-[#ffe3a0]'}`}
            >
              {clock}
            </span>
          </span>
        </div>
        <div className="panel flex min-w-0 flex-1 flex-col justify-center rounded-[16px] px-[11px] py-[3px]">
          <div className="flex items-baseline justify-between text-[11.5px] font-semibold text-[#eef3ff]">
            <span>Progress</span>
            <span className="tabular-nums">
              {stats.intoLevel} / {stats.levelSize}
            </span>
          </div>
          <div className="mt-[3px] h-[8px] overflow-hidden rounded-full bg-[#1a2d60]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#ffe08c] to-[#f6a93a] transition-[width] duration-500"
              style={{
                width: `${Math.max(4, (stats.intoLevel / stats.levelSize) * 100)}%`,
              }}
            />
          </div>
        </div>
        <div className="panel flex w-[56px] shrink-0 items-center justify-center gap-[3px] rounded-[16px]">
          <Ico name="fire" size={32} />
          <span className="text-[21px] font-extrabold text-[#ffe3a0] tabular-nums">
            {stats.combo}
          </span>
        </div>
      </div>

      <div className="panel mt-[6px] rounded-[14px] px-[12px] py-[4px]">
        <p className="flex items-center gap-[7px] text-[13px] font-extrabold tracking-wide text-[#f6d98f] uppercase">
          <Ico name="grid" size={24} />
          {spec.name}
        </p>
        <ul className="mt-[1px]">
          {spec.rules.map((r) => (
            <li
              key={r}
              className="flex items-center gap-[8px] truncate text-[12px] leading-[1.35] font-semibold text-[#eef3ff]"
            >
              <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-[#eef3ff]" />
              <span className="truncate">{r}</span>
            </li>
          ))}
        </ul>
      </div>

      {isWrite ? (
        <>
          <div className="plank mt-[6px] flex h-[52px] items-center justify-between !px-[12px] leading-none font-extrabold">
            <UiImg
              src="/ui/flake-m.webp"
              alt=""
              className="h-[18px] w-[18px] shrink-0 object-contain"
            />
            <span
              className="truncate px-[6px]"
              style={{
                fontSize: Math.min(
                  20,
                  ((w - 120) / (task.text?.length ?? 20)) * 1.5
                ),
              }}
            >
              “{task.text}”
            </span>
            <UiImg
              src="/ui/flake-m.webp"
              alt=""
              className="h-[18px] w-[18px] shrink-0 object-contain"
            />
          </div>

          <div
            className={`panel relative mt-[16px] flex min-h-[52px] items-center gap-[8px] rounded-[16px] px-[10px] py-[7px] ${phase === 'lost' ? '!border-[#e06a78]' : '!border-[#f6c25a] !shadow-[0_0_12px_rgba(255,190,70,0.4)]'}`}
          >
            <span className="panel absolute -top-[11px] left-1/2 -translate-x-1/2 rounded-full px-[14px] py-[0px] text-[12px] font-bold whitespace-nowrap text-[#eef3ff]">
              Your Glyph Input
            </span>
            <div className="flex flex-1 items-center justify-center gap-[5px]">
              {draft.map((g, i) => (
                <GlyphTile
                  key={`${g}-${i}`}
                  glyph={g}
                  size={inputTile}
                  highlighted
                  onClick={() =>
                    phase === 'play' &&
                    setDraft((p) => p.filter((_, j) => j !== i))
                  }
                />
              ))}
              {draft.length < 6 && !done && (
                <span
                  aria-hidden="true"
                  className="flex shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-[#7ab8ff] text-[22px] leading-none font-semibold text-[#7ab8ff]"
                  style={{
                    width: Math.round(inputTile * STONE_RATIO),
                    height: inputTile,
                  }}
                >
                  +
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDraft([])}
              disabled={draft.length === 0 || phase !== 'play'}
              aria-label="Clear glyphs"
              className="hit dark-btn flex h-[32px] shrink-0 items-center gap-[5px] rounded-[10px] px-[10px] text-[13px] font-bold text-[#f6d98f] disabled:opacity-40"
            >
              <Trash2 size={15} />
              Clear
            </button>
          </div>

          <div
            className={`mt-[8px] flex items-center gap-[10px] text-[12.5px] font-semibold ${statusColor}`}
          >
            <span className="h-px flex-1 bg-[rgba(190,205,245,0.3)]" />
            <span className="whitespace-nowrap">{caption}</span>
            <span className="h-px flex-1 bg-[rgba(190,205,245,0.3)]" />
          </div>

          <div className="flex flex-1 items-center">
            <div className="grid w-full grid-cols-4 justify-items-center gap-y-[4px]">
              {ALL_GLYPHS.map((g) => (
                <GlyphTile
                  key={g}
                  glyph={g}
                  size={tile}
                  onClick={() =>
                    phase === 'play' &&
                    draft.length < 6 &&
                    setDraft((p) => [...p, g])
                  }
                />
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* the question; after the answer it becomes the verdict, and on a miss the way to the next round */}
          <button
            type="button"
            disabled={phase !== 'lost'}
            onClick={onNext}
            className="plank mt-[6px] flex h-[52px] w-full items-center gap-[10px] !px-[12px] text-left"
          >
            <span
              className={`flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full ${phase === 'won' ? 'choice-ok' : phase === 'lost' ? 'choice-bad' : 'gold'}`}
            >
              {phase === 'won' ? (
                <Ico name="check" size={26} />
              ) : phase === 'lost' ? (
                <Ico name="x" size={22} />
              ) : (
                <Ico name="help" size={22} />
              )}
            </span>
            <span
              className="min-w-0 flex-1 truncate leading-tight font-extrabold"
              style={{ fontSize: Math.min(19, (w - 160) / 15.2) }}
            >
              {done ? msg : 'Which one breaks the rules?'}
            </span>
            {phase === 'lost' ? (
              <span className="flex shrink-0 items-center gap-[4px] text-[13px] font-extrabold">
                Next <ChevronRight size={16} strokeWidth={3} />
              </span>
            ) : (
              <UiImg
                src="/ui/flake-m.webp"
                alt=""
                className="h-[18px] w-[18px] shrink-0 object-contain"
              />
            )}
          </button>
          <div className="mt-[6px] flex flex-1 flex-col gap-[6px]">
            {(task.options ?? []).map((o, i) => {
              const broken = brokenIndex === i;
              const state = !done
                ? ''
                : broken
                  ? '!border-[#f6c25a] shadow-[0_0_12px_rgba(246,194,90,0.6)]'
                  : i === picked
                    ? '!border-[#e06a78]'
                    : 'opacity-50';
              return (
                <button
                  key={o.join('-')}
                  type="button"
                  disabled={phase !== 'play'}
                  onClick={() => {
                    setPicked(i);
                    void submit({ pick: i }, 'Not quite');
                  }}
                  className={`parch parch-plain flex min-h-0 max-h-[78px] flex-1 items-center justify-center rounded-[14px] border-2 border-transparent transition-opacity ${state}`}
                >
                  <GlyphRow glyphs={o} size={spotStone} gap={6} stagger={60} />
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="pt-[8px]">
        {phase === 'lost' && isWrite ? (
          <DarkButton onClick={onNext} className="h-[44px] w-full text-[17px]">
            Next round
          </DarkButton>
        ) : isWrite ? (
          <GoldButton
            onClick={() => void submit({ glyphs: draft }, 'Not quite')}
            disabled={draft.length === 0 || phase !== 'play'}
            icon={<Check size={24} strokeWidth={3.2} />}
            className="h-[42px] w-full text-[20px]"
          >
            {phase === 'sending' ? 'Checking…' : 'Check Answer'}
          </GoldButton>
        ) : null}
      </div>
    </>
  );
};

// Cipher Run never ends: levels climb forever, the clock tightens, a miss only resets the combo.
export const RunView = () => {
  const [data, setData] = useState<RunResponse | null>(null);
  const [needLogin, setNeedLogin] = useState(false);

  const load = () =>
    fetch('/api/run')
      .then(async (r) => {
        if (r.status === 401) setNeedLogin(true);
        else if (!r.ok) throw new Error('bad status');
        else setData(await r.json());
      })
      .catch(() => toast('Could not load Cipher Run', 'error'));

  useEffect(() => {
    void load();
  }, []);

  const onSubmit = async (a: Omit<RunAnswerRequest, 'round'>) => {
    if (!data) return null;
    try {
      const r = await fetch('/api/run/answer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...a, round: data.task.round }),
      });
      if (r.status === 409) {
        toast('Round changed, reloading', 'info');
        await load();
        return null;
      }
      if (!r.ok) throw new Error('bad status');
      const s: RunAnswerResponse = await r.json();
      // header stats update now; the next task is fetched on "next" so the server starts its clock then
      setData((d) => (d ? { ...d, ...s } : d));
      return s;
    } catch {
      toast('Could not send that answer', 'error');
      return null;
    }
  };

  if (needLogin) return <LoginNote />;

  if (!data)
    return (
      <div className="absolute inset-0 flex items-center justify-center text-[14px] font-semibold text-[#c8d6ff]">
        Loading…
      </div>
    );

  return (
    <div className="absolute inset-x-(--side) top-[8px] bottom-[10px] flex flex-col">
      <Round
        key={data.task.round}
        data={data}
        onSubmit={onSubmit}
        onNext={() => void load()}
      />
    </div>
  );
};
