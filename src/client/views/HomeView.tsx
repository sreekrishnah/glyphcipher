import {
  BookOpen,
  ChartNoAxesColumn,
  ChevronRight,
  CircleHelp,
  Crown,
  Feather,
  Play as PlayIcon,
  Timer,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { DailyResponse } from '../../shared/api';
import { setSound, useSound } from '../sound';
import { useFit } from '../stage';
import { GoldButton, Stat, Ico, UiImg } from '../ui';

const CircleBtn = ({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className: string;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className={`absolute top-[8px] z-10 flex h-[48px] w-[48px] items-center justify-center active:scale-95 ${className}`}
  >
    {children}
  </button>
);

const Tile = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="flex h-[62px] flex-col items-center justify-center gap-[1px] text-[12.5px] font-bold text-[#eef3ff] transition-transform active:scale-95"
  >
    <span className="text-[#f6d98f]">{children}</span>
    {label}
  </button>
);

// Home is a launch pad: one big Play button, today's headline, and a short row of places to go.
export const HomeView = ({
  daily,
  onPlay,
  onAtlas,
  onTimes,
  onHelp,
  onSummary,
  onTop,
  onScribe,
}: {
  daily: DailyResponse;
  onPlay: () => void;
  onAtlas: () => void;
  onTimes: () => void;
  onHelp: () => void;
  onSummary: () => void;
  onTop: () => void;
  onScribe: () => void;
}) => {
  const soundOn = useSound();
  const { frontier, allOpen } = daily;
  const narrow = useFit().w < 420; // phone width: wider content column, no tag on the riddle row
  const pct = Math.min(
    100,
    Math.round((frontier.solves / Math.max(1, frontier.target)) * 100)
  );
  return (
    <div
      className={`absolute inset-0 flex flex-col pt-[2px] pb-[34px] px-(--side)`}
    >
      <CircleBtn label="My summary" onClick={onSummary} className="left-[12px]">
        <User size={18} strokeWidth={2} />
      </CircleBtn>
      <CircleBtn label="How to play" onClick={onHelp} className="right-[12px]">
        <CircleHelp size={19} strokeWidth={2} />
      </CircleBtn>
      <button
        type="button"
        onClick={() => setSound(!soundOn)}
        aria-label={
          soundOn ? 'Sound on, tap to mute' : 'Sound off, tap to turn on'
        }
        aria-pressed={soundOn}
        className="absolute top-[56px] right-[12px] z-10 flex h-[40px] w-[40px] items-center justify-center text-[#f6d98f] active:scale-95"
      >
        {soundOn ? (
          <Volume2 size={18} strokeWidth={2} />
        ) : (
          <VolumeX size={18} strokeWidth={2} />
        )}
      </button>

      <UiImg
        src="/ui/plaque.webp"
        alt="GLYPH CIPHER"
        className="rise mx-auto h-[82px] w-auto"
      />

      <div
        className="plank rise -mx-[2px] mt-[0px] flex h-[88px] items-center justify-between px-[10px]"
        style={{ animationDelay: '90ms' }}
      >
        <UiImg
          src="/ui/flake-m.webp"
          alt=""
          className="h-[24px] w-[24px] shrink-0 object-contain"
        />
        <div className="flex min-w-0 flex-col items-center gap-[2px]">
          <span className="rounded-full bg-[rgba(190,140,60,0.35)] px-[14px] py-[1px] text-[14.5px] leading-snug font-extrabold whitespace-nowrap">
            Today: #{daily.day}
          </span>
          <span className="truncate text-[22px] leading-tight font-extrabold whitespace-nowrap">
            The {daily.name}
          </span>
        </div>
        <UiImg
          src="/ui/flake-m.webp"
          alt=""
          className="h-[24px] w-[24px] shrink-0 object-contain"
        />
      </div>

      <div className="min-h-[6px] flex-1" />

      <div
        className="rise grid grid-cols-2 gap-[16px]"
        style={{ animationDelay: '170ms' }}
      >
        <button
          type="button"
          onClick={onTimes}
          aria-label="Fastest times"
          className="block w-full text-left transition-transform active:scale-[0.97]"
        >
          <Stat
            icon={<Ico name="people" size={40} />}
            className="h-[46px] w-full !justify-start !gap-[10px] px-[14px]"
          >
            <span className="flex flex-col leading-[1.05]">
              <span className="text-[19px] font-extrabold">
                {daily.decodedToday}
              </span>
              <span className="text-[12px] font-semibold whitespace-nowrap">
                players solved
              </span>
            </span>
          </Stat>
        </button>
        <button
          type="button"
          onClick={onSummary}
          aria-label="My summary"
          className="block w-full text-left transition-transform active:scale-[0.97]"
        >
          <Stat
            icon={<Ico name="fire" size={40} />}
            className="h-[46px] w-full !justify-start !gap-[10px] px-[14px]"
          >
            <span className="flex flex-col leading-[1.05]">
              <span className="text-[12.5px] font-semibold">Streak</span>
              <span className="text-[19px] font-extrabold whitespace-nowrap">
                {daily.streak} {daily.streak === 1 ? 'day' : 'days'}
              </span>
            </span>
          </Stat>
        </button>
      </div>

      <div
        className="rise mx-[1.5%] mt-[14px]"
        style={{ animationDelay: '250ms' }}
      >
        <GoldButton
          onClick={onPlay}
          icon={<PlayIcon size={22} className="fill-[#24160a]" />}
          className="h-[46px] w-full text-[20px]"
        >
          {daily.solved ? 'Review Today’s Puzzle' : 'Play Today’s Puzzle'}
        </GoldButton>
      </div>

      <div
        className="rise mx-[1.5%] mt-[12px] grid grid-cols-4 gap-[8px]"
        style={{ animationDelay: '300ms' }}
      >
        <Tile label="Atlas" onClick={onAtlas}>
          <BookOpen size={21} strokeWidth={1.8} />
        </Tile>
        <Tile label="Fastest" onClick={onTimes}>
          <Timer size={21} strokeWidth={1.8} />
        </Tile>
        <Tile label="Scribes" onClick={onTop}>
          <Crown size={21} strokeWidth={1.8} />
        </Tile>
        <Tile label="Summary" onClick={onSummary}>
          <ChartNoAxesColumn size={21} strokeWidth={2} />
        </Tile>
      </div>

      <div className="min-h-[6px] flex-1" />

      <button
        type="button"
        onClick={onScribe}
        className="hit rise panel flex h-[36px] items-center gap-[12px] rounded-[16px] px-[14px] text-left transition-transform active:scale-[0.98]"
        style={{ animationDelay: '340ms' }}
      >
        <Feather size={19} strokeWidth={1.8} className="text-[#f6d98f]" />
        <span className="flex-1 text-[15px] font-bold whitespace-nowrap">
          Write a riddle
        </span>
        <span
          className={`${narrow ? 'hidden' : ''} rounded-full border border-[rgba(246,194,90,0.45)] bg-[rgba(190,140,60,0.3)] px-[9px] py-[1px] text-[11.5px] font-bold text-[#f6d98f]`}
        >
          Players’ Pick
        </span>
        <ChevronRight size={18} className="shrink-0" />
      </button>

      <button
        type="button"
        onClick={onAtlas}
        aria-label="Open the Atlas"
        className="rise panel mt-[14px] flex h-[50px] items-center gap-[10px] rounded-[16px] px-[12px] text-left transition-transform active:scale-[0.98]"
        style={{ animationDelay: '380ms' }}
      >
        <UiImg
          src="/ui/crystal.webp"
          alt=""
          className="h-[40px] w-[40px] shrink-0 object-contain"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
          <span className="flex items-center justify-between gap-[8px] text-[13px] font-bold">
            <span className="truncate">
              {allOpen
                ? 'Community goal today'
                : `Next: ${daily.nextLanguage.name}`}
            </span>
            <span className="shrink-0 text-[#ffd37a]">{`${frontier.solves}/${frontier.target} decoded`}</span>
          </span>
          <span className="h-[7px] overflow-hidden rounded-full bg-[rgba(120,140,190,0.3)]">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-[#ffe08c] to-[#f6a93a] transition-[width] duration-700"
              style={{ width: `${Math.max(3, pct)}%` }}
            />
          </span>
        </span>
      </button>
    </div>
  );
};
