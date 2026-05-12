// src/main.js

import { MAP_DATA, LINE_COLORS, FINAL_TARGET } from './data.js';
import { getDistance, updateCamera } from './engine.js';
import { drawFrame } from './renderer.js';
import { setupTransitPopups, updateTransitPopups, clearTransitPopups } from './popups.js';

// ── 화면 전환 ────────────────────────────────────────────────
const SCREENS = ['s-open','s-sync','s-story','s-zoom','s-game','s-result','s-diary','s-print'];
function show(id) {
  SCREENS.forEach(s => {
    const el = document.getElementById(s);
    if (el) el.classList.toggle('on', s === id);
  });
}

// ── 에피소드 모달 ─────────────────────────────────────────────
const epOverlay = document.getElementById('ep-overlay');
function showEpisode(node, onClose) {
  document.getElementById('ep-stn').innerText     = node.label;
  document.getElementById('ep-content').innerText = node.episode;
  document.getElementById('ep-comment').innerText = node.comment;
  epOverlay.classList.add('on');

  let secs = 6;
  const timerEl = document.getElementById('ep-timer');
  timerEl.innerText = `${secs}초 후 자동 닫힘`;
  const iv = setInterval(() => {
    secs--;
    timerEl.innerText = secs > 0 ? `${secs}초 후 자동 닫힘` : '';
    if (secs <= 0) { clearInterval(iv); closeEp(); }
  }, 1000);

  function closeEp() {
    epOverlay.classList.remove('on');
    onClose && onClose();
  }
  // 오버레이 클릭으로도 닫기
  epOverlay.onclick = (e) => {
    if (e.target === epOverlay) { clearInterval(iv); closeEp(); }
  };
}

// ── 게임 상태 ────────────────────────────────────────────────
let currentId   = 'hongdae';
let targetId    = 'hongdae';
let currentLine = 'L2';
let isMoving    = false;
let progress    = 0;
let pathHistory = [{ id:'hongdae', line:'L2' }];
let episodes    = [];
let isMapView   = false;
let loopStarted = false;
let lastDist    = 0;
let gameStartTime = null;

// ── 캔버스 ─────────────────────────────────────────────────
const canvas = document.getElementById('game-canvas');
const ctx    = canvas.getContext('2d');
const cam    = { x:-4500, y:-500, rotation:0, targetRotation:0, zoom:3.8, targetZoom:3.8 };

function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ── 시계 ─────────────────────────────────────────────────────
setInterval(() => {
  const el = document.getElementById('hud-clock');
  if (el && gameStartTime) {
    const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
    const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const ss = String(elapsed % 60).padStart(2, '0');
    el.innerText = `ELAPSED: ${mm}:${ss}`;
  }
}, 1000);

// ── 맵 토글 ──────────────────────────────────────────────────
document.getElementById('map-btn').addEventListener('click', () => {
  isMapView = !isMapView;
  const btn = document.getElementById('map-btn');
  btn.innerText = isMapView ? 'Focus View' : 'Map View';
  btn.classList.toggle('on', isMapView);
});

// ══════════════════════════════════════════════════════════════
// #1 오프닝
// ══════════════════════════════════════════════════════════════
document.getElementById('btn-open').onclick = () => { show('s-sync'); runSync(); };

// ══════════════════════════════════════════════════════════════
// #2 동기화
// ══════════════════════════════════════════════════════════════
function runSync() {
  const fill  = document.getElementById('sync-fill');
  const msg   = document.getElementById('sync-msg');
  const sub   = document.getElementById('sync-sub');
  const MSGS  = [
    ['헤드폰을 쓰는 중...','아바타 연결 대기 중'],
    ['신호 감지됨','주파수 맞추는 중'],
    ['아바타와 동기화되었습니다','1인칭 시점으로 전환'],
  ];
  let pct = 0;
  const iv = setInterval(() => {
    pct = Math.min(pct + 1.5, 100);
    fill.style.width = pct + '%';
    const step = pct < 35 ? 0 : pct < 75 ? 1 : 2;
    msg.innerText = MSGS[step][0];
    sub.innerText = MSGS[step][1];
    if (pct >= 100) { clearInterval(iv); setTimeout(() => { show('s-story'); runStory(); }, 700); }
  }, 40);
}

