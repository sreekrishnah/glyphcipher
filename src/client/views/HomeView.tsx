import {
  BarChart3,
  BookOpen,
  Crown,
  HelpCircle,
  Play as PlayIcon,
  Snowflake,
  Timer,
} from 'lucide-react';
import type { DailyResponse } from '../../shared/api';
import { GoldButton, Stat } from '../ui';

export const HomeView = ({
  daily,
  onPlay,
  onAtlas,
  onTimes,
  onTop,
  onHelp,
  onSummary,
}: {
  daily: DailyResponse;
  onPlay: () => void;
  onAtlas: () => void;
  onTimes: () => void;
  onTop: () => void;
  onHelp: () => void;
  onSummary: () => void;
}) => {
  const link =
    'dark-btn flex h-[36px] flex-1 items-center justify-center gap-[6px] rounded-full text-[13px] font-bold';
  const { frontier, allOpen } = daily;
  const pct = allOpen
    ? 100
    : Math.min(
        100,
        Math.round((frontier.solves / Math.max(1, frontier.target)) * 100)
      );
  return (
    <div className="absolute inset-x-[28px] top-[10px] bottom-[16px] flex flex-col">
      <button
        type="button"
        onClick={onHelp}
        aria-label="How to play"
        className="dark-btn absolute top-[2px] right-[-6px] z-10 flex h-[32px] w-[32px] items-center justify-center rounded-full"
      >
        <HelpCircle size={18} />
      </button>
      <img
        src="/ui/plaque.webp"
        alt="GLYPH CIPHER"
        className="rise mx-auto h-[108px] w-auto"
        draggable={false}
      />

      <div
        className="plank rise mt-[6px] flex h-[96px] items-center justify-between px-[8px]"
        style={{ animationDelay: '90ms' }}
      >
        <Snowflake size={26} strokeWidth={1.6} className="text-[#2a1b0c]" />
        <div className="min-w-0 text-center text-[19px] leading-[1.25] font-extrabold whitespace-nowrap">
          <div>Today: #{daily.day}</div>
          <div>The {daily.name}</div>
        </div>
        <Snowflake size={26} strokeWidth={1.6} className="text-[#2a1b0c]" />
      </div>

      <div
        className="rise mt-[14px] grid grid-cols-2 gap-[14px]"
        style={{ animationDelay: '170ms' }}
      >
        <Stat
          icon={
            <img
              src="/ui/ico-people.webp"
              alt=""
              className="h-[34px] w-auto"
              draggable={false}
            />
          }
          className="h-[56px] !justify-start px-[14px]"
        >
          <span className="flex flex-col leading-tight">
            <span className="text-[21px] font-extrabold">
              {daily.decodedToday}
            </span>
            <span className="text-[12px] font-semibold whitespace-nowrap">
              players solved
            </span>
          </span>
        </Stat>
        <Stat
          icon={
            <img
              src="/ui/ico-fire.webp"
              alt=""
              className="h-[34px] w-auto"
              draggable={false}
            />
          }
          className="h-[56px] !justify-start px-[14px]"
        >
          <span className="flex flex-col leading-tight">
            <span className="text-[13px] font-semibold">Streak</span>
            <span className="text-[19px] font-extrabold">
              {daily.streak} {daily.streak === 1 ? 'day' : 'days'}
            </span>
          </span>
        </Stat>
      </div>

      <div className="rise mt-[14px]" style={{ animationDelay: '250ms' }}>
        <GoldButton
          onClick={onPlay}
          icon={<PlayIcon size={22} className="fill-[#24160a]" />}
          className="h-[52px] w-full text-[22px]"
        >
          {daily.solved ? 'Review Today’s Puzzle' : 'Play Today’s Puzzle'}
        </GoldButton>
      </div>

      <div
        className="rise mt-[12px] flex gap-[8px]"
        style={{ animationDelay: '330ms' }}
      >
        <button type="button" onClick={onAtlas} className={link}>
          <BookOpen size={15} /> Atlas
        </button>
        <button type="button" onClick={onTimes} className={link}>
          <Timer size={15} /> Fastest
        </button>
        <button type="button" onClick={onTop} className={link}>
          <Crown size={15} /> Scribes
        </button>
        <button type="button" onClick={onSummary} className={link}>
          <BarChart3 size={15} /> Summary
        </button>
      </div>

      <div
        className="rise panel mt-auto rounded-[14px] px-[12px] py-[7px]"
        style={{ animationDelay: '410ms' }}
      >
        <div className="flex items-center justify-between text-[12.5px] font-bold">
          <span className="flex min-w-0 items-center gap-[6px]">
            <img
              src="/ui/crystal.webp"
              alt=""
              className="h-[22px] w-[22px] shrink-0"
              draggable={false}
            />
            <span className="truncate">
              {allOpen
                ? 'Every language is open'
                : `Next: ${daily.nextLanguage.name}`}
            </span>
          </span>
          <span className="shrink-0 pl-[8px] text-[#ffd37a]">
            {allOpen
              ? 'Well played!'
              : `${frontier.solves}/${frontier.target} decoded`}
          </span>
        </div>
        <div className="mt-[5px] h-[6px] overflow-hidden rounded-full bg-[#1a2d60]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#ffe08c] to-[#f6a93a] transition-[width] duration-700"
            style={{ width: `${Math.max(3, pct)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
