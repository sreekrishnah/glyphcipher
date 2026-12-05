import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { TimesEntry, TimesResponse } from '../../shared/api';
import { Avatar, DarkButton, fmtTime, Heading, Ico, UiImg } from '../ui';

const PAGE_SIZE = 4;

const Row = ({ e, i }: { e: TimesEntry; i: number }) => {
  const tier = Math.min(3, e.rank);
  return (
    <div
      style={{ animationDelay: `${i * 60}ms` }}
      className={`rise flex h-[54px] items-center gap-[8px] rounded-[16px] px-[8px] ${
        e.isMe ? 'panel-gold' : 'panel'
      }`}
    >
      <span
        aria-label={`Rank ${e.rank}`}
        className="relative flex h-[40px] w-[42px] shrink-0 items-center justify-center"
      >
        <UiImg
          src={`/ui/medal-${tier}.webp`}
          alt=""
          className="h-[40px] w-auto"
        />
        {e.rank > 3 && (
          <span className="absolute text-[14px] font-extrabold text-[#e8f0ff]">
            {e.rank}
          </span>
        )}
      </span>
      <Avatar url={e.avatarUrl} size={30} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-tight font-extrabold">
          u/{e.username}
          {e.isMe && ' (you)'}
        </span>
        <span
          className={`block truncate text-[12px] font-semibold ${e.isMe ? 'text-[#4a3010]' : 'text-[#9fb4e6]'}`}
        >
          {fmtTime(e.seconds)} + {e.wrong} wrong
          {e.hints > 0 && ` + ${e.hints} ${e.hints === 1 ? 'hint' : 'hints'}`}
        </span>
      </span>
      <span
        className={`text-[19px] font-extrabold tabular-nums ${e.isMe ? '' : 'text-[#f6d98f]'}`}
      >
        {fmtTime(e.score)}
      </span>
    </div>
  );
};

export const TimesView = ({
  data,
  loading,
}: {
  data: TimesResponse | null;
  loading: boolean;
}) => {
  const entries = data?.entries ?? [];
  const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const [page, setPage] = useState(0);
  const slice = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const meOffBoard = data?.me && !entries.some((e) => e.isMe) ? data.me : null;

  return (
    <div className="absolute inset-x-(--side) top-[21px] bottom-[16px] flex flex-col">
      <Heading
        icon={<Ico name="timer" size={26} />}
        sub={`Day ${data?.day ?? ''} · +${data?.penaltySeconds ?? 20}s per wrong, +${data?.hintPenaltySeconds ?? 30}s per hint`}
      >
        Fastest Times
      </Heading>

      {loading && !data ? (
        <p className="mt-[40px] text-center text-[14px] font-semibold text-[#c8d6ff]">
          Loading…
        </p>
      ) : entries.length === 0 ? (
        <p className="mt-[36px] text-center text-[15px] leading-snug font-bold text-[#eef3ff]">
          Nobody has a recorded time for this puzzle yet.
          <br />
          <span className="text-[#f6d98f]">Be the first on the board!</span>
        </p>
      ) : (
        <div className="mt-[12px] flex flex-col gap-[8px]">
          {slice.map((e, i) => (
            <Row key={e.rank} e={e} i={i} />
          ))}
          {meOffBoard && page === pages - 1 && (
            <div className="mt-[2px]">
              <p className="mb-[3px] text-center text-[11.5px] font-bold text-[#9fb4e6]">
                Your result
              </p>
              <Row e={meOffBoard} i={slice.length} />
            </div>
          )}
        </div>
      )}

      {pages > 1 && (
        <div className="mt-auto flex items-center justify-between">
          <DarkButton
            onClick={() => setPage((page - 1 + pages) % pages)}
            icon={<ChevronLeft size={16} />}
            className="hit h-[36px] w-[84px] text-[14px]"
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
            className="hit h-[36px] w-[84px] flex-row-reverse text-[14px]"
          >
            Next
          </DarkButton>
        </div>
      )}
    </div>
  );
};
