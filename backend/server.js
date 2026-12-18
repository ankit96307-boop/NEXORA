'use strict';

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const TOKEN_SECRET = process.env.NEXORA_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_SECRET = process.env.NEXORA_ADMIN_SECRET || 'nexora-admin-2026-secure';
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'nexora_db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ─── IST (Asia/Kolkata) Helper ────────────────────────────────────────────────
function nowIST() {
  const now = new Date();
  const istStr = now.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  return { iso: now.toISOString(), epochMs: now.getTime(), istFormatted: `${istStr} IST`, istDateKey: dateKey };
}

function getPeriodStartMs(period) {
  const now = Date.now();
  const istOffset = 5.5 * 3600 * 1000;
  const istDate = new Date(now + istOffset);
  if (period === 'daily') {
    istDate.setUTCHours(0, 0, 0, 0);
    return istDate.getTime() - istOffset;
  }
  if (period === 'weekly') {
    const day = istDate.getUTCDay();
    istDate.setUTCDate(istDate.getUTCDate() - ((day + 6) % 7));
    istDate.setUTCHours(0, 0, 0, 0);
    return istDate.getTime() - istOffset;
  }
  if (period === 'monthly') {
    istDate.setUTCDate(1);
    istDate.setUTCHours(0, 0, 0, 0);
    return istDate.getTime() - istOffset;
  }
  return 0;
}

// ─── Initial Database Schema ──────────────────────────────────────────────────
function createInitialDB() {
  return {
    meta: { version: 2, nextPlayerSeq: 1 },
    players: {},
    languages: ['hi', 'en', 'bn', 'te', 'mr', 'ta', 'gu', 'kn'],
    country_themes: [
      { id: 'in_traditional', country: 'IN', name: 'Traditional India', price: 0 },
      { id: 'in_rajasthan', country: 'IN', name: 'Royal Rajasthan', price: 100 },
      { id: 'in_taj', country: 'IN', name: 'Taj Mahal', price: 100 },
      { id: 'in_himalaya', country: 'IN', name: 'Himalayan India', price: 100 },
      { id: 'in_festival', country: 'IN', name: 'Indian Festival', price: 100 },
      { id: 'in_peacock', country: 'IN', name: 'Peacock', price: 100 },
      { id: 'in_heritage', country: 'IN', name: 'Indian Heritage', price: 100 },
      { id: 'jp', country: 'JP', name: 'Japan', price: 100 },
      { id: 'us', country: 'US', name: 'United States', price: 100 },
      { id: 'gb', country: 'GB', name: 'United Kingdom', price: 100 },
      { id: 'fr', country: 'FR', name: 'France', price: 100 },
      { id: 'it', country: 'IT', name: 'Italy', price: 100 },
      { id: 'de', country: 'DE', name: 'Germany', price: 100 },
      { id: 'ch', country: 'CH', name: 'Switzerland', price: 100 },
      { id: 'au', country: 'AU', name: 'Australia', price: 100 },
      { id: 'ca', country: 'CA', name: 'Canada', price: 100 },
      { id: 'cn', country: 'CN', name: 'China', price: 100 },
      { id: 'kr', country: 'KR', name: 'South Korea', price: 100 },
      { id: 'eg', country: 'EG', name: 'Egypt', price: 100 },
      { id: 'gr', country: 'GR', name: 'Greece', price: 100 },
      { id: 'br', country: 'BR', name: 'Brazil', price: 100 },
      { id: 'th', country: 'TH', name: 'Thailand', price: 100 },
      { id: 'sg', country: 'SG', name: 'Singapore', price: 100 },
      { id: 'tr', country: 'TR', name: 'Turkey', price: 100 },
      { id: 'es', country: 'ES', name: 'Spain', price: 100 },
      { id: 'no', country: 'NO', name: 'Norway', price: 100 },
      { id: 'nz', country: 'NZ', name: 'New Zealand', price: 100 }
    ],
    unlocked_themes: {},
    active_themes: {},
    game_categories: [
      { id: 'math_puzzle', name: 'Math Puzzle', maxLevels: 3000000, timerSec: 360 },
      { id: 'number_match', name: 'Number Match', maxLevels: 3000000, timerSec: 150 },
      { id: 'word_search', name: 'Word Search', maxLevels: 3000000, timerSec: 150 },
      { id: 'word_making', name: 'Word Making', maxLevels: 3000000, timerSec: 150 },
      { id: 'paheli', name: 'Paheli', maxLevels: 3000000, timerSec: 12 },
    ],
    level_progress: {},
    coin_wallet: {},
    coin_transactions: [],
    idempotency_keys: {},
    daily_rewards: {},
    spin_tokens: {},
    spin_history: [],
    lifelines: {},
    referral_codes: {},
    referral_transactions: [],
    events: [
      { id: 'evt_india_festival', title: 'India Brain Championship', type: 'country', startIso: '2026-12-01T00:00:00+05:30', endIso: '2026-12-31T23:59:59+05:30', targetLevels: 10, rewardCoins: 250 },
      { id: 'evt_weekly_sprint', title: 'Weekly IQ Sprint', type: 'weekly', startIso: '2026-12-14T00:00:00+05:30', endIso: '2026-12-23T23:59:59+05:30', targetLevels: 5, rewardCoins: 150 }
    ],
    session_history: [],
    previous_ranks: {},
    save_checkpoints: {},
    matchmaking_queue: {}, // gameId -> [{ playerId, queuedAtMs }]
    active_matches: {},    // matchId -> { matchId, gameId, level, p1, p2, scores, status, createdAtMs }
    questions: {}
  };
}