// ══════════════════════════════════════════════════════════════
// #3 스토리
// ══════════════════════════════════════════════════════════════
const STORY = [
  { text: '오늘 내 생일인데... 꼭 학원을 가야 하나?' },
  { text: '하루쯤은 나도 땡땡이 칠 수 있는 거 아니야?',
    choices: ['당연하지!', '그래, 한번쯤은!'] },
];
let sIdx = 0;
function runStory() { sIdx = 0; showStoryLine(); }
function showStoryLine() {
  const line = STORY[sIdx];
  document.getElementById('story-txt').innerText = line.text;
  const cr = document.getElementById('story-choices');
  cr.innerHTML = '';
  if (line.choices) {
    line.choices.forEach(label => {
      const b = document.createElement('button');
      b.className = 'btn btn-fill';
      b.innerText = label;
      b.onclick   = () => { show('s-zoom'); runZoom(); };
      cr.appendChild(b);
    });
  } else {
    setTimeout(() => { sIdx++; showStoryLine(); }, 2200);
  }
}

// ══════════════════════════════════════════════════════════════
// #4 줌아웃
// ══════════════════════════════════════════════════════════════
const ZOOM_LINES = [
  '흠 근데 어디 가서 뭘 해야 할지도 모르겠는데…',
  '…',
  '몰라, 그래도 가보자.',
];
function runZoom() {
  let i = 0;
  const el = document.getElementById('zoom-txt');
  function next() {
    if (i >= ZOOM_LINES.length) { setTimeout(() => { show('s-game'); startGame(); }, 500); return; }
    el.style.opacity = '0';
    setTimeout(() => { el.innerText = ZOOM_LINES[i++]; el.style.opacity = '1'; setTimeout(next, 2000); }, 450);
  }
  next();
}

// ══════════════════════════════════════════════════════════════
// #5~7 게임
// ══════════════════════════════════════════════════════════════
function startGame() {
  if (!gameStartTime) gameStartTime = Date.now();
  resizeCanvas();
  if (!loopStarted) { loopStarted = true; gameLoop(); }
  onArrive();
}

function gameLoop() {
  const state = { currentId, targetId, currentLine, isMoving, progress, pathHistory, gameState:'playing', isMapView };
  updateCamera(cam, state);
  drawFrame(ctx, canvas, cam, state);
  if (isMoving) {
    progress += 0.002;
    updateTransitPopups(progress);
    if (progress >= 1) {
      progress = 1; isMoving = false;
      currentId = targetId;
      pathHistory.push({ id:currentId, line:currentLine });
      clearTransitPopups();
      onArrive();
    }
  }
  requestAnimationFrame(gameLoop);
}

// ── 역 도착 ──────────────────────────────────────────────────
function onArrive() {
  const node = MAP_DATA[currentId];
  document.getElementById('stn-name').innerText    = node.label.toUpperCase();
  document.getElementById('stn-display').style.opacity = '1';

  // 거리 HUD
  const dist = getDistance(currentId, FINAL_TARGET);
  document.getElementById('hud-dist').innerText   = Math.floor(dist) + ' M';
  if (pathHistory.length > 1) {
    document.getElementById('hud-status').innerText = dist < lastDist ? 'Closer' : 'Further';
  }
  lastDist = dist;

  if (node.isEnding) { setTimeout(showResult, 600); return; }

  // 출발역 또는 에피소드 없음 → 바로 선택지
  if (pathHistory.length <= 1 || !node.episode || node.episode === '출발역') {
    showChoices(); return;
  }

  // 내릴지 묻기
  setPanel(`이번 역은 ${node.label}`, [
    { label:'그냥 지나가기', fn: showChoices },
    { label:'여기서 내려보기', fn: doGetoff, accent: true },
  ]);
}

