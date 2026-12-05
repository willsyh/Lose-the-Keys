// =====================================================================
// LEVEL — dirancang manual. Simbol dijelaskan di logic.js.
// Setiap perubahan: jalankan  node tools/solve.js  untuk memastikan level bisa diselesaikan.
// `judul` = PLACEHOLDER — nama level ditulis tim (aturan: teks tidak boleh dari AI).
// =====================================================================
(function (root) {
  const LEVELS = [
    { name: '1', judul: '[NAMA LEVEL 1]', types: { a: 'raft' }, map: [
      '##########',
      '#P..A#E..#',
      '#...w~~..#',
      '#...~~~..#',
      '##########',
    ]},
    { name: '2', judul: '[NAMA LEVEL 2]', types: { b: 'wall' }, map: [
      '##########',
      '#####.####',
      '#P.B.b...#',
      '#....#..##',
      '#######E##',
    ]},
    { name: '3', judul: '[NAMA LEVEL 3]', types: { a: 'raft', b: 'wall' }, map: [
      '###########',
      '#PBA#######',
      '#..w~~~~~##',
      '#####.##.##',
      '#E...b...##',
      '###########',
    ]},
    { name: '4', judul: '[NAMA LEVEL 4]', types: { a: 'raft', b: 'wall', c: 'raft' }, map: [
      '############',
      '#PBA########',
      '#..w~~~~~###',
      '#######yC###',
      '#####.#~####',
      '#E...b.~####',
      '############',
    ]},
    // ---- BANJIR: tiap N langkah satu baris dari bawah tenggelam ----
    { name: '5', judul: '[NAMA LEVEL 5]', types: { a: 'raft' }, flood: { every: 3 }, map: [
      '##########',
      '#P..A#####',
      '#....#####',
      '#....###E#',
      '#...w....#',
      '#........#',
      '##########',
    ]},
    { name: '6', judul: '[NAMA LEVEL 6]', types: { a: 'raft', b: 'wall' }, flood: { every: 3 }, map: [
      '##########',
      '#P.BA#####',
      '#....#####',
      '#....#.###',
      '#...w.b..#',
      '#.......E#',
      '##########',
    ]},
    { name: '7', judul: '[NAMA LEVEL 7]', types: { a: 'raft' }, flood: { every: 3 }, map: [
      '#######',
      '####~E#',
      '####~##',
      '#AP..##',
      '####.##',
      '####.##',
      '####w##',
      '#######',
    ]},
    // ---- API: menjalar tiap N langkah, membakar kayu (K) jadi abu ----
    { name: '8', judul: '[NAMA LEVEL 8]', types: { b: 'wall' }, fire: { every: 2 }, map: [
      '###########',
      '####P######',
      '####B######',
      '###..b#####',
      '#F......KE#',
      '###########',
    ]},
    { name: '9', judul: '[NAMA LEVEL 9]', types: { a: 'raft', b: 'wall' }, fire: { every: 1 }, map: [
      '############',
      '##Fb...P.KE#',
      '###.B.w#####',
      '############',
    ]},
    // ---- FINAL: api + banjir + tiga mesin ----
    { name: '10', judul: '[NAMA LEVEL 10]', types: { a: 'raft', b: 'wall', c: 'raft' }, flood: { every: 7 }, fire: { every: 1 }, map: [
      '################',
      '###.############',
      '##Fb.....P.#####',
      '####B.w....K.Cy#',
      '##############~#',
      '##############E#',
      '################',
    ]},
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS; else root.LEVELS = LEVELS;
})(this);
