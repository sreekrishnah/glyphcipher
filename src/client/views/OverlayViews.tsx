import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crown,
  Feather,
  Mountain,
  Play,
  Snowflake,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AtlasEntry, ScribeLeaderboardEntry } from '../../shared/api';
import { DarkButton, GoldButton, Heading } from '../ui';

const Pager = ({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (p: number) => void;
}) => (
  <div className="mt-auto flex items-center justify-between">
    <DarkButton
      onClick={() => setPage((page - 1 + pages) % pages)}
      icon={<ChevronLeft size={16} />}
      className="h-[36px] w-[84px] text-[14px]"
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
      className="h-[36px] w-[84px] flex-row-reverse text-[14px]"
    >
      Next
    </DarkButton>
  </div>
);

const Screen = ({ children }: { children: ReactNode }) => (
  <div className="absolute inset-x-[26px] top-[62px] bottom-[16px] flex flex-col">
    {children}
  </div>
);

export const AtlasView = ({
  entries,
  currentDay,
  unlocked,
  target,
  onSelectDay,
}: {
  entries: AtlasEntry[];
  currentDay: number;
  unlocked: number;
  target: number;
  onSelectDay: (day: number) => void;
}) => {
  const PAGE_SIZE = 4;
  const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const [page, setPage] = useState(0);
  const slice = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <Screen>
      <Heading
        icon={<BookOpen size={26} strokeWidth={1.8} />}
        sub="Solve together to unlock the next one."
      >
        Language Atlas
      </Heading>
      <div className="mt-[12px] flex flex-col gap-[8px]">
        {slice.map((e, i) => {
          const locked = e.day > unlocked;
          const active = e.day === currentDay && !locked;
          return (
            <button
              key={e.day}
              type="button"
              disabled={locked}
              onClick={() => onSelectDay(e.day)}
              style={{ animationDelay: `${i * 60}ms` }}
              className={`${active ? 'gold' : 'panel'} rise flex h-[56px] items-center gap-[10px] rounded-[16px] px-[10px] text-left ${locked ? 'opacity-75' : ''}`}
            >
              <span
                className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[12px] ${active ? 'bg-[#2a1b0c]' : 'bg-[#1a2d60]'}`}
              >
                <img
                  src="/ui/flake-m.webp"
                  alt=""
                  className={`h-[24px] w-[24px] ${locked ? 'opacity-50' : ''}`}
                  draggable={false}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px] leading-tight font-extrabold">
                  #{e.day} {e.name}
                </span>
                <span
                  className={`block truncate text-[12px] font-semibold ${active ? 'text-[#4a3010]' : 'text-[#9fb4e6]'}`}
                >
                  {locked
                    ? e.day === unlocked + 1
                      ? `Opens at ${target} decodes of #${unlocked}`
                      : `Opens after #${e.day - 1}`
                    : e.day === unlocked && unlocked < entries.length
                      ? `${e.solves}/${target} decoded to open #${e.day + 1}`
                      : e.solved
                        ? `Decoded ✓ · ${e.solves} solved`
                        : e.tagline}
                </span>
                {e.day === unlocked && unlocked < entries.length && (
                  <span className="mt-[3px] block h-[4px] overflow-hidden rounded-full bg-[#1a2d60]">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-[#ffe08c] to-[#f6a93a]"
                      style={{
                        width: `${Math.max(4, Math.min(100, (e.solves / target) * 100))}%`,
                      }}
                    />
                  </span>
                )}
              </span>
              {locked ? (
                <img
                  src="/ui/lock.webp"
                  alt="Locked"
                  className="h-[38px] w-auto"
                  draggable={false}
                />
              ) : (
                <span
                  className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full ${active ? 'bg-[#2a1b0c] text-[#f6d98f]' : 'bg-[#2e4483] text-[#e8f0ff]'}`}
                >
                  <Play size={14} className="fill-current" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <Pager page={page} pages={pages} setPage={setPage} />
    </Screen>
  );
};

const AVATARS = [Feather, Snowflake, Mountain];

export const TopScribesView = ({
  entries,
  loading,
  onRiddles,
}: {
  entries: ScribeLeaderboardEntry[];
  loading: boolean;
  onRiddles: () => void;
}) => {
  const PAGE_SIZE = 3;
  const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const [page, setPage] = useState(0);
  const slice = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <Screen>
      <Heading
        icon={<Crown size={26} strokeWidth={1.8} className="fill-[#f6c25a]" />}
        sub="The clearest riddles, solved by the community."
      >
        Top Scribes
      </Heading>
      {loading && entries.length === 0 ? (
        <p className="mt-[40px] text-center text-[14px] font-semibold text-[#c8d6ff]">
          Loading…
        </p>
      ) : entries.length === 0 ? (
        <p className="mt-[40px] text-center text-[14px] font-semibold text-[#c8d6ff]">
          No scribes yet. Publish a riddle!
        </p>
      ) : (
        <div className="mt-[12px] flex flex-col gap-[9px]">
          {slice.map((r, i) => {
            const Icon = AVATARS[(r.rank - 1) % AVATARS.length] ?? Feather;
            const tier = Math.min(3, r.rank);
            return (
              <div
                key={r.username}
                style={{ animationDelay: `${i * 70}ms` }}
                className="panel rise flex h-[64px] items-center gap-[8px] rounded-[16px] px-[8px]"
              >
                <span className="relative flex h-[44px] w-[44px] shrink-0 items-center justify-center">
                  <img
                    src={`/ui/medal-${tier}.webp`}
                    alt={`Rank ${r.rank}`}
                    className="h-[44px] w-auto"
                    draggable={false}
                  />
                  {r.rank > 3 && (
                    <span className="absolute text-[15px] font-extrabold text-[#e8f0ff]">
                      {r.rank}
                    </span>
                  )}
                </span>
                <span className="relative flex h-[46px] w-[44px] shrink-0 items-center justify-center">
                  <img
                    src={`/ui/ring-${tier}.webp`}
                    alt=""
                    className="h-full w-auto"
                    draggable={false}
                  />
                  <Icon
                    size={19}
                    className="absolute mt-[4px] text-[#ffd37a]"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-tight font-extrabold">
                    u/{r.username}
                  </span>
                  <span className="block truncate text-[12px] font-semibold text-[#9fb4e6]">
                    {r.solveRate}% solved · {r.published}{' '}
                    {r.published === 1 ? 'riddle' : 'riddles'}
                  </span>
                </span>
                <span className="text-[13.5px] font-extrabold text-[#f6d98f]">
                  {r.score} pts
                </span>
              </div>
            );
          })}
        </div>
      )}
      <GoldButton
        onClick={onRiddles}
        className="mt-[14px] h-[42px] w-full text-[17px]"
      >
        Play community riddles
      </GoldButton>
      <Pager page={page} pages={pages} setPage={setPage} />
    </Screen>
  );
};

export const HowToPlayView = () => {
  const steps = [
    {
      icon: '/ui/ico-eye.webp',
      title: 'Read the examples',
      body: 'and look for patterns.',
    },
    {
      icon: '/ui/ico-bulb.webp',
      title: 'Discover the rules',
      body: '(plural, order, negation).',
    },
    {
      icon: '/ui/ico-grid.webp',
      title: 'Use the glyphs',
      body: 'to write the target sentence.',
    },
  ];
  return (
    <Screen>
      <Heading sub="Decode a new language in a minute.">How to Play</Heading>
      <div className="mt-[16px] flex flex-col gap-[10px]">
        {steps.map((s, i) => (
          <div
            key={s.title}
            style={{ animationDelay: `${i * 90}ms` }}
            className="panel rise flex h-[78px] items-center gap-[12px] rounded-[16px] px-[12px]"
          >
            <span className="gold flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold">
              {i + 1}
            </span>
            <span className="flex h-[48px] w-[52px] shrink-0 items-center justify-center">
              <img
                src={s.icon}
                alt=""
                className="max-h-[48px] max-w-[52px]"
                draggable={false}
              />
            </span>
            <span className="min-w-0 text-[15.5px] leading-snug font-extrabold">
              {s.title}
              <span className="block text-[14px] font-semibold text-[#dbe6ff]">
                {s.body}
              </span>
            </span>
          </div>
        ))}
      </div>
    </Screen>
  );
};
