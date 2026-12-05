import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Timer,
} from 'lucide-react';
import { useState } from 'react';
import type {
  SummaryDay,
  SummaryResponse,
  SummaryRiddle,
} from '../../shared/api';
import { DarkButton, fmtTime, GoldButton, Heading } from '../ui';

const PAGE_SIZE = 3;

const Cell = ({ value, label }: { value: string; label: string }) => (
  <div className="min-w-0 px-[4px] text-center">
    <div className="truncate text-[19px] leading-tight font-extrabold tabular-nums">
      {value}
    </div>
    <div className="truncate text-[11.5px] font-semibold text-[#c8d6ff]">
      {label}
    </div>
  </div>
);

const Pager = ({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (p: number) => void;
}) =>
  pages > 1 ? (
    <div className="mt-auto flex items-center justify-between pt-[8px]">
      <DarkButton
        onClick={() => setPage((page - 1 + pages) % pages)}
        icon={<ChevronLeft size={16} />}
        className="h-[34px] w-[84px] text-[14px]"
      >
        Prev
      </DarkButton>
      <div className="flex items-center gap-[7px]">
        {Array.from({ length: pages }).map((_, i) => (
          <span
            key={i}
            className={`h-[8px] rounded-full transition-all ${i === page ? 'w-[20px] bg-[#f6c25a]' : 'w-[8px] bg-[#4f6db1]'}`}
          />
        ))}
      </div>
      <DarkButton
        onClick={() => setPage((page + 1) % pages)}
        icon={<ChevronRight size={16} />}
        className="h-[34px] w-[84px] flex-row-reverse text-[14px]"
      >
        Next
      </DarkButton>
    </div>
  ) : null;

