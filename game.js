// =====================================================================
// GAME — tampilan, input, audio. Logika puzzle ada di logic.js.
// Semua grafis & suara dibuat lewat kode (tanpa aset gambar/audio).
// =====================================================================
(() => {
const T = window.TEKS;
const cv = document.getElementById('c'), g = cv.getContext('2d');
const W = 960, H = 540;
const C = {
  bg:'#14171c', bg2:'#1b1f26', paper:'#efe7d6', paperD:'#e2d8c3', ink:'#1d1f24', mute:'#8d929c',
  water:'#4f86ad', waterL:'#6fa3c7', waterD:'#3d6f93', flood:'#5b93b8',
  exit:'#e0a92a', ash:'#6b6662', ashD:'#55504c', wood:'#8a5a32', woodD:'#6b4424',
  fire1:'#ff6a1f', fire2:'#ffc23b', fire3:'#c22e1a', danger:'#e04b3a',
  grp:{ a:'#2f9c8f', b:'#c4553a', c:'#8a5cc2', d:'#3c74c9' },
};
const ARROW = { up:'↑', down:'↓', left:'←', right:'→' };
const KEYMAP = { ArrowUp:'up', KeyW:'up', ArrowDown:'down', KeyS:'down', ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right' };
const ORDER = ['left','up','down','right'];

// ---------------- AUDIO (prosedural) ----------------
let AC = null, master = null, muted = false, musicOn = true;
function initAudio(){
  if (AC) return;
  AC = new (window.AudioContext||window.webkitAudioContext)();
  master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
  startMusic();
}
function tone(f, d, type='triangle', v=0.12, slide=0, delay=0){
  if (!AC || muted) return;
  const o=AC.createOscillator(), gn=AC.createGain(), t=AC.currentTime+delay;
  o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),t+d);
  gn.gain.setValueAtTime(0.0001,t); gn.gain.linearRampToValueAtTime(v,t+0.01); gn.gain.exponentialRampToValueAtTime(0.0001,t+d);
  o.connect(gn).connect(master); o.start(t); o.stop(t+d+0.02);
}
function noise(d, v=0.2, freq=800, type='lowpass', delay=0){
  if (!AC || muted) return;
  const len=Math.floor(AC.sampleRate*d), buf=AC.createBuffer(1,len,AC.sampleRate), ch=buf.getChannelData(0);
  for(let i=0;i<len;i++) ch[i]=(Math.random()*2-1)*Math.pow(1-i/len,1.5);
  const s=AC.createBufferSource(); s.buffer=buf; const f=AC.createBiquadFilter(); f.type=type; f.frequency.value=freq;
  const gn=AC.createGain(); gn.gain.value=v; s.connect(f).connect(gn).connect(master); s.start(AC.currentTime+delay);
}
const sfx = {
  step(){ tone(240+Math.random()*30,0.05,'square',0.035); },
  move(){ tone(120,0.14,'sawtooth',0.06,0.7); noise(0.08,0.08,600); },
  splash(){ noise(0.25,0.18,1400,'bandpass'); tone(300,0.15,'sine',0.05,0.5); },
  bump(){ tone(90,0.09,'square',0.06); },
  select(){ tone(880,0.06,'sine',0.06); },
  give(){ tone(523,0.1,'triangle',0.1); tone(784,0.12,'triangle',0.1,0,0.08); tone(1046,0.25,'triangle',0.09,0.5,0.16); },
  undo(){ tone(600,0.07,'sine',0.06,0.6); },
  flood(){ noise(1.2,0.35,300); tone(70,0.9,'sine',0.15,0.6); },
  fire(){ noise(0.5,0.22,2500,'highpass'); noise(0.4,0.15,500); },
  douse(){ noise(0.5,0.25,3000,'highpass'); tone(900,0.3,'sine',0.04,0.3); },
  die(){ tone(300,0.6,'sawtooth',0.1,0.3); tone(200,0.8,'square',0.06,0.4,0.1); },
  win(){ [523,659,784,1046,1318].forEach((f,i)=>tone(f,0.3,'square',0.06,0,i*0.09)); },
  wait(){ tone(330,0.08,'sine',0.04); },
};
// musik latar sederhana (arpeggio pentatonik), M = mute
let musicTimer=null, beat=0;
function startMusic(){
  if (musicTimer) return;
  const scale=[220,261.6,293.7,329.6,392,440,523.3];
  const prog=[[0,2,4],[1,3,5],[0,3,5],[2,4,6]];
  musicTimer=setInterval(()=>{
    if(!AC||muted||!musicOn) { beat++; return; }
    const ch=prog[Math.floor(beat/8)%prog.length], n=ch[beat%3];
    tone(scale[n]*(beat%8<4?1:2),0.35,'triangle',0.025);
    if(beat%4===0) tone(scale[ch[0]]/2,0.6,'sine',0.04);
    beat++;
  }, 260);
}

// ---------------- PROGRES ----------------
const SAVE='ttp_progress_v1';
let unlocked = Math.max(1, +(localStorage.getItem(SAVE)||1));
function unlock(n){ if(n>unlocked){ unlocked=Math.min(LEVELS.length,n); localStorage.setItem(SAVE,unlocked); } }

// ---------------- STATE ----------------
let scene='menu', menuIdx=0, selIdx=0, introT=0;
let li=0, L=null, st=null, hist=[], selecting=false;
let vis={}, flying=[], parts=[], shake=0, flash=null, winT=0, deadT=0, time=0, floodAnim=0, lastFlooded=0;

function loadLevel(i, withIntro=true){
  li=i; L=TL.parse(LEVELS[i]); st=TL.initState(L); hist=[]; selecting=false; winT=0; deadT=0;
  parts=[]; flying=[]; lastFlooded=0; floodAnim=0; syncVis(true);
  if (withIntro){ scene='intro'; introT=0; } else scene='play';
}
function syncVis(snap){
  const tgt={p:[st.px,st.py]}; for(const k in L.groups) tgt[k]=st.off[k];
  for(const k in tgt) if(snap||!vis[k]) vis[k]=[...tgt[k]];
  vis._t=tgt;
}
function commit(ns){
  hist.push(st); st=ns; syncVis(false);
  if (st.event==='flood'||st.event==='both'){ sfx.flood(); shake=10; const y=L.H-1-st.flooded; for(let x=0;x<L.W;x++) if(L.terrain[y][x]!=='#') burst(x+0.5,y+0.5,6,C.waterL,1); }
  if (st.event==='fire'||st.event==='both'){ sfx.fire(); shake=Math.max(shake,5); for(const k of st.fire){ const [x,y]=k.split(',').map(Number); burst(x+0.5,y+0.5,5,C.fire2,0.6); } }
  if (st.event==='douse'){ sfx.douse(); }
  if (st.dead){ sfx.die(); shake=12; deadT=0; }
  if (st.won){ sfx.win(); unlock(li+2); for(let i=0;i<40;i++) burst(st.px+0.5,st.py+0.5,1,[C.exit,C.paper,C.grp.a,C.grp.b][i%4],2); }
}
function burst(x,y,n,col,pow=1){ for(let i=0;i<n;i++) parts.push({x,y,vx:(Math.random()-.5)*4*pow,vy:-Math.random()*4*pow-1,life:0.6+Math.random()*0.6,col}); }

// ---------------- INPUT ----------------
addEventListener('keydown', e => {
  initAudio();
  if (KEYMAP[e.code] || e.code==='Space') e.preventDefault();
  if (e.code==='KeyM'){ muted=!muted; return; }
  const d = KEYMAP[e.code];
  if (scene==='menu'){
    if (d==='up') { menuIdx=(menuIdx+2)%3; sfx.select(); }
    if (d==='down'){ menuIdx=(menuIdx+1)%3; sfx.select(); }
    if (e.code==='Enter'||e.code==='Space'){
      sfx.give();
      if (menuIdx===0) loadLevel(Math.min(unlocked,LEVELS.length)-1);
      if (menuIdx===1){ scene='select'; selIdx=Math.min(unlocked,LEVELS.length)-1; }
      if (menuIdx===2) scene='credits';
    }
    return;
  }
  if (scene==='select'){
    const cols=5;
    if (d==='left') selIdx=Math.max(0,selIdx-1);
    if (d==='right') selIdx=Math.min(LEVELS.length-1,selIdx+1);
    if (d==='up') selIdx=Math.max(0,selIdx-cols);
    if (d==='down') selIdx=Math.min(LEVELS.length-1,selIdx+cols);
    if (d) sfx.select();
    if ((e.code==='Enter'||e.code==='Space') && selIdx<unlocked){ sfx.give(); loadLevel(selIdx); }
    if (e.code==='Escape'||e.code==='Backspace') scene='menu';
    return;
  }
  if (scene==='credits'){ if(e.code==='Escape'||e.code==='Enter'||e.code==='Backspace') scene='menu'; return; }
  if (scene==='end'){ if(e.code==='Enter'||e.code==='Escape') scene='menu'; return; }
  if (scene==='intro'){ if(introT>0.25) scene='play'; return; }
  if (scene!=='play') return;

  if (e.code==='Escape'){ if(selecting) selecting=false; else scene='menu'; return; }
  if (st.won){ if(winT>0.5 && (e.code==='Enter'||e.code==='Space')) nextLevel(); return; }
  if (e.code==='KeyR'){ loadLevel(li,false); sfx.undo(); return; }
  if (e.code==='KeyN'){ unlock(li+2); nextLevel(); return; }
  if (e.code==='KeyZ'||e.code==='Backspace'){ if(hist.length){ st=hist.pop(); syncVis(false); selecting=false; sfx.undo(); } return; }
  if (st.dead) return;
  if (e.code==='Space'){
    const sock=TL.socketHere(L,st);
    if (sock && !st.used[sock]){ selecting=!selecting; sfx.select(); return; }
    if (L.flood||L.fireCfg){ const r=TL.wait(L,st); if(r.ok){ commit(r.state); sfx.wait(); } return; }
    shake=3; sfx.bump(); return;
  }
  if (!d) return;
  if (selecting){
    const r=TL.give(L,st,d);
    if (r.ok){ hist.push(st); st=r.state; selecting=false; sfx.give(); flying.push({dir:d,g:r.group,t:0}); flash={g:r.group,t:0}; }
    else { shake=4; sfx.bump(); }
    return;
  }
  const r=TL.press(L,st,d);
  if (r.ok){
    if (r.moved==='player') sfx.step();
    else { sfx.move(); if(L.groups[r.moved].type==='raft') sfx.splash(); }
    commit(r.state);
  } else { shake=4; sfx.bump(); }
});
function nextLevel(){ if (li+1<LEVELS.length) loadLevel(li+1); else scene='end'; }

// ---------------- RENDER HELPERS ----------------
function text(s,x,y,size,col,align='center',weight='bold'){ g.font=`${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`; g.fillStyle=col; g.textAlign=align; g.textBaseline='middle'; g.fillText(s,x,y); g.textAlign='left'; g.textBaseline='alphabetic'; }
function keycap(x,y,s,label,col,crossed){
  g.fillStyle='#0c0e12'; roundRect(x,y+4,s,s,7); g.fill();
  g.fillStyle=col||C.paper; roundRect(x,y,s,s-2,7); g.fill();
  text(label,x+s/2,y+s/2,Math.floor(s*0.55),col&&col!==C.paper&&col!=='#fff6c2'?C.paper:C.ink);
  if (crossed){ g.strokeStyle='rgba(0,0,0,.55)'; g.lineWidth=3; g.beginPath(); g.moveTo(x+7,y+7); g.lineTo(x+s-7,y+s-9); g.stroke(); }
}
function roundRect(x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
function bgPattern(){
  g.fillStyle=C.bg; g.fillRect(0,0,W,H);
  g.fillStyle=C.bg2;
  for(let y=0;y<H;y+=36) for(let x=((y/36)%2)*18;x<W;x+=36) g.fillRect(x,y,2,2);
}
function flame(X,Y,ts,seed,big){
  const f=time*8+seed;
  for(let i=0;i<3;i++){
    const h=ts*(big?0.85:0.65)*(0.75+0.25*Math.sin(f+i*2.1)), w=ts*(0.22+0.06*Math.sin(f*1.3+i));
    const cx=X+ts*(0.3+i*0.2), base=Y+ts*0.92;
    g.fillStyle=[C.fire3,C.fire1,C.fire2][i];
    g.beginPath(); g.moveTo(cx-w,base); g.quadraticCurveTo(cx-w*0.6,base-h*0.6,cx,base-h); g.quadraticCurveTo(cx+w*0.6,base-h*0.6,cx+w,base); g.closePath(); g.fill();
  }
}
function waveIcon(x,y,s,col){ g.strokeStyle=col; g.lineWidth=3; for(let k=0;k<2;k++){ g.beginPath(); const yy=y+k*s*0.4; g.moveTo(x,yy); g.quadraticCurveTo(x+s*0.25,yy-s*0.25,x+s*0.5,yy); g.quadraticCurveTo(x+s*0.75,yy+s*0.25,x+s,yy); g.stroke(); } }

// ---------------- RENDER: LEVEL ----------------
let geo;
function layout(){ const ts=Math.floor(Math.min((W-80)/L.W,(H-170)/L.H,72)); geo={ts,ox:Math.floor((W-ts*L.W)/2),oy:78+Math.floor((H-178-ts*L.H)/2)}; }
const PX=x=>geo.ox+x*geo.ts, PY=y=>geo.oy+y*geo.ts;
function keyOf(gn){ for(const d in st.keys) if(st.keys[d]===gn) return d; return null; }

function drawLevel(dt){
  layout(); const ts=geo.ts;
  for(const k in vis._t){ const v=vis[k], tg=vis._t[k]; v[0]+=(tg[0]-v[0])*Math.min(1,dt*18); v[1]+=(tg[1]-v[1])*Math.min(1,dt*18); }
  if (st.flooded!==lastFlooded){ floodAnim = st.flooded>lastFlooded ? 1 : 0; lastFlooded=st.flooded; }
  floodAnim=Math.max(0,floodAnim-dt*2.5);
  const burned=new Set(st.burned), fireSet=new Set(st.fire);
  // bingkai
  g.fillStyle='#0c0e12'; roundRect(geo.ox-10,geo.oy-10,ts*L.W+20,ts*L.H+20,12); g.fill();
  for(let y=0;y<L.H;y++) for(let x=0;x<L.W;x++){
    const base=L.terrain[y][x], t=TL.terr(L,st,x,y), X=PX(x), Y=PY(y), key=x+','+y;
    if (t==='#'){ g.fillStyle=C.ink; g.fillRect(X,Y,ts,ts); g.fillStyle='#262a31'; g.fillRect(X,Y,ts,3); continue; }
    if (t==='~'){
      const isFlood = base!=='~';
      let rise = isFlood && y===L.H-1-st.flooded ? floodAnim : 0;
      g.fillStyle = isFlood ? C.paperD : C.water; g.fillRect(X,Y,ts,ts);
      g.fillStyle = isFlood ? C.flood : C.water; g.fillRect(X,Y+ts*rise,ts,ts*(1-rise));
      g.strokeStyle = isFlood ? C.waterL : C.waterD; g.lineWidth=2;
      for(let k=0;k<2;k++){ g.beginPath(); const yy=Y+ts*(0.33+k*0.36)+Math.sin(time*2.5+x+k)*2; g.moveTo(X+ts*0.12,yy); g.quadraticCurveTo(X+ts*0.32,yy-4,X+ts*0.5,yy); g.quadraticCurveTo(X+ts*0.68,yy+4,X+ts*0.88,yy); g.stroke(); }
      continue;
    }
    if (t==='F'){ g.fillStyle='#3a2a22'; g.fillRect(X,Y,ts,ts); g.fillStyle='#5a3a2a'; g.fillRect(X+ts*0.15,Y+ts*0.7,ts*0.7,ts*0.2); flame(X,Y,ts,x*3+y,true); continue; }
    const ash = burned.has(key);
    g.fillStyle = ash ? C.ash : C.paper; g.fillRect(X,Y,ts,ts);
    g.strokeStyle = ash ? C.ashD : 'rgba(0,0,0,.06)'; g.strokeRect(X+.5,Y+.5,ts-1,ts-1);
    if (ash){ g.fillStyle=C.ashD; for(let i=0;i<4;i++) g.fillRect(X+((x*37+i*53)%ts),Y+((y*41+i*29)%ts),3,3); }
    if (t==='K'){ g.fillStyle=C.wood; g.fillRect(X+ts*0.1,Y+ts*0.12,ts*0.8,ts*0.18); g.fillRect(X+ts*0.1,Y+ts*0.7,ts*0.8,ts*0.18);
      g.save(); g.translate(X+ts/2,Y+ts/2); g.rotate(0.7); g.fillStyle=C.woodD; g.fillRect(-ts*0.45,-ts*0.09,ts*0.9,ts*0.18); g.rotate(-1.4); g.fillRect(-ts*0.45,-ts*0.09,ts*0.9,ts*0.18); g.restore(); }
    if (t==='E'){ g.fillStyle=C.exit; roundRect(X+ts*0.2,Y+ts*0.1,ts*0.6,ts*0.8,6); g.fill(); g.fillStyle='rgba(255,255,255,.35)'; g.fillRect(X+ts*0.28,Y+ts*0.18,ts*0.1,ts*0.6); g.fillStyle=C.ink; g.beginPath(); g.arc(X+ts*0.66,Y+ts*0.52,ts*0.05,0,7); g.fill(); }
    if (fireSet.has(key)) flame(X,Y,ts,x*7+y*3,false);
  }
  // soket
  for (const gn in L.sockets){ const [x,y]=L.sockets[gn]; if(TL.terr(L,st,x,y)==='~') continue;
    const X=PX(x)+ts/2, Y=PY(y)+ts/2, col=C.grp[gn];
    g.strokeStyle=col; g.lineWidth=4; g.beginPath(); g.arc(X,Y,ts*0.36,0,7); g.stroke();
    if (st.used[gn]){ g.fillStyle=col; g.beginPath(); g.arc(X,Y,ts*0.36,0,7); g.fill(); text(ARROW[keyOf(gn)]||'',X,Y+1,ts*0.42,C.paper); }
    else { g.globalAlpha=0.35+0.25*Math.sin(time*3.5); g.fillStyle=col; g.beginPath(); g.arc(X,Y,ts*0.22,0,7); g.fill(); g.globalAlpha=1; }
  }
  // mesin
  for (const gn in L.groups){ const grp=L.groups[gn], [ox,oy]=vis[gn], col=C.grp[gn], k=keyOf(gn);
    const pulse = flash&&flash.g===gn ? Math.max(0,1-flash.t/0.5) : 0;
    for (const [cx,cy] of grp.cells){ const X=PX(cx+ox), Y=PY(cy+oy);
      if (grp.type==='raft'){ const bob=Math.sin(time*2+cx)*1.5;
        g.fillStyle=C.woodD; g.fillRect(X+ts*0.06,Y+ts*0.12+bob,ts*0.88,ts*0.8);
        g.fillStyle=C.wood; for(let i=0;i<3;i++) g.fillRect(X+ts*0.08,Y+ts*(0.12+i*0.27)+bob,ts*0.84,ts*0.22);
        g.fillStyle=col; g.fillRect(X+ts*0.06,Y+ts*0.44+bob,ts*0.88,ts*0.1); }
      else { g.fillStyle='#3b3f47'; roundRect(X+2,Y+2,ts-4,ts-4,5); g.fill(); g.fillStyle=col; g.fillRect(X+4,Y+4,ts-8,ts*0.16);
        g.strokeStyle=col; g.lineWidth=3; roundRect(X+5,Y+5,ts-10,ts-10,4); g.stroke(); }
      if (pulse){ g.strokeStyle=`rgba(255,255,255,${pulse})`; g.lineWidth=5; g.strokeRect(X-pulse*8,Y-pulse*8,ts+pulse*16,ts+pulse*16); }
      if (k) text(ARROW[k],X+ts/2,Y+ts/2,ts*0.45,C.paper);
    }
  }
  if (flash){ flash.t+=dt; if(flash.t>0.5) flash=null; }
  // pemain
  { const [vx,vy]=vis.p; let X=PX(vx)+ts/2, Y=PY(vy)+ts/2, bob=Math.sin(time*4)*2, alpha=1, col='#f2c14e';
    if (st.dead){ deadT+=dt; if(st.dead==='drown'){ Y+=Math.min(ts*0.3,deadT*ts); alpha=Math.max(0,1-deadT*1.2); } else { col='#2a2522'; } bob=0; }
    g.globalAlpha=alpha;
    g.fillStyle='rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(X,PY(vy)+ts*0.82,ts*0.26,ts*0.07,0,0,7); g.fill();
    g.fillStyle=col; g.beginPath(); g.arc(X,Y+bob,ts*0.3,0,7); g.fill(); g.strokeStyle=C.ink; g.lineWidth=3; g.stroke();
    const look = selecting ? 0 : 1;
    g.fillStyle = st.dead==='burn' ? C.fire2 : C.ink;
    if (st.dead){ g.lineWidth=2; g.strokeStyle=g.fillStyle; for(const s of [-1,1]){ const ex=X+s*ts*0.1, ey=Y-ts*0.03; g.beginPath(); g.moveTo(ex-4,ey-4); g.lineTo(ex+4,ey+4); g.moveTo(ex+4,ey-4); g.lineTo(ex-4,ey+4); g.stroke(); } }
    else { g.fillRect(X-ts*0.12,Y+bob-ts*0.07,ts*0.06,ts*0.1*look+2); g.fillRect(X+ts*0.06,Y+bob-ts*0.07,ts*0.06,ts*0.1*look+2); }
    g.globalAlpha=1;
    if (selecting){ g.strokeStyle='#fff6c2'; g.setLineDash([6,6]); g.lineWidth=3; g.beginPath(); g.arc(X,Y,ts*0.46+Math.sin(time*9)*3,0,7); g.stroke(); g.setLineDash([]); }
  }
  // partikel
  for (const p of parts){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=9*dt; p.life-=dt; g.globalAlpha=Math.max(0,Math.min(1,p.life*2)); g.fillStyle=p.col; g.fillRect(PX(p.x)-3,PY(p.y)-3,6,6); }
  g.globalAlpha=1; parts=parts.filter(p=>p.life>0);
  // bara api melayang
  if (st.fire.length && Math.random()<0.5){ const k=st.fire[Math.floor(Math.random()*st.fire.length)].split(',').map(Number); parts.push({x:k[0]+Math.random(),y:k[1]+0.6,vx:(Math.random()-.5)*0.5,vy:-1.5,life:0.8,col:Math.random()<.5?C.fire2:C.fire1}); }
}

function drawHUD(){
  const ts=geo.ts;
  text(`${T.level} ${LEVELS[li].name}`, 28, 34, 22, C.paper, 'left');
  text(LEVELS[li].judul||'', 28, 60, 15, C.mute, 'left', 'normal');
  // bencana
  const nh=TL.nextHazardIn(L,st); let hx=W-28;
  const badge=(label,n,col,icon)=>{ const w=150; hx-=w; g.fillStyle='#0c0e12'; roundRect(hx,18,w-10,48,10); g.fill();
    icon(hx+14,42); text(`${label}`,hx+48,32,13,col,'left'); text(`${n} ${T.dalamLangkah}`,hx+48,52,15,n<=1?C.danger:C.paper,'left');
    if(n<=1&&Math.floor(time*4)%2){ g.strokeStyle=C.danger; g.lineWidth=2; roundRect(hx,18,w-10,48,10); g.stroke(); } };
  if (nh.fire!=null) badge(T.api,nh.fire,C.fire2,(x,y)=>{ g.save(); flame(x-6,y-18,26,1,false); g.restore(); });
  if (nh.flood!=null) badge(T.banjir,nh.flood,C.waterL,(x,y)=>waveIcon(x-4,y-4,24,C.waterL));
  // tombol milik pemain
  const s=48, gap=14, total=4*s+3*gap, bx=(W-total)/2, by=H-68;
  ORDER.forEach((d,i)=>{ const owner=st.keys[d], x=bx+i*(s+gap); const blink=selecting&&!owner&&Math.floor(time*5)%2;
    keycap(x,by,s,ARROW[d], owner?C.grp[owner]:(blink?'#fff6c2':null), !!owner); });
  if (selecting) text(T.pilihTombol, W/2, by-18, 16, '#fff6c2');
  // petunjuk kontrol kecil
  const hint = (L.flood||L.fireCfg) ? 'SPASI: serahkan / diam    Z undo    R ulang    M suara' : 'SPASI: serahkan    Z undo    R ulang    M suara';
  text(hint, W/2, H-10, 12, C.mute, 'center', 'normal');
  // tombol terbang ke mesin
  for (const f of flying){ f.t+=1/60; const k=Math.min(1,f.t/0.45), i=ORDER.indexOf(f.dir);
    const sx=bx+i*(s+gap)+s/2, sy=by+s/2, cell=L.groups[f.g].cells[0], tx=PX(cell[0]+st.off[f.g][0])+ts/2, ty=PY(cell[1]+st.off[f.g][1])+ts/2;
    const e=1-Math.pow(1-k,3), x=sx+(tx-sx)*e, y=sy+(ty-sy)*e-Math.sin(k*Math.PI)*90;
    keycap(x-18,y-18,36,ARROW[f.dir],C.grp[f.g]); }
  flying=flying.filter(f=>f.t<0.45);
}

function overlay(alpha){ g.fillStyle=`rgba(12,14,18,${alpha})`; g.fillRect(0,0,W,H); }

// ---------------- SCENES ----------------
function drawMenu(){
  bgPattern();
  // kunci-kunci melayang
  ORDER.forEach((d,i)=>{ const x=W/2-150+i*80, y=150+Math.sin(time*1.6+i)*8; keycap(x,y,60,ARROW[d], i===3?C.grp.a:(i===1?C.grp.b:null), i===3||i===1); });
  text(T.judulGame, W/2, 270, 50, C.paper);
  text(T.subjudul, W/2, 310, 17, C.mute, 'center', 'normal');
  const items=[T.menuMulai,T.menuLevel,T.menuKredit];
  items.forEach((s,i)=>{ const y=365+i*40, on=i===menuIdx;
    if(on){ g.fillStyle=C.grp.a; roundRect(W/2-130,y-17,260,34,8); g.fill(); }
    text(s,W/2,y,20,on?C.paper:C.mute); });
  text('↑ ↓   ENTER        M = suara', W/2, H-22, 12, C.mute,'center','normal');
}
function drawSelect(){
  bgPattern(); text(T.menuLevel, W/2, 70, 30, C.paper);
  const cols=5, s=110, gap=22, rows=Math.ceil(LEVELS.length/cols), ox=(W-(cols*s+(cols-1)*gap))/2, oy=120;
  LEVELS.forEach((lv,i)=>{ const x=ox+(i%cols)*(s+gap), y=oy+Math.floor(i/cols)*(s+gap), lock=i>=unlocked, on=i===selIdx;
    g.fillStyle=lock?'#22262d':(on?C.grp.a:C.paper); roundRect(x,y,s,s-20,12); g.fill();
    if(on){ g.strokeStyle='#fff6c2'; g.lineWidth=3; roundRect(x-4,y-4,s+8,s-12,14); g.stroke(); }
    text(lock?'🔒':lv.name, x+s/2, y+(s-20)/2, lock?28:40, lock?C.mute:(on?C.paper:C.ink));
    const tag=(lv.flood?'≈':'')+(lv.fire?'▲':''); if(tag&&!lock) text(tag,x+s-16,y+16,16,on?C.paper:C.danger);
  });
  text('ESC = kembali', W/2, H-24, 13, C.mute,'center','normal');
}
function drawCredits(){ bgPattern(); text(T.menuKredit, W/2, 80, 30, C.paper); T.kredit.forEach((s,i)=>text(s,W/2,150+i*32,18,i===0?C.exit:C.paper,'center',i===0?'bold':'normal')); text('ESC', W/2, H-30, 13, C.mute,'center','normal'); }
function drawIntro(dt){
  introT+=dt; bgPattern(); const k=Math.min(1,introT/0.35);
  g.save(); g.translate(W/2,H/2); g.scale(0.8+0.2*k,0.8+0.2*k); g.globalAlpha=k;
  text(`${T.level} ${LEVELS[li].name}`,0,-30,46,C.paper); text(LEVELS[li].judul||'',0,22,20,C.mute,'center','normal');
  const tags=[]; if(LEVELS[li].flood) tags.push(T.banjir); if(LEVELS[li].fire) tags.push(T.api);
  if(tags.length) text(tags.join('  +  '),0,62,18,C.danger);
  g.restore();
  if (introT>1.6) scene='play';
}
function drawEnd(){ bgPattern();
  text(T.tamatJudul, W/2, 220, 44, C.exit); text(T.tamatIsi, W/2, 280, 18, C.paper,'center','normal');
  ORDER.forEach((d,i)=>keycap(W/2-140+i*76,330,56,ARROW[d],[C.grp.a,C.grp.b,C.grp.c,C.grp.d][i],true));
  text('ENTER', W/2, H-30, 13, C.mute,'center','normal'); }

// ---------------- LOOP ----------------
let last=performance.now();
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now; time+=dt;
  g.save();
  if (shake>0.3){ g.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake); shake*=Math.pow(0.0015,dt); }
  if (scene==='menu') drawMenu();
  else if (scene==='select') drawSelect();
  else if (scene==='credits') drawCredits();
  else if (scene==='intro') drawIntro(dt);
  else if (scene==='end') drawEnd();
  else if (scene==='play'){
    bgPattern(); drawLevel(dt); drawHUD();
    if (st.dead){ overlay(Math.min(0.6,deadT)); text(st.dead==='drown'?T.tenggelam:T.terbakar, W/2, H/2-20, 44, st.dead==='drown'?C.waterL:C.fire1); text(T.ulangiAtauUndo, W/2, H/2+30, 18, C.paper); }
    if (st.won){ winT+=dt; overlay(Math.min(0.6,winT)); text(T.menang, W/2, H/2-20, 44, C.exit); if(winT>0.5) text(T.lanjut, W/2, H/2+30, 18, C.paper); }
  }
  g.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
cv.focus();
// untuk pengujian otomatis
window.__game = { get st(){return st;}, get scene(){return scene;}, get li(){return li;}, loadLevel };
})();
