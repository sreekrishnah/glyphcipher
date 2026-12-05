import { useCallback, useEffect, useState } from 'react';
import type {
  DailyResponse,
  LeaderboardResponse,
  RiddleCard,
  RiddleListResponse,
  ScribeLeaderboardEntry,
  SummaryResponse,
  TimesResponse,
  ValidateResponse,
} from '../shared/api';
import { DecodeView } from './views/DecodeView';
import { HomeView } from './views/HomeView';
import { AtlasView, HowToPlayView, TopScribesView } from './views/OverlayViews';
import { RiddlesView } from './views/RiddlesView';
import { RunView } from './views/RunView';
import { ScribeGate, ScribeView } from './views/ScribeView';
import { Stage } from './stage';
import { ToastHost } from './ToastHost';
import { SplashView } from './views/SplashView';
import { SummaryView } from './views/SummaryView';
import { TimesView } from './views/TimesView';
import { topLiked } from '../shared/rules';
import { BackButton, TabBar, type Tab } from './ui';
import { preloadUiAssets } from './uiAssets';

type Screen =
  | 'splash'
  | 'home'
  | Tab
  | 'atlas'
  | 'top'
  | 'help'
  | 'times'
  | 'summary'
  | 'run';

// Players' Pick (the most-liked community riddle) leads the list
const pickFirst = (list: RiddleCard[]): RiddleCard[] => {
  const pick = topLiked(list);
  return pick ? [pick, ...list.filter((r) => r.id !== pick.id)] : list;
};

