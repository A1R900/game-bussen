// ── DECK ──────────────────────────────────────────────────────────────────
const SUITS = ['♠','♣','♥','♦'];
const VALS  = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const RANKS = {A:1,2:2,3:3,4:4,5:5,6:6,7:7,8:8,9:9,10:10,J:11,Q:12,K:13};

const buildDeck = () => SUITS.flatMap(s => VALS.map(v => ({suit:s, val:v, rank:RANKS[v]})));
const shuffle   = a => { for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const isRed     = c => c.suit==='♥' || c.suit==='♦';
const drawCard  = () => deck.length ? deck.pop() : (deck = shuffle(buildDeck()), deck.pop());
const el        = id => document.getElementById(id);

// ── STATE ─────────────────────────────────────────────────────────────────
let players=[], deck=[], sips=[], currentPlayer=0, phase=1;
let roundCards=[], playerAnswer=null;
let busRider=null, busCards=[], busGuessLock=false;

// ── SETUP ─────────────────────────────────────────────────────────────────
function buildSetup() {
  el('player-inputs').innerHTML = players.map((p,i) => `
    <div class="player-row" style="animation-delay:${i*.06}s">
      <div class="player-num">${i+1}</div>
      <input type="text" placeholder="Naam speler ${i+1}" value="${p}"
        oninput="players[${i}]=this.value">
      ${i>=2 ? `<button class="btn btn-sm btn-danger" onclick="removePlayer(${i})">✕</button>` : ''}
    </div>`).join('');
}

function initSetup() { players = ['','']; buildSetup(); }

el('add-player-btn').onclick = () => {
  if(players.length >= 8) return showToast('Max 8 spelers!');
  players.push(''); buildSetup();
};

function removePlayer(i) { players.splice(i,1); buildSetup(); }

function startGame() {
  players = players.map((p,i) => p.trim() || `Speler ${i+1}`);
  if(players.length < 2) return showToast('Minimaal 2 spelers nodig!');
  sips = players.map(() => 0);
  deck = shuffle(buildDeck());
  currentPlayer = 0; phase = 1;
  el('setup-screen').style.display = 'none';
  el('game-screen').style.display  = 'block';
  startPhase();
}

// ── SCOREBOARD ────────────────────────────────────────────────────────────
function updateScoreboard() {
  el('scoreboard').innerHTML = players.map((p,i) => `
    <div class="score-chip ${i===currentPlayer?'active':''}">
      <span class="sname">${p}</span>
      <span class="ssips" id="sip-${i}">${sips[i]}</span>🍺
    </div>`).join('');
}

// ── PHASES ────────────────────────────────────────────────────────────────
const PHASES = [
  { title:'RONDE 1 — ROOD OF ZWART?',    desc:'Is de kaart rood (♥♦) of zwart (♠♣)?' },
  { title:'RONDE 2 — HOGER OF LAGER?',   desc:'Is de volgende kaart hoger of lager dan de vorige?' },
  { title:'RONDE 3 — BINNEN OF BUITEN?', desc:'Valt de derde kaart tussen de eerste twee?' },
  { title:'RONDE 4 — WELKE KLEUR?',      desc:'Welke kleur heeft de kaart: ♠ ♣ ♥ of ♦?' },
];

const PHASE_OPTS = [
  [['Rood 🔴','red'], ['Zwart ⚫','black']],
  [['Hoger ⬆️','higher'], ['Lager ⬇️','lower']],
  [['Binnen','inside'], ['Buiten','outside']],
  [['♠ Schoppen','spades'], ['♣ Klaveren','clubs'], ['♥ Harten','hearts'], ['♦ Ruiten','diamonds']],
];

function startPhase() {
  // Pre-deal setup cards: phase 2 needs 1, phase 3 needs 2
  const preDeal = phase === 2 ? 1 : phase === 3 ? 2 : 0;
  roundCards = Array.from({length: preDeal}, drawCard);
  playerAnswer = null;

  const ph = PHASES[phase-1];
  el('phase-title').textContent = ph.title;
  el('phase-desc').textContent  = ph.desc;
  el('phase-badge').textContent = `Ronde ${phase} van 4`;
  el('current-player-name').textContent = players[currentPlayer];
  el('result-box').style.display = 'none';
  setNextBtn(false);
  updateScoreboard();
  renderCardRow(true);
  renderChoices();
}

function renderCardRow(showPlaceholder) {
  const row = el('card-row');
  row.innerHTML = '';
  roundCards.forEach((c,i) => {
    const card = makeCardEl(c);
    if(i === roundCards.length-1) card.classList.add('highlight');
    row.appendChild(card);
  });
  if(showPlaceholder) {
    const ph = document.createElement('div');
    ph.className = 'card facedown';
    row.appendChild(ph);
  }
}

function makeCardEl(c) {
  const d = document.createElement('div');
  d.className = `card revealed ${isRed(c) ? 'red-suit' : 'black-suit'}`;
  d.innerHTML = `<div class="val">${c.val}</div><div class="suit">${c.suit}</div>`;
  return d;
}

function renderChoices() {
  el('choices').innerHTML = '';
  PHASE_OPTS[phase-1].forEach(([label, val]) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.textContent = label;
    btn.onclick = () => makeGuess(val, btn);
    el('choices').appendChild(btn);
  });
}

