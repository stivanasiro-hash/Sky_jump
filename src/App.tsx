import React, { useState, useCallback, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Coins,
  Share2,
  Check,
} from 'lucide-react';
import { SkyJumpCanvas } from './components/SkyJumpCanvas';
import { AdBanner } from './components/AdBanner';
import { LeaderboardModal } from './components/LeaderboardModal';
import {
  DIFFICULTY_CONFIGS,
  Difficulty,
  GameState,
  RunStats,
} from './game/types';
import { sound } from './utils/sound';

const BEST_SCORES_KEY = 'sky_jump_best_scores_v2';
const TOTAL_COINS_KEY = 'sky_jump_total_coins_v1';
const PLAYER_NAME_KEY = 'sky_jump_player_name_v1';
const DIFFICULTY_KEY = 'sky_jump_difficulty_v1';

type BestScoresMap = Record<Difficulty, number>;

function loadBestScores(): BestScoresMap {
  const defaults: BestScoresMap = { easy: 0, medium: 0, hard: 0 };
  try {
    const raw = localStorage.getItem(BEST_SCORES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BestScoresMap>;
      return {
        easy: Number.isFinite(parsed.easy) ? Math.max(0, Number(parsed.easy)) : 0,
        medium: Number.isFinite(parsed.medium) ? Math.max(0, Number(parsed.medium)) : 0,
        hard: Number.isFinite(parsed.hard) ? Math.max(0, Number(parsed.hard)) : 0,
      };
    }
    const legacy = localStorage.getItem('sky_jump_best_score_v1');
    if (legacy) {
      const num = parseInt(legacy, 10);
      if (Number.isFinite(num) && num > 0) {
        defaults.medium = num;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

function loadNumber(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function loadDifficulty(): Difficulty {
  try {
    const raw = localStorage.getItem(DIFFICULTY_KEY);
    if (raw === 'easy' || raw === 'medium' || raw === 'hard') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'easy';
}

function loadPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

const DIFFICULTY_STYLES: Record<
  Difficulty,
  { active: string; inactive: string }
> = {
  easy: {
    active: 'bg-emerald-500 text-white border-b-4 border-emerald-700 shadow-md',
    inactive: 'bg-emerald-50 text-emerald-800 border-b-4 border-emerald-200 hover:bg-emerald-100',
  },
  medium: {
    active: 'bg-amber-500 text-white border-b-4 border-amber-700 shadow-md',
    inactive: 'bg-amber-50 text-amber-900 border-b-4 border-amber-200 hover:bg-amber-100',
  },
  hard: {
    active: 'bg-rose-500 text-white border-b-4 border-rose-700 shadow-md',
    inactive: 'bg-rose-50 text-rose-800 border-b-4 border-rose-200 hover:bg-rose-100',
  },
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>(() => loadDifficulty());
  const [runKey, setRunKey] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [jumps, setJumps] = useState<number>(0);
  const [coins, setCoins] = useState<number>(0);
  const [bestScores, setBestScores] = useState<BestScoresMap>(() => loadBestScores());
  const [totalCoins, setTotalCoins] = useState<number>(() => loadNumber(TOTAL_COINS_KEY));
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [lastRun, setLastRun] = useState<RunStats | null>(null);

  // Global Leaderboard & Share state
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName());
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [leaderboardFilter, setLeaderboardFilter] = useState<Difficulty | 'all'>('all');
  const [submittingScore, setSubmittingScore] = useState<boolean>(false);
  const [submittedRank, setSubmittedRank] = useState<number | null>(null);
  const [submittedEntryId, setSubmittedEntryId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const currentBestScore = bestScores[difficulty];

  const handleSelectDifficulty = useCallback((nextDiff: Difficulty) => {
    sound.unlock();
    sound.playClick();
    setDifficulty(nextDiff);
    try {
      localStorage.setItem(DIFFICULTY_KEY, nextDiff);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleScoreUpdate = useCallback(
    (nextScore: number, nextJumps: number, nextCoins: number) => {
      setScore(nextScore);
      setJumps(nextJumps);
      setCoins(nextCoins);
    },
    []
  );

  const handleStartGame = useCallback(() => {
    sound.unlock();
    sound.playClick();
    setScore(0);
    setJumps(0);
    setCoins(0);
    setLastRun(null);
    setSubmittedRank(null);
    setSubmittedEntryId(null);
    setSubmitError(null);
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  }, []);

  const handleGameOver = useCallback(
    (stats: RunStats) => {
      setLastRun(stats);
      setScore(stats.score);
      setJumps(stats.jumps);
      setCoins(stats.coins);
      setSubmittedRank(null);
      setSubmittedEntryId(null);
      setSubmitError(null);

      setBestScores((prev) => {
        if (stats.bestScore > prev[stats.difficulty]) {
          const updated = { ...prev, [stats.difficulty]: stats.bestScore };
          try {
            localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(updated));
          } catch {
            // Ignore storage errors
          }
          return updated;
        }
        return prev;
      });

      if (stats.coins > 0) {
        setTotalCoins((prev) => {
          const updated = prev + stats.coins;
          try {
            localStorage.setItem(TOTAL_COINS_KEY, String(updated));
          } catch {
            // Ignore storage errors
          }
          return updated;
        });
      }

      setGameState('GAME_OVER');
    },
    []
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleTogglePause = useCallback(() => {
    sound.playClick();
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const handleReturnTitle = useCallback(() => {
    sound.playClick();
    setRunKey((k) => k + 1);
    setGameState('TITLE_MENU');
  }, []);

  const handleOpenLeaderboard = useCallback((filterMode: Difficulty | 'all' = 'all') => {
    sound.playClick();
    setLeaderboardFilter(filterMode);
    setLeaderboardOpen(true);
  }, []);

  const handleSubmitScore = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!lastRun || submittingScore || submittedEntryId) return;

      const trimmedName = playerName.trim().slice(0, 20);
      if (!trimmedName) {
        setSubmitError('Please enter your name first.');
        return;
      }

      try {
        localStorage.setItem(PLAYER_NAME_KEY, trimmedName);
      } catch {
        // Ignore storage errors
      }

      setSubmittingScore(true);
      setSubmitError(null);

      try {
        const res = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerName: trimmedName,
            score: lastRun.score,
            jumps: lastRun.jumps,
            coins: lastRun.coins,
            difficulty: lastRun.difficulty,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          overallRank?: number | null;
          entry?: { id: string };
        };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to save score.');
        }
        sound.playNewBest();
        setSubmittedRank(data.overallRank ?? null);
        setSubmittedEntryId(data.entry?.id ?? null);
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : 'Unable to save score right now.'
        );
      } finally {
        setSubmittingScore(false);
      }
    },
    [lastRun, playerName, submittingScore, submittedEntryId]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (leaderboardOpen) {
          setLeaderboardOpen(false);
          return;
        }
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          handleTogglePause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, leaderboardOpen, handleTogglePause]);

  // Share links for WhatsApp and Facebook
  const appUrl = typeof window !== 'undefined' ? window.location.href : '';
  const shareMessage = lastRun
    ? `I scored ${lastRun.score} points on ${DIFFICULTY_CONFIGS[lastRun.difficulty].label} mode in Sky Jump! Can you beat my score?`
    : 'Come play Sky Jump and beat my best score!';
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareMessage} ${appUrl}`)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    appUrl
  )}&quote=${encodeURIComponent(shareMessage)}`;

  return (
    <div className="flex flex-col w-full h-[100dvh] overflow-hidden bg-sky-400">
      {/* Main Playable Sky Viewport */}
      <main className="relative flex-1 w-full overflow-hidden">
        <SkyJumpCanvas
          gameState={gameState}
          difficulty={difficulty}
          bestScore={currentBestScore}
          runKey={runKey}
          onScoreUpdate={handleScoreUpdate}
          onGameOver={handleGameOver}
        />

        {/* Top Unobtrusive HUD */}
        <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 sm:px-6 pt-3 sm:pt-4 gap-4">
          <div className="flex items-center gap-5 sm:gap-7">
            {gameState !== 'TITLE_MENU' ? (
              <>
                <div className="drop-shadow-[0_2px_4px_rgba(15,23,42,0.35)]">
                  <div className="text-[11px] font-bold text-white/85 leading-none">
                    Score · {DIFFICULTY_CONFIGS[difficulty].label}
                  </div>
                  <div className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums leading-tight">
                    {score}
                  </div>
                </div>

                <div className="drop-shadow-[0_2px_4px_rgba(15,23,42,0.35)] flex items-center gap-1.5">
                  <Coins className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="text-[11px] font-bold text-white/85 leading-none">
                      Coins
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-amber-200 tabular-nums leading-tight">
                      {coins}
                    </div>
                  </div>
                </div>

                <div className="hidden sm:block drop-shadow-[0_2px_4px_rgba(15,23,42,0.35)]">
                  <div className="text-[11px] font-bold text-white/85 leading-none">
                    Best
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-bold text-white/95 tabular-nums leading-tight">
                    {Math.max(currentBestScore, score)}
                  </div>
                </div>
              </>
            ) : (
              <div className="drop-shadow-[0_2px_4px_rgba(15,23,42,0.3)] flex items-center gap-4 text-white">
                {currentBestScore > 0 && (
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <Trophy className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <span className="tabular-nums">
                      {DIFFICULTY_CONFIGS[difficulty].label} Best: {currentBestScore}
                    </span>
                  </div>
                )}
                {totalCoins > 0 && (
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <Coins className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <span className="tabular-nums">{totalCoins}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-2.5 shrink-0">
            {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-white/90 hover:bg-white text-slate-800 shadow-md border-b-4 border-slate-300 active:border-b-0 active:translate-y-1 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                {gameState === 'PAUSED' ? (
                  <Play className="w-5 h-5 fill-slate-800" />
                ) : (
                  <Pause className="w-5 h-5 fill-slate-800" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-white/90 hover:bg-white text-slate-800 shadow-md border-b-4 border-slate-300 active:border-b-0 active:translate-y-1 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              {muted ? (
                <VolumeX className="w-5 h-5 text-rose-500" />
              ) : (
                <Volume2 className="w-5 h-5 text-sky-600" />
              )}
            </button>
          </div>
        </header>

        {/* Subtle Tap Prompt on First 2 Jumps */}
        {gameState === 'PLAYING' && jumps < 2 && (
          <div className="pointer-events-none absolute bottom-6 left-0 right-0 z-10 flex justify-center px-4">
            <p className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_6px_rgba(15,23,42,0.5)] animate-pulse text-center">
              Tap anywhere to jump higher!
            </p>
          </div>
        )}

        {/* TITLE MENU OVERLAY */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-sky-950/15 backdrop-blur-[2px]">
            <div className="w-full max-w-md max-h-full overflow-y-auto rounded-3xl bg-white/95 shadow-2xl p-5 sm:p-7 text-center border-b-8 border-sky-200">
              <div className="animate-float-slow mb-1.5">
                <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-sky-600 drop-shadow-sm">
                  Sky Jump
                </h1>
              </div>

              <p className="text-slate-600 text-sm sm:text-base font-medium leading-relaxed mb-4">
                Bounce from cloud to cloud, collect golden coins, and tap to leap across gaps without falling.
              </p>

              {/* 3 Difficulty Levels */}
              <div className="mb-5">
                <div className="text-xs font-bold text-slate-500 mb-2">
                  Choose Difficulty
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                    const isActive = difficulty === level;
                    const styles = DIFFICULTY_STYLES[level];
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => handleSelectDifficulty(level)}
                        className={`min-h-[48px] px-3 py-2 rounded-2xl font-display text-base sm:text-lg font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer active:translate-y-1 active:border-b-0 ${
                          isActive ? styles.active : styles.inactive
                        }`}
                      >
                        {DIFFICULTY_CONFIGS[level].label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500 font-medium mt-2">
                  {DIFFICULTY_CONFIGS[difficulty].description}
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="w-full min-h-[58px] px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display text-2xl font-bold shadow-lg border-b-[6px] border-emerald-700 active:border-b-0 active:translate-y-[6px] transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <Play className="w-6 h-6 fill-white shrink-0" aria-hidden="true" />
                  <span>Play Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenLeaderboard('all')}
                  className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-display text-xl font-bold shadow-md border-b-4 border-amber-600 active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
                >
                  <Trophy className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Global Leaderboard</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl p-6 sm:p-8 text-center border-b-8 border-slate-200">
              <h2 className="font-display text-4xl font-bold text-slate-900 mb-2">
                Game Paused
              </h2>
              <p className="text-slate-600 font-medium mb-6 tabular-nums">
                {DIFFICULTY_CONFIGS[difficulty].label} · Score: {score} · Coins: {coins}
              </p>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="w-full min-h-[56px] px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display text-xl font-bold shadow-md border-b-[5px] border-emerald-700 active:border-b-0 active:translate-y-[5px] transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-white shrink-0" aria-hidden="true" />
                  <span>Resume</span>
                </button>

                <button
                  type="button"
                  onClick={handleStartGame}
                  className="w-full min-h-[54px] px-8 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display text-xl font-bold shadow-md border-b-[5px] border-sky-700 active:border-b-0 active:translate-y-[5px] transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Restart</span>
                </button>

                <button
                  type="button"
                  onClick={handleReturnTitle}
                  className="w-full min-h-[48px] px-6 py-3 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-display text-lg font-bold border-b-4 border-slate-300 active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY */}
        {gameState === 'GAME_OVER' && lastRun && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-sm">
            <div className="w-full max-w-md max-h-full overflow-y-auto rounded-3xl bg-white shadow-2xl p-5 sm:p-7 text-center border-b-8 border-sky-200">
              <h2 className="font-display text-4xl font-bold text-rose-500 mb-1">
                Game Over
              </h2>
              <p className="text-slate-600 font-medium text-sm mb-4">
                {lastRun.isNewBest
                  ? 'Amazing! You set a brand new best score!'
                  : `${DIFFICULTY_CONFIGS[lastRun.difficulty].label} mode · Jumps: ${lastRun.jumps} · Coins: ${lastRun.coins}`}
              </p>

              {/* Score & Best Score */}
              <div className="grid grid-cols-2 gap-4 py-3 mb-4 border-y border-slate-200">
                <div>
                  <div className="text-xs font-bold text-slate-500 mb-0.5">
                    Score
                  </div>
                  <div className="font-display text-4xl font-bold text-sky-600 tabular-nums">
                    {lastRun.score}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-500 mb-0.5 flex items-center justify-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                    <span>Best ({DIFFICULTY_CONFIGS[lastRun.difficulty].label})</span>
                  </div>
                  <div className="font-display text-4xl font-bold text-amber-500 tabular-nums">
                    {lastRun.bestScore}
                  </div>
                </div>
              </div>

              {/* Save to Global Leaderboard */}
              <form onSubmit={handleSubmitScore} className="mb-4">
                {submittedEntryId ? (
                  <div className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold text-sm flex items-center justify-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>
                      Saved to Global Leaderboard
                      {submittedRank ? ` · Overall Rank #${submittedRank}` : '!'}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-stretch gap-2">
                    <input
                      type="text"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      maxLength={20}
                      placeholder="Your name"
                      aria-label="Your name for the global leaderboard"
                      className="flex-1 min-w-0 min-h-[48px] px-3.5 py-2 rounded-2xl bg-slate-100 border-2 border-slate-200 focus:border-sky-500 focus:bg-white focus:outline-none text-slate-900 font-semibold text-sm"
                    />
                    <button
                      type="submit"
                      disabled={submittingScore}
                      className="min-h-[48px] px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-amber-950 font-display text-base font-bold border-b-4 border-amber-600 active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {submittingScore ? 'Saving...' : 'Save Score'}
                    </button>
                  </div>
                )}
                {submitError && (
                  <p className="text-xs font-semibold text-rose-600 mt-1.5">
                    {submitError}
                  </p>
                )}
              </form>

              {/* Share Score on WhatsApp & Facebook */}
              <div className="mb-4">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 mb-2">
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Share Score</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => sound.playClick()}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#25D366] hover:bg-[#22c55e] text-white font-display text-base font-bold shadow-sm border-b-4 border-[#15803d] active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 flex items-center justify-center"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={facebookHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => sound.playClick()}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#1877F2] hover:bg-[#2563eb] text-white font-display text-base font-bold shadow-sm border-b-4 border-[#1d4ed8] active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 flex items-center justify-center"
                  >
                    Facebook
                  </a>
                </div>
              </div>

              {/* Play Again & Leaderboard Actions */}
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="w-full min-h-[56px] px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display text-2xl font-bold shadow-lg border-b-[6px] border-emerald-700 active:border-b-0 active:translate-y-[6px] transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <RotateCcw className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <span>Play Again</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenLeaderboard(lastRun.difficulty)}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-purple-500 hover:bg-purple-400 text-white font-display text-base font-bold shadow-md border-b-4 border-purple-700 active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Leaderboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReturnTitle}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display text-base font-bold shadow-md border-b-4 border-sky-700 active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Ad Banner Placement */}
      <AdBanner />

      {/* Global Leaderboard Modal */}
      <LeaderboardModal
        isOpen={leaderboardOpen}
        initialFilter={leaderboardFilter}
        highlightEntryId={submittedEntryId}
        onClose={() => setLeaderboardOpen(false)}
      />
    </div>
  );
}
