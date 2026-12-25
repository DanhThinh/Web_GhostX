const $ = id => document.getElementById(id);
const root = document.documentElement;

/* ---------- Ngôn ngữ: HTML gốc là tiếng Việt, tiếng Anh nằm trong data-en* ---------- */
const TEXT = {
  vi: {
    start: 'Kéo con ma tới ô có số nhỏ hơn hoặc bằng nó.',
    need: n => `Cần ${n} để phá tường.`,
    big: (n, v) => `Số ${n} lớn hơn ${v}, chưa ăn được.`,
    rock: 'Đá chặn đường, đi lối khác.',
    stuck: 'Hết đường. Kéo lùi lại hoặc chơi lại.',
    win: 'Tường vỡ rồi!',
    all: 'Bạn đã phá cả ba bức tường.',
    again: 'Chơi lại', next: 'Màn tiếp', first: 'Từ đầu',
    lang: 'EN', langLabel: 'Switch to English', title: document.title,
  },
  en: {
    start: 'Drag the ghost onto a number no bigger than its own.',
    need: n => `You need ${n} to smash the wall.`,
    big: (n, v) => `${n} is bigger than ${v}. Too big to eat.`,
    rock: 'Rock in the way. Try another route.',
    stuck: 'No moves left. Drag back or restart.',
    win: 'Wall smashed!',
    all: 'You smashed all three walls.',
    again: 'Restart', next: 'Next level', first: 'Start over',
    lang: 'VI', langLabel: 'Chuyển sang tiếng Việt', title: 'GhostX Studio, mobile games from Hanoi',
  },
};
let lang = 'vi';
const store = { get() { try { return localStorage.getItem('lang'); } catch { return null; } },
                set(v) { try { localStorage.setItem('lang', v); } catch { /* chế độ riêng tư */ } } };

function setLang(next) {
  lang = next;
  root.lang = lang;
  document.title = TEXT[lang].title;
  const swap = (key, read, write) => document.querySelectorAll(`[data-${key}]`).forEach(el => {
    const attr = 'data-vi-' + key;
    if (!el.hasAttribute(attr)) el.setAttribute(attr, read(el));
    write(el, el.getAttribute(lang === 'en' ? 'data-' + key : attr));
  });
  swap('en', el => el.innerHTML, (el, v) => { el.innerHTML = v; });
  swap('en-alt', el => el.alt, (el, v) => { el.alt = v; });
  swap('en-label', el => el.getAttribute('aria-label'), (el, v) => el.setAttribute('aria-label', v));
  const b = $('lang');
  b.textContent = TEXT[lang].lang;
  b.lang = lang === 'vi' ? 'en' : 'vi';
  b.setAttribute('aria-label', TEXT[lang].langLabel);
  render();
}

/* ---------- Màn chơi thử, cùng luật với Nova Smash ----------
   Số: ăn được khi nhỏ hơn hoặc bằng mình, rồi cộng vào. 0: ô trống. 'x2': nhân đôi. 'R': đá. */
const LEVELS = [
  { wall: 16, at: [3, 0], grid: [[1, 3, 8, 6], [2, 'R', 4, 2], [3, 0, 1, 2], [0, 1, 2, 'R']] },
  { wall: 40, at: [3, 1], grid: [['R', 2, 2, 8], [2, 3, 2, 6], ['R', 3, 2, 'x2'], [2, 0, 2, 0]] },
  { wall: 56, at: [3, 1], grid: [['R', 2, 2, 'R'], [6, 4, 4, 0], [3, 'x2', 1, 4], [1, 0, 6, 6]] },
];
const N = 4, START = 2;
const board = $('board'), cells = $('cells'), me = $('me'), wall = $('wall'), line = $('trail').firstElementChild;
let level = 0, path = [], won = false, note = null;

const tile = ([r, c]) => LEVELS[level].grid[r][c];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const cellAt = ([r, c]) => cells.children[r * N + c];
const value = () => path.slice(1).reduce((v, p) => { const t = tile(p); return t === 'x2' ? v * 2 : v + t; }, START);
const color = t => t === 'x2' ? '#ffd23f' : t === 0 ? '' : t <= 2 ? '#fff3d6' : t <= 4 ? '#ffb25e' : t <= 6 ? '#ff8f9c' : '#c79bff';
const block = (p, v) => tile(p) === 'R' ? 'rock' : typeof tile(p) === 'number' && tile(p) > v ? 'big' : null;
const around = ([r, c]) => [[r - 1, c], [r, c - 1], [r, c + 1], [r + 1, c]].filter(p => p.every(x => x >= 0 && x < N));

