import React, { useEffect, useState, useCallback } from 'react';
import { Trophy, X, RefreshCw, Coins } from 'lucide-react';
import { Difficulty, LeaderboardEntry } from '../game/types';

interface LeaderboardModalProps {
  isOpen: boolean;
  initialFilter?: Difficulty | 'all';
  highlightEntryId?: string | null;
  onClose: () => void;
}

const FILTER_TABS: { id: Difficulty | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  initialFilter = 'all',
  highlightEntryId = null,
  onClose,
}) => {
  const [filter, setFilter] = useState<Difficulty | 'all'>(initialFilter);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFilter(initialFilter);
    }
  }, [isOpen, initialFilter]);

  const fetchLeaderboard = useCallback(async (selectedFilter: Difficulty | 'all') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/leaderboard?difficulty=${encodeURIComponent(selectedFilter)}&limit=25`
      );
      if (!res.ok) {
        throw new Error('Could not load leaderboard.');
      }
      const data = (await res.json()) as { entries?: LeaderboardEntry[] };
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      setError('Unable to reach the global leaderboard right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void fetchLeaderboard(filter);
    }
  }, [isOpen, filter, fetchLeaderboard]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg max-h-[85dvh] flex flex-col rounded-3xl bg-white shadow-2xl border-b-8 border-amber-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy className="w-6 h-6 text-amber-500 shrink-0" aria-hidden="true" />
            <h2
              id="leaderboard-title"
              className="font-display text-2xl sm:text-3xl font-bold text-slate-900 truncate"
            >
              Global Leaderboard
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Difficulty Filter Tabs */}
        <div className="px-5 sm:px-6 pt-3 pb-2 shrink-0">
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-2xl">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-xl font-display text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Entries List */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-2">
          {loading ? (
            <div className="py-12 text-center text-slate-500 font-medium">
              Loading best scores...
            </div>
          ) : error ? (
            <div className="py-10 text-center">
              <p className="text-rose-600 font-medium mb-4">{error}</p>
              <button
                type="button"
                onClick={() => void fetchLeaderboard(filter)}
                className="min-h-[44px] px-6 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display text-base font-bold border-b-4 border-sky-700 active:border-b-0 active:translate-y-1 transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-display text-xl font-bold text-slate-700 mb-1">
                No scores yet
              </p>
              <p className="text-sm text-slate-500">
                Play a round and save your score to claim the #1 spot!
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-slate-100">
              {entries.map((entry, index) => {
                const rank = index + 1;
                const isHighlighted = highlightEntryId === entry.id;
                const rankColor =
                  rank === 1
                    ? 'text-amber-500'
                    : rank === 2
                    ? 'text-slate-500'
                    : rank === 3
                    ? 'text-orange-600'
                    : 'text-slate-400';

                return (
                  <li
                    key={entry.id}
                    className={`flex items-center justify-between gap-3 py-3 px-2 rounded-xl ${
                      isHighlighted ? 'bg-amber-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`font-display text-lg font-bold w-8 text-center tabular-nums shrink-0 ${rankColor}`}
                      >
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {entry.playerName}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                          <span>{DIFFICULTY_LABELS[entry.difficulty]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Coins className="w-3 h-3 text-amber-500" aria-hidden="true" />
                            {entry.coins}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="font-display text-2xl font-bold text-sky-600 tabular-nums shrink-0">
                      {entry.score}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Footer Action */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display text-xl font-bold shadow-md border-b-4 border-sky-700 active:border-b-0 active:translate-y-1 transition-all whitespace-nowrap cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