// ── 하단 패널 ─────────────────────────────────────────────────
function setPanel(label, buttons) {
  document.getElementById('btm-label').innerText = label;
  const row = document.getElementById('btm-btns');
  row.innerHTML = '';
  buttons.forEach(b => {
    const el = document.createElement('button');
    if (b.accent) el.classList.add('accent');
    if (b.line) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = LINE_COLORS[b.line] || '#333';
      el.appendChild(dot);
    }
    el.appendChild(document.createTextNode(b.label));
    el.onclick = b.fn;
    row.appendChild(el);
  });
}

// ── 역 선택지 ─────────────────────────────────────────────────
function showChoices() {
  const node    = MAP_DATA[currentId];
  const visited = new Set(pathHistory.map(p => p.id));
  const conns   = (node.connections || []).filter(c => !visited.has(c.to));

  if (!conns.length) { showResult(); return; }

  setPanel('어디로 갈까?', conns.map(conn => ({
    label: MAP_DATA[conn.to].label,
    line:  conn.line,
    fn: () => {
      targetId    = conn.to;
      currentLine = conn.line;
      isMoving    = true;
      progress    = 0;
      document.getElementById('stn-display').style.opacity = '0';
      setPanel('이동 중...', []);
      setupTransitPopups(currentId, targetId, pathHistory);
    },
  })));
}

// ── 내리기 → 에피소드 모달 ───────────────────────────────────
function doGetoff() {
  const node = MAP_DATA[currentId];

  // 에피소드 수집 (중복 방지)
  if (!episodes.find(e => e.station === node.label)) {
    episodes.push({ station: node.label, content: node.episode, comment: node.comment });
  }

  // 모달 표시 → 닫히면 다음 역 선택지로
  showEpisode(node, () => showChoices());
}

// ══════════════════════════════════════════════════════════════
// #8 결과
// ══════════════════════════════════════════════════════════════
function showResult() {
  show('s-result');
  const node = MAP_DATA[currentId];
  document.getElementById('res-stn').innerText = node.label.toUpperCase();
  document.getElementById('res-sub').innerText = `${pathHistory.length} stations · journey complete`;
  setTimeout(drawResultCanvas, 900);
}

function drawResultCanvas() {
  const c = document.getElementById('res-canvas');
  c.width  = Math.min(window.innerWidth * 0.88, 820);
  c.height = Math.round(c.width * 0.524);
  drawMap(c.getContext('2d'), c.width, c.height, true);
}