function load(i) {
  level = i; won = false; note = null; path = [LEVELS[i].at];
  me.classList.remove('smash');
  wall.classList.remove('gone');
  cells.replaceChildren(...LEVELS[i].grid.flat().map((t, k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.tabIndex = -1;
    if (t === 'R') b.className = 'rock';
    else { b.textContent = t === 'x2' ? '×2' : t || ''; if (t) b.style.setProperty('--c', color(t)); }
    b.onclick = () => go([Math.floor(k / N), k % N]);
    return b;
  }));
  render();
}

function render() {
  if (!path.length) return;
  const t = TEXT[lang], v = value(), goal = LEVELS[level].wall, last = level === LEVELS.length - 1;
  $('goal').textContent = goal;
  $('val').textContent = v;
  me.style.setProperty('--s', Math.min(1.12, .92 + v / goal * .2));
  const [r, c] = path[path.length - 1];
  me.style.transform = `translate(${c * 100}%,${won ? -90 : r * 100}%)`;
  path.length && [...cells.children].forEach((el, k) => el.classList.toggle('eaten', path.some(p => p[0] * N + p[1] === k)));
  const size = cells.clientWidth / N;
  line.setAttribute('points', path.map(p => `${(p[1] + .5) * size},${(p[0] + .5) * size}`).join(' '));
  const stuck = !won && !around(path[path.length - 1]).some(p => !path.some(q => same(p, q)) && !block(p, v));
  $('say').textContent = won ? (last ? t.all : t.win)
    : note ? (note[0] === 'rock' ? t.rock : t.big(note[1], v))
    : stuck ? t.stuck
    : path.length === 1 && level === 0 ? t.start : t.need(goal);
  $('again').textContent = won ? (last ? t.first : t.next) : t.again;
}

/* Đi một bước tới ô kề. Quay lại ô đã qua thì cắt đường về đó. */
function step(p) {
  const back = path.findIndex(q => same(p, q));
  if (back >= 0) { path.length = back + 1; note = null; render(); return true; }
  const why = block(p, value());
  if (why) {
    const next = [why, tile(p)], el = cellAt(p);
    if (!note || note[0] !== next[0] || note[1] !== next[1]) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); }
    note = next; render(); return false;
  }
  note = null;
  path.push(p);
  if (value() >= LEVELS[level].wall) smash();
  render();
  return true;
}

/* Đi thẳng tới một ô cùng hàng hoặc cùng cột, để kéo nhanh không bị sót ô. */
function go(to) {
  for (let i = 0; i < N && !won; i++) {
    const [r, c] = path[path.length - 1], dr = to[0] - r, dc = to[1] - c;
    if (!dr && !dc) return;
    if (path.some(q => same(q, to))) { step(to); return; }
    if (dr && dc) return;
    if (!step([r + Math.sign(dr), c + Math.sign(dc)])) return;
  }
}

function smash() {
  won = true; drag = false;
  me.classList.add('smash');
  wall.querySelectorAll('i').forEach((b, i) => {
    b.style.setProperty('--x', ((i % 4) - 1.5) * 70 + (Math.random() - .5) * 60 + 'px');
    b.style.setProperty('--y', -60 - Math.random() * 130 + 'px');
    b.style.setProperty('--r', (Math.random() - .5) * 400 + 'deg');
  });
  const now = level;
  setTimeout(() => { if (won && level === now) wall.classList.add('gone'); }, 260);
}

let drag = false;
me.addEventListener('pointerdown', e => { if (won || e.button) return; drag = true; me.setPointerCapture(e.pointerId); e.preventDefault(); board.focus({ preventScroll: true }); });
me.addEventListener('pointermove', e => {
  if (!drag) return;
  const b = cells.getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / b.width * N), r = Math.floor((e.clientY - b.top) / b.height * N);
  if (r >= 0 && r < N && c >= 0 && c < N) go([r, c]);
});
for (const type of ['pointerup', 'pointercancel']) me.addEventListener(type, () => { drag = false; });
board.addEventListener('keydown', e => {
  const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (!d || won) return;
  e.preventDefault();
  const [r, c] = path[path.length - 1], p = [r + d[0], c + d[1]];
  if (p.every(x => x >= 0 && x < N)) step(p);
});
$('again').onclick = () => load(won ? (level + 1) % LEVELS.length : level);
addEventListener('resize', render);

$('lang').onclick = () => { const next = lang === 'vi' ? 'en' : 'vi'; store.set(next); setLang(next); };
load(0);
const saved = store.get();
setLang(saved === 'vi' || saved === 'en' ? saved : /^vi\b/i.test(navigator.language) ? 'vi' : 'en');
