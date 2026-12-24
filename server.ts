import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type Difficulty = 'easy' | 'medium' | 'hard';

interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  jumps: number;
  coins: number;
  difficulty: Difficulty;
  createdAt: string;
}

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');
const MAX_ENTRIES = 150;

const VALID_DIFFICULTIES = new Set<string>(['easy', 'medium', 'hard']);

function ensureDataFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LEADERBOARD_FILE)) {
    fs.writeFileSync(LEADERBOARD_FILE, '[]', 'utf-8');
  }
}

function readEntries(): LeaderboardEntry[] {
  try {
    ensureDataFile();
    const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LeaderboardEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.playerName === 'string' &&
        typeof item.score === 'number' &&
        VALID_DIFFICULTIES.has(item.difficulty)
    );
  } catch {
    return [];
  }
}

function writeEntries(entries: LeaderboardEntry[]): void {
  ensureDataFile();
  const tmpFile = `${LEADERBOARD_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(entries, null, 2), 'utf-8');
  fs.renameSync(tmpFile, LEADERBOARD_FILE);
}

function sortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.coins !== a.coins) return b.coins - a.coins;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function sanitizePlayerName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\r\n\t<>]/g, '').trim().slice(0, 20);
  if (cleaned.length < 1) return null;
  return cleaned;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  // GET /api/leaderboard?difficulty=all|easy|medium|hard&limit=25
  app.get('/api/leaderboard', (req, res) => {
    const diffParam = typeof req.query.difficulty === 'string' ? req.query.difficulty : 'all';
    const rawLimit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 25;
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 25;

    let entries = sortEntries(readEntries());
    if (diffParam !== 'all' && VALID_DIFFICULTIES.has(diffParam)) {
      entries = entries.filter((entry) => entry.difficulty === diffParam);
    }

    res.json({
      entries: entries.slice(0, limit),
      total: entries.length,
    });
  });

  // POST /api/leaderboard
  app.post('/api/leaderboard', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const playerName = sanitizePlayerName(body.playerName);
    if (!playerName) {
      res.status(400).json({ error: 'Please enter a player name (1 to 20 characters).' });
      return;
    }

    const difficulty = typeof body.difficulty === 'string' ? body.difficulty : '';
    if (!VALID_DIFFICULTIES.has(difficulty)) {
      res.status(400).json({ error: 'Invalid difficulty level.' });
      return;
    }

    const score = typeof body.score === 'number' ? Math.floor(body.score) : -1;
    const jumps = typeof body.jumps === 'number' ? Math.floor(body.jumps) : 0;
    const coins = typeof body.coins === 'number' ? Math.floor(body.coins) : 0;

    if (!Number.isFinite(score) || score < 0 || score > 250000) {
      res.status(400).json({ error: 'Invalid score value.' });
      return;
    }

    if (!Number.isFinite(jumps) || jumps < 0 || jumps > 250000) {
      res.status(400).json({ error: 'Invalid jumps value.' });
      return;
    }

    if (!Number.isFinite(coins) || coins < 0 || coins > 100000) {
      res.status(400).json({ error: 'Invalid coins value.' });
      return;
    }

    const newEntry: LeaderboardEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      playerName,
      score,
      jumps,
      coins,
      difficulty: difficulty as Difficulty,
      createdAt: new Date().toISOString(),
    };

    const existing = readEntries();
    const sorted = sortEntries([...existing, newEntry]).slice(0, MAX_ENTRIES);
    writeEntries(sorted);

    const overallRank = sorted.findIndex((item) => item.id === newEntry.id) + 1;
    const diffSorted = sorted.filter((item) => item.difficulty === newEntry.difficulty);
    const difficultyRank = diffSorted.findIndex((item) => item.id === newEntry.id) + 1;

    res.status(201).json({
      entry: newEntry,
      overallRank: overallRank > 0 ? overallRank : null,
      difficultyRank: difficultyRank > 0 ? difficultyRank : null,
      entries: sorted.slice(0, 25),
    });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sky Jump server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sky Jump server:', err);
  process.exit(1);
});
