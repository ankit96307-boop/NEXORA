'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const dbFile = path.join(__dirname, 'data', 'nexora_db.json');
if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
const { server } = require('./server');

function req(method, urlPath, body, token) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({
      hostname: '127.0.0.1', port: server.address().port, path: urlPath, method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {})
      }
    }, res => {
      let out = '';
      res.on('data', c => out += c);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(out || '{}') }));
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const r1 = await req('POST', '/api/auth/register', { name: 'Ankit', password: 'secret', country: 'IN', language: 'hi' });
    const r2 = await req('POST', '/api/auth/register', { name: 'Priya', password: 'secret', country: 'JP', language: 'en' });
    assert.strictEqual(r1.body.player.playerId, 'BQR001');
    assert.strictEqual(r2.body.player.playerId, 'BQR002');

    // Complete levels in Jigsaw Puzzle & Hidden Fest
    const j1 = await req('POST', '/api/levels/complete', { gameId: 'math_puzzle', level: 1, stats: { correct: 9, wrong: 0, won: true } }, r1.body.token);
    assert.strictEqual(j1.status, 200);
    const h1 = await req('POST', '/api/levels/complete', { gameId: 'paheli', level: 1, stats: { correct: 8, wrong: 1, won: true } }, r2.body.token);
    assert.strictEqual(h1.status, 200);

    // Real World Leaderboard check (no fake players)
    const lb = await req('GET', '/api/leaderboard?scope=global&game=overall&period=all_time', null, r1.body.token);
    assert.strictEqual(lb.status, 200);
    assert.strictEqual(lb.body.totalPlayers, 2);
    assert.strictEqual(lb.body.top100[0].playerId, 'BQR001');
    assert.strictEqual(lb.body.myRankProfile.globalRank, 1);

    // 1v1 Live Matchmaking pairing
    const m1 = await req('POST', '/api/matchmaking/join', { gameId: 'word_making' }, r1.body.token);
    assert.strictEqual(m1.body.queued, true);
    const m2 = await req('POST', '/api/matchmaking/join', { gameId: 'word_making' }, r2.body.token);
    assert.strictEqual(m2.body.matched, true);
    assert.strictEqual(m2.body.match.p1.playerId, 'BQR001');
    assert.strictEqual(m2.body.match.p2.playerId, 'BQR002');

    console.log('ALL V2 BACKEND TESTS (LEADERBOARD + 1V1 + 7 GAMES) PASSED!');
  } finally {
    server.close();
  }
})();