// 공용 맵 드로잉
function drawMap(rctx, W, H, animate) {
  const ids = Object.keys(MAP_DATA);
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  ids.forEach(id => { const n=MAP_DATA[id]; minX=Math.min(minX,n.x); maxX=Math.max(maxX,n.x); minY=Math.min(minY,n.y); maxY=Math.max(maxY,n.y); });
  const pad=40, sc=Math.min((W-pad*2)/(maxX-minX),(H-pad*2)/(maxY-minY))*0.82;
  const ox=W/2-(minX+maxX)/2*sc, oy=H/2-(minY+maxY)/2*sc;
  function ts(x,y) { return { x:x*sc+ox, y:y*sc+oy }; }

  rctx.fillStyle = '#ffffff'; rctx.fillRect(0,0,W,H);

  // 배경 노선 (faint)
  ids.forEach(id => {
    (MAP_DATA[id].connections||[]).forEach(conn => {
      const a=ts(MAP_DATA[id].x,MAP_DATA[id].y), b=ts(MAP_DATA[conn.to].x,MAP_DATA[conn.to].y);
      rctx.strokeStyle = LINE_COLORS[conn.line]||'#ddd';
      rctx.globalAlpha = 0.12; rctx.lineWidth = 2;
      rctx.beginPath(); rctx.moveTo(a.x,a.y); rctx.lineTo(b.x,b.y); rctx.stroke();
    });
  });
  rctx.globalAlpha = 1;

  // 이전 관람객 4개 점선
  ['rgba(200,200,200,.5)','rgba(180,180,180,.4)','rgba(190,190,190,.45)','rgba(170,170,170,.4)'].forEach((col,fi) => {
    let prev = 'hongdae';
    const s = ts(MAP_DATA[prev].x,MAP_DATA[prev].y);
    rctx.strokeStyle=col; rctx.lineWidth=2; rctx.setLineDash([4,5]);
    rctx.beginPath(); rctx.moveTo(s.x,s.y);
    for (let k=0;k<4;k++) {
      const cs=MAP_DATA[prev].connections||[]; if(!cs.length)break;
      const nx=cs[(fi*3+k)%cs.length].to;
      const p=ts(MAP_DATA[nx].x,MAP_DATA[nx].y);
      rctx.lineTo(p.x,p.y); prev=nx;
    }
    rctx.stroke(); rctx.setLineDash([]);
  });

  // 내 경로
  function drawPath(i) {
    if (i >= pathHistory.length-1) return;
    const a=ts(MAP_DATA[pathHistory[i].id].x,MAP_DATA[pathHistory[i].id].y);
    const b=ts(MAP_DATA[pathHistory[i+1].id].x,MAP_DATA[pathHistory[i+1].id].y);
    rctx.strokeStyle = LINE_COLORS[pathHistory[i+1].line]||'#111';
    rctx.lineWidth=4; rctx.globalAlpha=1;
    rctx.beginPath(); rctx.moveTo(a.x,a.y); rctx.lineTo(b.x,b.y); rctx.stroke();
    rctx.fillStyle='#111'; rctx.beginPath(); rctx.arc(b.x,b.y,5,0,Math.PI*2); rctx.fill();
    if (animate) setTimeout(() => drawPath(i+1), 420);
    else drawPath(i+1);
  }
  // 시작 dot
  const start = ts(MAP_DATA['hongdae'].x,MAP_DATA['hongdae'].y);
  rctx.fillStyle='#111'; rctx.beginPath(); rctx.arc(start.x,start.y,5,0,Math.PI*2); rctx.fill();
  if (animate) setTimeout(() => drawPath(0), 200); else drawPath(0);
}

document.getElementById('btn-to-diary').onclick = () => { show('s-diary'); buildDiary(); };

// ══════════════════════════════════════════════════════════════
// #9 일기
// ══════════════════════════════════════════════════════════════
function buildDiary() {
  document.getElementById('d-date').innerText =
    new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'});

  const mc = document.getElementById('diary-map-canvas');
  const ml = document.getElementById('diary-map');
  mc.width  = ml.offsetWidth  || 500;
  mc.height = ml.offsetHeight || window.innerHeight;
  drawMap(mc.getContext('2d'), mc.width, mc.height, false);

  const cont = document.getElementById('d-entries');
  cont.innerHTML = '';
  if (!episodes.length) {
    cont.innerHTML = '<p style="font-size:15px;color:#999;font-style:italic;line-height:1.8">아무 곳도 내리지 않았다.<br>그래도 괜찮아.</p>';
  } else {
    episodes.forEach(ep => {
      const d = document.createElement('div');
      d.className = 'd-entry';
      d.innerHTML = `<div class="d-stn">${ep.station}</div>
        <div class="d-txt">${ep.content}</div>
        ${ep.comment ? `<div class="d-cmt">${ep.comment}</div>` : ''}`;
      cont.appendChild(d);
    });
  }
}

document.getElementById('btn-print-go').onclick = () => { show('s-print'); buildPrint(); };

// ══════════════════════════════════════════════════════════════
// #10 프린트
// ══════════════════════════════════════════════════════════════
function buildPrint() {
  document.getElementById('pr-date').innerText =
    new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'});
  document.getElementById('pr-route').innerText =
    pathHistory.map(p => MAP_DATA[p.id].label).join(' → ');

  const cont = document.getElementById('pr-items');
  cont.innerHTML = '';
  episodes.forEach(ep => {
    const d = document.createElement('div');
    d.className = 'pr-entry';
    d.innerHTML = `<div class="pr-stn">${ep.station}</div>
      <div class="pr-txt">${ep.content}</div>
      ${ep.comment ? `<div class="pr-cmt">${ep.comment}</div>` : ''}`;
    cont.appendChild(d);
  });
}