function makeGuess(val, btn) {
  if(playerAnswer !== null) return;
  playerAnswer = val;
  document.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('chosen'));
  btn.classList.add('chosen');
  const card = drawCard();
  roundCards.push(card);
  renderCardRow(false);
  setTimeout(() => { evaluate(card, val); setNextBtn(true); playerAnswer = null; }, 600);
}

function evaluate(card, guess) {
  const rb = el('result-box');
  rb.style.display = 'block';
  let correct = false;

  if(phase === 1) {
    correct = (guess === 'red') === isRed(card);
  } else if(phase === 2) {
    const prev = roundCards[roundCards.length-2];
    correct = card.rank !== prev.rank && ((guess === 'higher') === (card.rank > prev.rank));
  } else if(phase === 3) {
    const [lo, hi] = [Math.min(roundCards[0].rank, roundCards[1].rank), Math.max(roundCards[0].rank, roundCards[1].rank)];
    correct = lo !== hi && ((guess === 'inside') === (card.rank > lo && card.rank < hi));
  } else {
    correct = card.suit === {spades:'♠',clubs:'♣',hearts:'♥',diamonds:'♦'}[guess];
  }

  if(correct) {
    rb.className = 'win';
    rb.innerHTML = `✅ Goed geraden! Iedereen anders drinkt ${phase} slok${phase>1?'ken':''}! 🍺`;
    players.forEach((_,i) => { if(i !== currentPlayer) addSips(i, phase); });
  } else {
    rb.className = 'lose';
    rb.innerHTML = `❌ Fout! ${players[currentPlayer]} drinkt ${phase} slok${phase>1?'ken':''}! 🍺`;
    addSips(currentPlayer, phase);
    showSipSplash();
  }
}

function addSips(idx, n) {
  sips[idx] += n;
  updateScoreboard();
  const e = el('sip-'+idx);
  if(e) { e.style.transform = 'scale(1.4)'; setTimeout(() => e.style.transform = '', 400); }
}

function nextTurn() {
  el('result-box').style.display = 'none';
  setNextBtn(false);
  currentPlayer = (currentPlayer + 1) % players.length;
  if(currentPlayer === 0) { phase++; if(phase > 4) { startBusRide(); return; } }
  startPhase();
}

// ── BUS RIDE ──────────────────────────────────────────────────────────────
function startBusRide() {
  busRider = sips.indexOf(Math.max(...sips));
  busCards = [];
  el('phase-badge').textContent = '🚌 Busrit!';
  el('phase-area').innerHTML = `
    <div class="phase-info">
      <div class="phase-title" style="color:var(--gold)">🚌 DE BUS!</div>
      <div class="phase-desc">${players[busRider]} rijdt de bus! Raad 5 kaarten achtereen goed.<br>⚠️ Eén fout = <strong>glas leegdrinken</strong> en opnieuw beginnen!</div>
    </div>
    <div id="current-player-banner" style="border-color:var(--gold);background:linear-gradient(90deg,#3a2000,transparent)">
      <span>🚌</span><span style="color:var(--gold)">${players[busRider]}</span>&nbsp;rijdt de bus!
    </div>
    <div class="bus-track" id="bus-track"></div>
    <div class="card-row" id="card-row"></div>
    <div class="choices" id="choices"></div>
    <div id="result-box"></div>
    <button class="btn btn-primary" id="next-btn" onclick="busNextStep()" style="display:none;margin:18px auto 0">Volgende kaart ▶</button>`;
  updateBusTrack();
  renderBusCard();
}

function updateBusTrack() {
  const track = el('bus-track'); if(!track) return;
  track.innerHTML = Array.from({length:5}, (_,i) => {
    const c = busCards[i];
    const filled = i < busCards.length;
    const cardHtml = filled
      ? `<div style="font-size:.85rem;font-weight:800;color:${isRed(c)?'#ef9a9a':'var(--text)'}">${c.val}${c.suit}</div>`
      : `<div class="bus-indicator">${i === busCards.length ? '🚌' : ''}</div>`;
    return `<div class="bus-slot${filled?' filled':''}" style="${filled?(isRed(c)?'background:#1a0505':'background:#0a0a1a'):''}">
      <span class="slot-num">${i+1}</span>${cardHtml}</div>`;
  }).join('');
}