let db = createInitialDB();
if (fs.existsSync(DB_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch {}
}

function saveDB() {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

// ─── Security Helpers ─────────────────────────────────────────────────────────
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(String(password), salt, 64).toString('hex')}`;
}
function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), crypto.scryptSync(String(password), salt, 64));
}
function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}
function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try { return JSON.parse(Buffer.from(data, 'base64url').toString('utf8')); } catch { return null; }
}

const rateBuckets = new Map();
function checkRateLimit(ip) {
  const now = Date.now();
  const b = rateBuckets.get(ip) || { count: 0, resetAt: now + 60000 };
  if (now > b.resetAt) { b.count = 0; b.resetAt = now + 60000; }
  b.count += 1;
  rateBuckets.set(ip, b);
  return b.count <= 180;
}

function allocatePlayerId() {
  const seq = db.meta.nextPlayerSeq || 1;
  db.meta.nextPlayerSeq = seq + 1;
  return `BQR${String(seq).padStart(3, '0')}`;
}

function applyCoinTx(playerId, delta, reason, gameId, txKey) {
  if (txKey && db.idempotency_keys[txKey]) {
    return { ok: true, duplicate: true, balance: db.coin_wallet[playerId] || 0 };
  }
  const current = db.coin_wallet[playerId] ?? 0;
  const next = current + delta;
  if (next < 0) return { ok: false, error: 'Insufficient coins', balance: current };
  db.coin_wallet[playerId] = next;
  const t = nowIST();
  const tx = { id: crypto.randomUUID(), playerId, delta, balanceAfter: next, reason, gameId: gameId || 'system', timestampIso: t.iso, istFormatted: t.istFormatted };
  db.coin_transactions.unshift(tx);
  if (txKey) db.idempotency_keys[txKey] = tx.id;
  return { ok: true, duplicate: false, balance: next, tx };
}

function syncSpinTokens(playerId) {
  const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
  let state = db.spin_tokens[playerId];
  const now = Date.now();
  if (!state) {
    state = { tokens: 1, lastAccrualMs: now };
    db.spin_tokens[playerId] = state;
  } else {
    const elapsed = now - state.lastAccrualMs;
    if (elapsed >= THREE_HOURS_MS) {
      const earned = Math.floor(elapsed / THREE_HOURS_MS);
      state.tokens = Math.min(5, state.tokens + earned);
      state.lastAccrualMs += earned * THREE_HOURS_MS;
    }
  }
  return { tokens: state.tokens, nextTokenInMs: Math.max(0, THREE_HOURS_MS - (now - state.lastAccrualMs)) };
}

// ─── Fair Leaderboard Engine (Cached 10s, Server-Validated Only) ───────────────
const lbCache = new Map();
function computeLeaderboard({ scope = 'global', country = 'IN', game = 'overall', period = 'all_time' }) {
  const cacheKey = `${scope}_${country}_${game}_${period}`;
  const cached = lbCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10000) return cached.rows;

  const minEpoch = getPeriodStartMs(period);
  const rows = [];

  for (const playerId of Object.keys(db.players)) {
    const p = db.players[playerId];
    const activeTheme = db.active_themes[playerId] || 'in_traditional';
    const thObj = db.country_themes.find(t => t.id === activeTheme);
    const pCountry = thObj ? thObj.country : (p.country || 'IN');
    if (scope === 'country' && pCountry !== country) continue;

    const sessions = db.session_history.filter(s =>
      s.playerId === playerId &&
      (game === 'overall' || s.gameId === game) &&
      (s.epochMs || 0) >= minEpoch
    );
    const correctAnswers = sessions.reduce((a, s) => a + Math.min(100, Number(s.stats?.correct || 0)), 0);
    const wrongAnswers = sessions.reduce((a, s) => a + Math.min(100, Number(s.stats?.wrong || 0)), 0);
    const completedLevels = sessions.filter(s => s.stats?.won !== false).length;
    const accuracy = (correctAnswers + wrongAnswers) > 0
      ? Math.round((correctAnswers / (correctAnswers + wrongAnswers)) * 100)
      : 0;

    // Transparent, coin-independent fair score formula
    const verifiedScore = (correctAnswers * 25) + (completedLevels * 100) + (completedLevels > 0 ? accuracy * 2 : 0);

    rows.push({
      playerId,
      name: p.name,
      avatar: p.avatar,
      country: pCountry,
      verifiedScore,
      completedLevels,
      correctAnswers,
      accuracy
    });
  }

  rows.sort((a, b) => b.verifiedScore - a.verifiedScore || b.completedLevels - a.completedLevels || a.playerId.localeCompare(b.playerId));
  rows.forEach((r, i) => { r.rank = i + 1; });

  lbCache.set(cacheKey, { at: Date.now(), rows });
  return rows;
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-admin-key'
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 2 * 1024 * 1024) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new Error('Invalid JSON')); }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 204, {});
  const ip = req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) return sendJson(res, 429, { error: 'Rate limit exceeded' });

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { status: 'ok', time: nowIST(), totalPlayers: Object.keys(db.players).length });
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const password = String(body.password || '');
      const email = String(body.email || '').trim().toLowerCase();
      const referralCode = String(body.referralCode || '').trim().toUpperCase();
      const country = String(body.country || 'IN').toUpperCase();
      const language = db.languages.includes(body.language) ? body.language : 'en';

      if (name.length < 2) return sendJson(res, 400, { error: 'Player name must be at least 2 characters' });
      if (password.length < 4) return sendJson(res, 400, { error: 'Password must be at least 4 characters' });

      const playerId = allocatePlayerId();
      const t = nowIST();
      const defaultTheme = country === 'IN' ? 'in_traditional' : (db.country_themes.find(c => c.country === country)?.id || 'in_traditional');
      const refCode = `NX-${playerId}`;

      db.players[playerId] = {
        playerId, name, email: email || null, passwordHash: hashPassword(password),
        avatar: body.avatar || '🧠', language, country, createdAtIso: t.iso, createdAtIST: t.istFormatted,
        referralCode: refCode, referredBy: null
      };
      db.referral_codes[refCode] = playerId;
      db.coin_wallet[playerId] = 0;
      db.lifelines[playerId] = 3;
      db.unlocked_themes[playerId] = [defaultTheme];
      db.active_themes[playerId] = defaultTheme;
      db.level_progress[playerId] = {
        math_puzzle: { unlocked: 1, completed: [] },
        number_match: { unlocked: 1, completed: [] },
        word_search: { unlocked: 1, completed: [] },
        word_making: { unlocked: 1, completed: [] },
        paheli: { unlocked: 1, completed: [] },
      };
      db.daily_rewards[playerId] = { streakDay: 0, lastClaimEpochMs: 0, history: [] };
      syncSpinTokens(playerId);
      applyCoinTx(playerId, 100, 'First app-opening bonus', 'system', `open_bonus_${playerId}`);

      if (referralCode && db.referral_codes[referralCode] && db.referral_codes[referralCode] !== playerId) {
        const inviterId = db.referral_codes[referralCode];
        db.players[playerId].referredBy = inviterId;
        applyCoinTx(inviterId, 100, `Referral reward for inviting ${playerId}`, 'referral', `ref_inviter_${inviterId}_${playerId}`);
        applyCoinTx(playerId, 75, `Referral welcome bonus from ${inviterId}`, 'referral', `ref_new_${playerId}`);
        db.referral_transactions.push({ inviterId, newPlayerId: playerId, code: referralCode, istFormatted: t.istFormatted });
      }
      lbCache.clear();
      saveDB();
      return sendJson(res, 201, { token: signToken({ playerId, iat: Date.now() }), player: sanitizePlayer(playerId) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const playerId = String(body.playerId || '').trim().toUpperCase();
      const password = String(body.password || '');
      const user = db.players[playerId];
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return sendJson(res, 401, { error: 'Invalid Player ID or Password' });
      }
      return sendJson(res, 200, { token: signToken({ playerId, iat: Date.now() }), player: sanitizePlayer(playerId) });
    }

    const authHeader = req.headers.authorization || '';
    const tokenPayload = verifyToken(authHeader.replace(/^Bearer\s+/i, ''));
    if (!tokenPayload || !db.players[tokenPayload.playerId]) {
      return sendJson(res, 401, { error: 'Authentication required' });
    }
    const playerId = tokenPayload.playerId;

    // ─── Free World Rank / Global & Country Leaderboard ───────────────────────
    if (req.method === 'GET' && pathname === '/api/leaderboard') {
      const scope = url.searchParams.get('scope') || 'global';
      const country = (url.searchParams.get('country') || db.players[playerId].country || 'IN').toUpperCase();
      const game = url.searchParams.get('game') || 'overall';
      const period = url.searchParams.get('period') || 'all_time';
      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      const page = Math.max(1, Number(url.searchParams.get('page') || 1));
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 25)));

      const allRows = computeLeaderboard({ scope, country, game, period });
      const filtered = search
        ? allRows.filter(r => r.playerId.toLowerCase().includes(search) || r.name.toLowerCase().includes(search))
        : allRows;

      const globalRows = computeLeaderboard({ scope: 'global', game, period });
      const countryRows = computeLeaderboard({ scope: 'country', country: db.players[playerId].country || 'IN', game, period });
      const myGlobal = globalRows.find(r => r.playerId === playerId) || { rank: null, verifiedScore: 0, completedLevels: 0, correctAnswers: 0, accuracy: 0 };
      const myCountry = countryRows.find(r => r.playerId === playerId) || { rank: null };
      const prevRank = db.previous_ranks[playerId] || myGlobal.rank;

      return sendJson(res, 200, {
        scope, country, game, period,
        istTime: nowIST().istFormatted,
        totalPlayers: filtered.length,
        page,
        top100: filtered.slice((page - 1) * limit, page * limit),
        myRankProfile: {
          ...myGlobal,
          globalRank: myGlobal.rank,
          countryRank: myCountry.rank,
          previousRank: prevRank,
          rankDelta: (prevRank && myGlobal.rank) ? (prevRank - myGlobal.rank) : 0
        }
      });
    }

    // ─── Live 1v1 Matchmaking Queue ──────────────────────────────────────────
    if (req.method === 'POST' && pathname === '/api/matchmaking/join') {
      const body = await readBody(req);
      const gameId = String(body.gameId || 'word_making');
      if (!db.matchmaking_queue[gameId]) db.matchmaking_queue[gameId] = [];
      // Remove stale (> 60s) or self
      const now = Date.now();
      db.matchmaking_queue[gameId] = db.matchmaking_queue[gameId].filter(q => now - q.queuedAtMs < 60000 && q.playerId !== playerId);

      if (db.matchmaking_queue[gameId].length > 0) {
        const opp = db.matchmaking_queue[gameId].shift();
        const matchId = `m_${Date.now()}_${crypto.randomInt(100, 999)}`;
        const level = crypto.randomInt(1, 5000);
        const match = {
          matchId, gameId, level,
          p1: { playerId: opp.playerId, name: db.players[opp.playerId].name, avatar: db.players[opp.playerId].avatar },
          p2: { playerId, name: db.players[playerId].name, avatar: db.players[playerId].avatar },
          scores: { [opp.playerId]: 0, [playerId]: 0 },
          status: 'active',
          createdAtMs: now
        };
        db.active_matches[matchId] = match;
        saveDB();
        return sendJson(res, 200, { matched: true, match });
      }
      db.matchmaking_queue[gameId].push({ playerId, queuedAtMs: now });
      saveDB();
      return sendJson(res, 200, { matched: false, queued: true });
    }

    if (req.method === 'POST' && pathname === '/api/matchmaking/score') {
      const body = await readBody(req);
      const m = db.active_matches[body.matchId];
      if (!m) return sendJson(res, 404, { error: 'Match not found' });
      if (m.p1.playerId !== playerId && m.p2.playerId !== playerId) return sendJson(res, 403, { error: 'Not in match' });
      m.scores[playerId] = Math.max(0, Number(body.score || 0));
      saveDB();
      return sendJson(res, 200, { match: m });
    }

    // ─── Validated Level Completion (Updates Leaderboard & Sequential Unlock) ──
    if (req.method === 'POST' && pathname === '/api/levels/complete') {
      const body = await readBody(req);
      const gameId = String(body.gameId || '');
      const level = Number(body.level);
      const prog = db.level_progress[playerId]?.[gameId];
      if (!prog || level < 1 || level > 3000000) return sendJson(res, 400, { error: 'Invalid game or level' });
      if (level > prog.unlocked) return sendJson(res, 403, { error: 'Level is locked' });

      // Snapshot previous global rank before updating
      const prevRow = computeLeaderboard({ scope: 'global', game: 'overall', period: 'all_time' }).find(r => r.playerId === playerId);
      if (prevRow) db.previous_ranks[playerId] = prevRow.rank;

      const firstTime = !prog.completed.includes(level);
      if (firstTime) {
        prog.completed.push(level);
        if (level === prog.unlocked && prog.unlocked < 3000000) prog.unlocked += 1;
        applyCoinTx(playerId, 20, `Completed ${gameId} Level ${level}`, gameId, `lvl_${playerId}_${gameId}_${level}`);
      }
      const t = nowIST();
      db.session_history.unshift({
        playerId, gameId, level,
        stats: {
          correct: Math.min(100, Math.max(0, Number(body.stats?.correct || 0))),
          wrong: Math.min(100, Math.max(0, Number(body.stats?.wrong || 0))),
          won: body.stats?.won !== false
        },
        epochMs: t.epochMs,
        istFormatted: t.istFormatted,
        istDateKey: t.istDateKey
      });
      lbCache.clear();
      saveDB();
      return sendJson(res, 200, { ok: true, firstTime, balance: db.coin_wallet[playerId], progress: prog });
    }

    // Coin & Reward routes
    if (req.method === 'POST' && pathname === '/api/coins/transact') {
      const body = await readBody(req);
      const result = applyCoinTx(playerId, Number(body.delta), String(body.reason || 'Gameplay'), String(body.gameId || 'system'), body.txKey ? `${playerId}_${body.txKey}` : null);
      if (!result.ok) return sendJson(res, 400, result);
      saveDB();
      return sendJson(res, 200, result);
    }

    return sendJson(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

function sanitizePlayer(playerId) {
  const p = db.players[playerId];
  return {
    playerId: p.playerId, name: p.name, email: p.email, avatar: p.avatar,
    language: p.language, country: p.country, createdAtIST: p.createdAtIST,
    referralCode: p.referralCode, coins: db.coin_wallet[playerId] || 0,
    lifelines: db.lifelines[playerId] || 0,
    unlockedThemes: db.unlocked_themes[playerId] || ['in_traditional'],
    activeTheme: db.active_themes[playerId] || 'in_traditional',
    levelProgress: db.level_progress[playerId],
    dailyRewards: db.daily_rewards[playerId]
  };
}

if (require.main === module) {
  server.listen(PORT, () => console.log(`Nexora Interactive API v2 running on port ${PORT} (${nowIST().istFormatted})`));
}
module.exports = { server, db, computeLeaderboard };