const DayRow = ({
  d,
  i,
  onTimes,
}: {
  d: SummaryDay;
  i: number;
  onTimes: (day: number) => void;
}) => {
  const timed = d.solved && d.seconds > 0;
  const sub = d.solved
    ? timed
      ? `${d.wrong} wrong${d.rank ? ` · #${d.rank} on the board` : ''}`
      : 'Decoded · time not recorded'
    : d.open
      ? d.attempts > 0
        ? `${d.attempts} ${d.attempts === 1 ? 'try' : 'tries'} so far`
        : 'Ready to play'
      : 'Locked';
  return (
    <button
      type="button"
      disabled={!timed}
      onClick={() => onTimes(d.day)}
      style={{ animationDelay: `${i * 60}ms` }}
      className={`rise flex h-[54px] items-center gap-[10px] rounded-[16px] px-[10px] text-left ${
        d.solved ? 'panel-gold' : 'panel'
      } ${!d.open ? 'opacity-70' : ''}`}
    >
      <span
        className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[12px] ${
          d.solved
            ? 'bg-[#2a1b0c] text-[#7ee0a0]'
            : 'bg-[#1a2d60] text-[#9fb4e6]'
        }`}
      >
        {d.solved ? (
          <Check size={20} strokeWidth={3.2} />
        ) : d.open ? (
          <Timer size={18} />
        ) : (
          <Lock size={17} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-tight font-extrabold">
          #{d.day} {d.name}
        </span>
        <span
          className={`block truncate text-[12px] font-semibold ${d.solved ? 'text-[#4a3010]' : 'text-[#9fb4e6]'}`}
        >
          {sub}
        </span>
      </span>
      {d.solved && (
        <span className="text-right">
          <span className="block text-[19px] leading-none font-extrabold tabular-nums">
            {timed ? fmtTime(d.seconds) : '—'}
          </span>
          {timed && (
            <span className="block text-[10.5px] font-semibold text-[#4a3010]">
              time taken
            </span>
          )}
        </span>
      )}
    </button>
  );
};

const RiddleRow = ({ r, i }: { r: SummaryRiddle; i: number }) => (
  <div
    style={{ animationDelay: `${i * 60}ms` }}
    className="panel rise flex h-[50px] items-center gap-[10px] rounded-[16px] px-[12px]"
  >
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[14.5px] leading-tight font-extrabold">
        {r.languageName}
      </span>
      <span className="block truncate text-[12px] font-semibold text-[#9fb4e6]">
        {r.solves} solved of {r.attempts}{' '}
        {r.attempts === 1 ? 'attempt' : 'attempts'}
      </span>
    </span>
    <span className="text-[17px] font-extrabold text-[#f6d98f] tabular-nums">
      {r.solveRate === null ? '—' : `${r.solveRate}%`}
    </span>
  </div>
);

export const SummaryView = ({
  data,
  loading,
  onTimes,
  onScribe,
}: {
  data: SummaryResponse | null;
  loading: boolean;
  onTimes: (day: number) => void;
  onScribe: () => void;
}) => {
  const [tab, setTab] = useState<'puzzles' | 'riddles'>('puzzles');
  const [page, setPage] = useState(0);

  const list: (SummaryDay | SummaryRiddle)[] =
    tab === 'puzzles' ? (data?.days ?? []) : (data?.riddles.mine ?? []);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const slice = list.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const rd = data?.riddles;

  const seg = (id: 'puzzles' | 'riddles', label: string) => (
    <button
      type="button"
      onClick={() => {
        setTab(id);
        setPage(0);
      }}
      aria-pressed={tab === id}
      className={`h-[30px] flex-1 rounded-full text-[13.5px] font-extrabold ${tab === id ? 'gold' : 'text-[#c8d6ff]'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="absolute inset-x-[26px] top-[62px] bottom-[16px] flex flex-col">
      <Heading
        icon={<BarChart3 size={26} strokeWidth={1.8} />}
        sub="Your times, streak and riddles"
      >
        My Summary
      </Heading>

      <div className="tabbar relative mt-[8px] flex h-[36px] items-center rounded-full p-[3px]">
        {seg('puzzles', 'Puzzles')}
        {seg('riddles', 'Riddles')}
      </div>

      {loading && !data ? (
        <p className="mt-[40px] text-center text-[14px] font-semibold text-[#c8d6ff]">
          Loading…
        </p>
      ) : (
        data &&
        rd && (
          <>
            <div className="panel mt-[8px] grid grid-cols-3 rounded-[16px] py-[7px]">
              {tab === 'puzzles' ? (
                <>
                  <Cell
                    value={`${data.solvedCount}/${data.total}`}
                    label="decoded"
                  />
                  <Cell value={String(data.streak)} label="day streak" />
                  <Cell
                    value={
                      data.totalSeconds > 0 ? fmtTime(data.totalSeconds) : '—'
                    }
                    label="total time"
                  />
                </>
              ) : (
                <>
                  <Cell value={String(rd.published)} label="published" />
                  <Cell
                    value={`${rd.solvesOnMine}/${rd.attemptsOnMine}`}
                    label="solved / tried"
                  />
                  <Cell
                    value={`${rd.solved}/${rd.attempted}`}
                    label="I solved"
                  />
                </>
              )}
            </div>

            <div className="mt-[8px] flex flex-col gap-[7px]">
              {tab === 'puzzles' &&
                (slice as SummaryDay[]).map((d, i) => (
                  <DayRow key={d.day} d={d} i={i} onTimes={onTimes} />
                ))}
              {tab === 'riddles' &&
                (slice as SummaryRiddle[]).map((r, i) => (
                  <RiddleRow key={r.id} r={r} i={i} />
                ))}
              {tab === 'riddles' && rd.mine.length === 0 && (
                <div className="mt-[10px] flex flex-col items-center gap-[10px] text-center">
                  <p className="text-[14px] font-bold text-[#eef3ff]">
                    You haven&apos;t published a riddle yet.
                  </p>
                  <GoldButton
                    onClick={onScribe}
                    className="h-[40px] px-[22px] text-[16px]"
                  >
                    Write one
                  </GoldButton>
                </div>
              )}
            </div>
            <Pager page={safePage} pages={pages} setPage={setPage} />
          </>
        )
      )}
    </div>
  );
};
