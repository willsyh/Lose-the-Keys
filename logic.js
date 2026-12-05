// =====================================================================
// LOGIKA MURNI — dipakai game (browser) dan solver (node: tools/solve.js).
//
// Inti: tombol arah yang diserahkan di SOKET pindah mengendalikan MESIN.
// Bencana (deterministik, supaya tetap puzzle):
//   BANJIR — tiap `every` langkah, satu baris dari bawah berubah jadi air.
//   API    — tiap `every` langkah, api menjalar ke lantai/kayu di sebelahnya,
//            lalu petak yang terbakar jadi abu (bisa diinjak, tidak bisa terbakar lagi).
//            Penghalang kayu 'K' ikut terbakar jadi abu — jalan baru terbuka.
// Aturan mesin: RAKIT hanya bisa bergerak di AIR. TEMBOK hanya di lantai.
// Satu "langkah" = satu tombol arah yang berhasil (dirimu atau mesin bergerak).
// Menyerahkan tombol tidak memakan langkah.
// =====================================================================
(function (root) {
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const DIR_LIST = ['up', 'down', 'left', 'right'];

  // Simbol peta:
  //  '#' dinding   '.' lantai   '~' air   'E' pintu keluar   'P' start
  //  'F' sumber api permanen (tidak bisa dilewati)   'K' penghalang kayu (bisa terbakar)
  //  'A'-'D' soket mesin a-d      'a'-'d' blok mesin (di atas lantai)
  //  'w','x','y','z' blok mesin a,b,c,d yang mulai DI ATAS AIR
  function parse(level) {
    const H = level.map.length, W = Math.max(...level.map.map(r => r.length));
    const terrain = [], groups = {}, sockets = {}, fire = [];
    let start = null;
    const waterBlock = { w: 'a', x: 'b', y: 'c', z: 'd' };
    for (let y = 0; y < H; y++) {
      terrain.push([]);
      for (let x = 0; x < W; x++) {
        const ch = level.map[y][x] || '#';
        let t = ch;
        if (ch === 'P') { start = [x, y]; t = '.'; }
        else if (ch === 'F') { fire.push(x + ',' + y); t = 'F'; }
        else if (ch >= 'A' && ch <= 'D') { sockets[ch.toLowerCase()] = [x, y]; t = 'S'; }
        else if (ch >= 'a' && ch <= 'd') { (groups[ch] ||= { type: level.types[ch], cells: [] }).cells.push([x, y]); t = '.'; }
        else if (waterBlock[ch]) { const gname = waterBlock[ch]; (groups[gname] ||= { type: level.types[gname], cells: [] }).cells.push([x, y]); t = '~'; }
        terrain[y].push(t);
      }
    }
    return { W, H, terrain, groups, sockets, start, fire0: fire, flood: level.flood || null, fireCfg: level.fire || null, name: level.name };
  }

  function initState(L) {
    const off = {}; for (const g in L.groups) off[g] = [0, 0];
    const used = {}; for (const g in L.sockets) used[g] = false;
    return { px: L.start[0], py: L.start[1], off, keys: { up: null, down: null, left: null, right: null }, used,
      won: false, dead: null, turn: 0, flooded: 0, fire: [], burned: [] };
  }
  const clone = s => JSON.parse(JSON.stringify(s));

  function cellsOf(L, s, g) { const [dx, dy] = s.off[g]; return L.groups[g].cells.map(([x, y]) => [x + dx, y + dy]); }
  function blockAt(L, s, x, y, except) {
    for (const g in L.groups) { if (g === except) continue; for (const [cx, cy] of cellsOf(L, s, g)) if (cx === x && cy === y) return g; }
    return null;
  }
  // Baris yang sudah banjir: baris H-2, H-3, ... (baris paling bawah = dinding tepi)
  function isFloodedRow(L, s, y) { return s.flooded > 0 && y >= L.H - 1 - s.flooded; }
  // Medan efektif (sudah memperhitungkan banjir)
  function terr(L, s, x, y) {
    if (x < 0 || y < 0 || x >= L.W || y >= L.H) return '#';
    let t = L.terrain[y][x];
    if (t === '#' || t === 'E') return t;
    if (s && isFloodedRow(L, s, y)) return '~';
    if (t === 'F') return 'F';
    if (t === 'K' && s && s.burned.includes(x + ',' + y)) t = '.';
    return t;
  }
  const hasFire = (s, x, y) => s.fire.includes(x + ',' + y);

  function walkable(L, s, x, y) {
    const t = terr(L, s, x, y); if (t === '#' || t === 'K' || t === 'F') return false;
    const b = blockAt(L, s, x, y);
    if (b) return L.groups[b].type === 'raft';
    if (hasFire(s, x, y)) return false;
    return t !== '~';
  }

  // Bencana berjalan setelah setiap langkah
  function hazards(L, s) {
    s.turn++;
    if (L.flood && s.turn % L.flood.every === 0 && s.flooded < L.H - 2) {
      s.flooded++;
      s.fire = s.fire.filter(k => { const y = +k.split(',')[1]; return !isFloodedRow(L, s, y); });
      s.event = 'flood';
    }
    const sources = L.fire0.filter(k => terr(L, s, ...k.split(',').map(Number)) === 'F');
    if (L.fireCfg && s.turn % L.fireCfg.every === 0 && (s.fire.length || sources.length)) {
      const burned = new Set(s.burned), front = new Set();
      for (const k of s.fire) burned.add(k);           // yang sedang terbakar jadi abu
      for (const k of [...s.fire, ...sources]) {
        const [x, y] = k.split(',').map(Number);
        for (const [dx, dy] of Object.values(DIRS)) {
          const nx = x + dx, ny = y + dy, key = nx + ',' + ny, t = terr(L, s, nx, ny);
          if ((t === '.' || t === 'S' || t === 'K') && !burned.has(key) && !blockAt(L, s, nx, ny)) front.add(key);
        }
      }
      s.burned = [...burned].sort(); s.fire = [...front].sort();
      if (front.size) s.event = s.event ? 'both' : 'fire';
    }
    // Cek nasib pemain
    const onBlock = blockAt(L, s, s.px, s.py);
    const onRaft = onBlock && L.groups[onBlock].type === 'raft';
    if (!onRaft && terr(L, s, s.px, s.py) === '~') s.dead = 'drown';
    else if (!onRaft && hasFire(s, s.px, s.py)) s.dead = 'burn';
  }

  // Menekan arah. Mengembalikan {state, ok, moved:'player'|nama mesin|null}
  function press(L, s0, dir) {
    if (s0.won || s0.dead) return { state: s0, ok: false, moved: null };
    const s = clone(s0); delete s.event;
    const [dx, dy] = DIRS[dir], g = s.keys[dir];
    let moved;
    if (!g) {
      const nx = s.px + dx, ny = s.py + dy;
      if (!walkable(L, s, nx, ny)) return { state: s0, ok: false, moved: null };
      s.px = nx; s.py = ny; moved = 'player';
    } else {
      const grp = L.groups[g], cur = cellsOf(L, s, g);
      const riding = grp.type === 'raft' && cur.some(([x, y]) => x === s.px && y === s.py);
      for (const [x, y] of cur) {
        const nx = x + dx, ny = y + dy, t = terr(L, s, nx, ny);
        if (grp.type === 'raft' && t !== '~' && t !== 'E') return { state: s0, ok: false, moved: null };
        if (grp.type === 'wall' && t !== '.') return { state: s0, ok: false, moved: null };
        if (blockAt(L, s, nx, ny, g)) return { state: s0, ok: false, moved: null };
        if (!riding && nx === s.px && ny === s.py) return { state: s0, ok: false, moved: null };
      }
      s.off[g] = [s.off[g][0] + dx, s.off[g][1] + dy];
      // mesin yang menimpa api memadamkannya
      const now = cellsOf(L, s, g).map(([x, y]) => x + ',' + y);
      const before = s.fire.length, doused = s.fire.filter(k => now.includes(k));
      s.fire = s.fire.filter(k => !now.includes(k));
      if (doused.length) { s.burned = [...new Set([...s.burned, ...doused])].sort(); s.event = 'douse'; }
      if (riding) { s.px += dx; s.py += dy; }
      moved = g;
    }
    if (terr(L, s, s.px, s.py) === 'E') { s.won = true; s.turn++; return { state: s, ok: true, moved }; }
    hazards(L, s);
    return { state: s, ok: true, moved };
  }

  function socketHere(L, s) { for (const g in L.sockets) { const [x, y] = L.sockets[g]; if (x === s.px && y === s.py) return g; } return null; }

  function give(L, s0, dir) {
    if (s0.won || s0.dead) return { state: s0, ok: false };
    const g = socketHere(L, s0);
    if (!g || s0.used[g] || s0.keys[dir]) return { state: s0, ok: false };
    const s = clone(s0); delete s.event; s.keys[dir] = g; s.used[g] = true;
    return { state: s, ok: true, group: g };
  }

  // Diam satu langkah (SPASI saat tidak di soket) — bencana tetap berjalan.
  function wait(L, s0) {
    if (s0.won || s0.dead) return { state: s0, ok: false };
    const s = clone(s0); delete s.event; hazards(L, s);
    return { state: s, ok: true };
  }

  // Berapa langkah lagi sampai bencana berikutnya
  function nextHazardIn(L, s) {
    const out = {};
    if (L.flood && s.flooded < L.H - 2) out.flood = L.flood.every - (s.turn % L.flood.every);
    if (L.fireCfg && (s.fire.length || L.fire0.some(k => terr(L, s, ...k.split(',').map(Number)) === 'F'))) out.fire = L.fireCfg.every - (s.turn % L.fireCfg.every);
    return out;
  }

  // ---------- SOLVER (BFS) ----------
  function stateKey(L, s) {
    let m = 1; if (L.flood) m = L.flood.every; if (L.fireCfg) m = m * L.fireCfg.every;
    return JSON.stringify([s.px, s.py, s.off, s.keys, s.flooded, s.fire, s.burned, (L.flood || L.fireCfg) ? s.turn % m : 0]);
  }
  function solveFrom(L, s0, maxStates = 600000) {
    const seen = new Set([stateKey(L, s0)]), q = [[s0, null]]; let head = 0;
    const parent = [];
    while (head < q.length && seen.size < maxStates) {
      const idx = head, [s] = q[head++];
      if (s.won) { const path = []; let i = idx; while (q[i][1]) { path.unshift(q[i][1].a); i = q[i][1].p; } return { solvable: true, path, explored: seen.size }; }
      const tries = [];
      for (const d of DIR_LIST) tries.push([press(L, s, d), d]);
      for (const d of DIR_LIST) tries.push([give(L, s, d), 'give:' + d]);
      if (L.flood || L.fireCfg) tries.push([wait(L, s), 'wait']);
      for (const [r, a] of tries) {
        if (!r.ok || r.state.dead) continue;
        const k = stateKey(L, r.state);
        if (!seen.has(k)) { seen.add(k); q.push([r.state, { p: idx, a }]); }
      }
    }
    return { solvable: false, explored: seen.size, capped: seen.size >= maxStates };
  }
  function solve(level, maxStates) { const L = parse(level); return solveFrom(L, initState(L), maxStates); }

  const api = { DIRS, DIR_LIST, parse, initState, press, give, wait, socketHere, cellsOf, terr, hasFire, nextHazardIn, solve, solveFrom, isFloodedRow };
  if (typeof module !== 'undefined') module.exports = api; else root.TL = api;
})(this);