export const Play = ({ initial = 'splash' }: { initial?: Screen }) => {
  const [screen, setScreen] = useState<Screen>(initial);
  const [daily, setDaily] = useState<DailyResponse | null>(null);
  const [riddles, setRiddles] = useState<RiddleCard[]>([]);
  const [riddlesLoading, setRiddlesLoading] = useState(true);
  const [focusedRiddleId, setFocusedRiddleId] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<ScribeLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [times, setTimes] = useState<TimesResponse | null>(null);
  const [timesLoading, setTimesLoading] = useState(false);
  const [timesFrom, setTimesFrom] = useState<Screen>('home');
  const [summaryFrom, setSummaryFrom] = useState<Screen>('home');
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDay = useCallback(async (day?: number) => {
    try {
      const r = await fetch(day ? `/api/daily?day=${day}` : '/api/daily');
      if (!r.ok) throw new Error('bad status');
      const data: DailyResponse = await r.json();
      setDaily(data);
      setError(null);
    } catch {
      setError('Could not load today’s language.');
    }
  }, []);

  const loadRiddles = useCallback(async () => {
    setRiddlesLoading(true);
    try {
      const r = await fetch('/api/scribe/list');
      if (!r.ok) return;
      const data: RiddleListResponse = await r.json();
      setRiddles(pickFirst(data.riddles));
    } finally {
      setRiddlesLoading(false);
    }
  }, []);

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const r = await fetch('/api/leaderboard');
      if (!r.ok) return;
      const data: LeaderboardResponse = await r.json();
      setLeaderboard(data.entries);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    preloadUiAssets();
    let active = true;
    const init = async () => {
      try {
        const r = await fetch('/api/daily');
        if (!r.ok) throw new Error('bad status');
        const data: DailyResponse = await r.json();
        if (active) setDaily(data);
      } catch {
        if (active) setError('Could not load today’s language.');
      }
      try {
        const r = await fetch('/api/scribe/list');
        if (r.ok) {
          const data: RiddleListResponse = await r.json();
          if (active) setRiddles(pickFirst(data.riddles));
        }
      } finally {
        if (active) setRiddlesLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleSolvedUpdate = (res: ValidateResponse) => {
    setDaily((prev) =>
      prev
        ? {
            ...prev,
            attempts: res.attempts,
            decodedToday: res.decodedToday,
            solved: res.solved ?? prev.solved,
            atlas: prev.atlas.map((a) =>
              a.day === prev.day
                ? {
                    ...a,
                    solved: Boolean(res.solved ?? a.solved),
                    attempts: res.attempts,
                  }
                : a
            ),
          }
        : prev
    );
    // a solve can open the next language: refresh the unlock state quietly
    if (res.correct) void loadDay(daily?.day);
  };

  const loadTimes = useCallback(async (day: number) => {
    setTimesLoading(true);
    try {
      const r = await fetch(`/api/times?day=${day}`);
      if (!r.ok) return;
      setTimes(await r.json());
    } finally {
      setTimesLoading(false);
    }
  }, []);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const r = await fetch('/api/summary');
      if (!r.ok) return;
      setSummary(await r.json());
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const goHome = useCallback(() => setScreen('home'), []);

  const go = (next: Screen, day?: number) => {
    if (next === 'times') setTimesFrom(screen);
    if (next === 'summary' && screen !== 'times') setSummaryFrom(screen);
    setScreen(next);
    if (next === 'riddles') void loadRiddles();
    if (next === 'top') void loadLeaderboard();
    if (next === 'times' && daily) {
      setTimes(null);
      void loadTimes(day ?? daily.day);
    }
    if (next === 'summary') void loadSummary();
  };

  if (error) {
    return (
      <Stage>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[14px] text-center">
          <p className="text-[16px] font-bold text-[#ffd3da]">{error}</p>
          <button
            type="button"
            onClick={() => void loadDay()}
            className="gold h-[42px] rounded-full px-[24px] text-[17px] font-extrabold"
          >
            Retry
          </button>
        </div>
      </Stage>
    );
  }

  if (screen === 'splash' || !daily) {
    return (
      <Stage>
        <SplashView ready={Boolean(daily)} onDone={goHome} />
      </Stage>
    );
  }

  const tabActive: Tab | null =
    screen === 'decode' || screen === 'scribe' || screen === 'riddles'
      ? screen
      : null;
  const showTabs = tabActive !== null || screen === 'atlas';

  return (
    <Stage>
      <ToastHost />
      {showTabs && (
        <TabBar
          active={screen === 'atlas' ? 'decode' : tabActive}
          onSelect={go}
          onHome={goHome}
          homeOnly={screen === 'decode' && !daily.solved}
        />
      )}
      {(screen === 'top' ||
        screen === 'help' ||
        screen === 'times' ||
        screen === 'summary' ||
        screen === 'run') && (
        <BackButton
          onClick={() =>
            go(
              screen === 'run'
                ? 'decode'
                : screen === 'times'
                  ? timesFrom
                  : screen === 'summary'
                    ? summaryFrom
                    : screen === 'top'
                      ? 'riddles'
                      : 'home'
            )
          }
        />
      )}

      <div key={screen} className="screen-in absolute inset-0">
        {screen === 'home' && (
          <HomeView
            daily={daily}
            onPlay={() => go('decode')}
            onAtlas={() => go('atlas')}
            onTimes={() => go('times', daily.day)}
            onHelp={() => go('help')}
            onSummary={() => go('summary')}
            onTop={() => go('top')}
            onScribe={() => go('scribe')}
          />
        )}
        {screen === 'decode' && (
          <DecodeView
            key={daily.day}
            daily={daily}
            onSolvedUpdate={handleSolvedUpdate}
            onHome={() => go('home')}
            onSummary={() => go('summary')}
            onRun={() => go('run')}
            onReload={() => void loadDay(daily.day)}
          />
        )}
        {screen === 'scribe' && !daily.solved && (
          <ScribeGate onPlay={() => go('decode')} />
        )}
        {screen === 'scribe' && daily.solved && (
          <ScribeView
            day={daily.day}
            languageName={daily.name}
            onPublished={(riddle) => {
              setRiddles((prev) => [riddle, ...prev]);
              setFocusedRiddleId(riddle.id);
            }}
            onDeleted={(id) => {
              setRiddles((prev) => prev.filter((r) => r.id !== id));
              if (focusedRiddleId === id) setFocusedRiddleId(null);
            }}
            onViewInRiddles={(id) => {
              setFocusedRiddleId(id);
              go('riddles');
            }}
          />
        )}
        {screen === 'riddles' && (
          <RiddlesView
            riddles={riddles}
            loading={riddlesLoading}
            focusedId={focusedRiddleId}
            onClearFocus={() => setFocusedRiddleId(null)}
            onUpdated={(u) =>
              setRiddles((prev) => prev.map((r) => (r.id === u.id ? u : r)))
            }
            onDeleted={(id) =>
              setRiddles((prev) => prev.filter((r) => r.id !== id))
            }
            onGoScribe={() => go('scribe')}
            onTop={() => go('top')}
          />
        )}
        {screen === 'atlas' && (
          <AtlasView
            entries={daily.atlas}
            currentDay={daily.day}
            unlocked={daily.unlocked}
            target={daily.frontier.target}
            onSelectDay={(d) => {
              go('decode');
              void loadDay(d);
            }}
          />
        )}
        {screen === 'top' && (
          <TopScribesView
            entries={leaderboard}
            loading={leaderboardLoading}
            onRiddles={() => go('riddles')}
          />
        )}
        {screen === 'help' && <HowToPlayView />}
        {screen === 'run' && <RunView />}
        {screen === 'times' && (
          <TimesView data={times} loading={timesLoading} />
        )}
        {screen === 'summary' && (
          <SummaryView
            data={summary}
            loading={summaryLoading}
            onTimes={(d) => go('times', d)}
            onScribe={() => go('scribe')}
          />
        )}
      </div>
    </Stage>
  );
};