function renderBusCard() {
  const row = el('card-row'); if(!row) return;
  row.innerHTML = '<div class="card facedown"></div>';
  const ch = el('choices'); if(!ch) return;
  ch.innerHTML = '';
  [['Rood 🔴','red'],['Zwart ⚫','black']].forEach(([label,val]) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn'; btn.textContent = label;
    btn.onclick = () => busGuess(val, btn);
    ch.appendChild(btn);
  });
}

function busGuess(val, btn) {
  if(busGuessLock) return;
  busGuessLock = true;
  document.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('chosen'));
  btn.classList.add('chosen');
  const card = drawCard();
  const row = el('card-row');
  if(row) { row.innerHTML = ''; row.appendChild(makeCardEl(card)); }

  setTimeout(() => {
    const correct = (val === 'red') === isRed(card);
    const rb = el('result-box');
    if(rb) {
      rb.style.display = 'block';
      if(correct) {
        busCards.push(card);
        rb.className = 'win';
        rb.innerHTML = `✅ Goed! Stap ${busCards.length}/5 gezet! ${busCards.length===5 ? '🎉 Klaar met de bus!' : 'Ga door!'}`;
        updateBusTrack();
      } else {
        showSipSplash('GLAS LEEG! 🍺');
        rb.className = 'lose';
        rb.innerHTML = `💀 Fout! ${players[busRider]} moet het <strong>hele glas leegdrinken</strong>! Het spel begint opnieuw...`;
        updateBusTrack();
        setTimeout(() => restartGame(), 3500);
      }
    }
    setNextBtn(true);
    busGuessLock = false;
  }, 600);
}

function busNextStep() {
  const rb = el('result-box'); if(rb) rb.style.display = 'none';
  setNextBtn(false);
  if(busCards.length >= 5) { endGame(); return; }
  renderBusCard();
}

// ── END ───────────────────────────────────────────────────────────────────
function endGame() {
  el('game-screen').style.display = 'none';
  el('end-screen').style.display  = 'block';
  el('phase-badge').textContent   = '🏁 Eindstand';
  const maxSips = Math.max(...sips);
  el('end-list').innerHTML = players
    .map((p,i) => ({p, s:sips[i]}))
    .sort((a,b) => b.s - a.s)
    .map((r,i) => `<li>
      <span class="en">${['🥇','🥈','🥉'][i]||'🎖️'} ${r.p}${r.s===maxSips?'<span class="loser-badge">meest gedronken</span>':''}</span>
      <span class="es">${r.s} 🍺</span>
    </li>`).join('');
}

function restartGame() {
  // Keep players, reset everything else
  sips = players.map(() => 0);
  deck = shuffle(buildDeck());
  currentPlayer = 0; phase = 1;
  busRider = null; busCards = []; busGuessLock = false;
  roundCards = []; playerAnswer = null;

  // Rebuild the phase-area HTML that was replaced by the bus ride
  el('phase-area').innerHTML = `
    <div class="phase-info">
      <div class="phase-title" id="phase-title"></div>
      <div class="phase-desc"  id="phase-desc"></div>
    </div>
    <div id="current-player-banner">
      <span>🚌</span>
      <span id="current-player-name"></span>&nbsp;is aan de beurt
    </div>
    <div class="card-row" id="card-row"></div>
    <div class="choices"  id="choices"></div>
    <div id="result-box"></div>
    <button class="btn btn-primary" id="next-btn" onclick="nextTurn()" style="display:none;margin:18px auto 0">Volgende ▶</button>`;

  el('game-screen').style.display = 'block';
  el('end-screen').style.display  = 'none';
  startPhase();
}

function resetGame() {
  ['end-screen','game-screen'].forEach(id => el(id).style.display = 'none');
  el('setup-screen').style.display = 'block';
  el('phase-badge').textContent     = 'Spelers instellen';
  initSetup();
}

// ── UTILS ─────────────────────────────────────────────────────────────────
function setNextBtn(show) {
  const nb = el('next-btn');
  if(nb) nb.style.display = show ? 'block' : 'none';
}

function showToast(msg) {
  const t = el('toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function showSipSplash(msg = 'DRINKEN! 🍺') {
  const s = el('sip-splash'); s.textContent = msg; s.classList.add('show');
  setTimeout(() => s.classList.remove('show'), 1200);
}

initSetup();