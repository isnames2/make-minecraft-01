// The overlay: crystal pips, the isle integrity bar, the clock and crumble countdown, the hotbar
// with block names and counts, a toast for one-line news, and the title, pause, win and lose cards.
// Everything here only reads the game state; the rules live in game.js.
import { BLOCKS, CRUMBLE, CRYSTALS, HOTBAR } from './config.js';

export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function createHud() {
  const el = (id) => document.getElementById(id);
  const hud = el('hud');
  const pips = el('crystalPips');
  const count = el('crystalCount');
  const integrityFill = el('integrityFill');
  const integrityText = el('integrityText');
  const integrityHint = el('integrityHint');
  const integrityPanel = el('topleft');
  const clock = el('clock');
  const nextCrumb = el('nextCrumb');
  const hotbar = el('hotbar');
  const crosshair = el('crosshair');
  const toast = el('toast');
  const screens = { title: el('title'), paused: el('paused'), win: el('win'), lose: el('lose') };
  const damage = el('damage');

  for (let i = 0; i < CRYSTALS; i += 1) {
    const pip = document.createElement('div');
    pip.className = 'pip';
    pips.appendChild(pip);
  }
  const pipEls = Array.from(pips.children);

  const slotEls = HOTBAR.map((id, index) => {
    const block = BLOCKS[id];
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <div class="key">${index + 1}</div>
      <div class="swatch" style="background:${block.top}"></div>
      <div class="name">${block.name.toUpperCase()}</div>
      <div class="count">0</div>`;
    hotbar.appendChild(slot);
    return { root: slot, count: slot.querySelector('.count'), name: block.name };
  });

  const cache = { crystals: -1, integrity: -1, slot: -1, clock: '', crumb: -1, bag: '' };
  let toastTimer = 0;

  function setScreen(name) {
    for (const [key, node] of Object.entries(screens)) node.classList.toggle('on', key === name);
    hud.classList.toggle('on', name === null || name === 'paused');
    crosshair.classList.toggle('on', name === null);
  }

  function say(text, seconds = 2.6) {
    toast.textContent = text;
    toast.classList.add('on');
    toastTimer = seconds;
  }

  /** Push the game state into the DOM, touching only what changed. */
  function sync(game) {
    const { run } = game;
    if (run.crystals !== cache.crystals) {
      cache.crystals = run.crystals;
      count.innerHTML = `${run.crystals}<small> / ${CRYSTALS}</small>`;
      pipEls.forEach((pip, index) => pip.classList.toggle('full', index < run.crystals));
    }
    const integrity = game.integrity();
    if (integrity !== cache.integrity) {
      cache.integrity = integrity;
      integrityFill.style.width = `${integrity}%`;
      integrityText.textContent = `${integrity}%`;
      integrityFill.style.background = integrity < 25
        ? 'linear-gradient(90deg, #ff4d38, #ff8a4a)'
        : integrity < 50
          ? 'linear-gradient(90deg, #ff6a4a, #ffc07a)'
          : 'linear-gradient(90deg, #ffd27a, #8fe6ff)';
      integrityText.style.color = integrity < 50 ? '#ffb3a0' : '';
      // Below a quarter the whole panel pulses warm: the isle is the clock, so it should feel like one.
      integrityPanel.classList.toggle('urgent', integrity < 25);
      integrityHint.textContent = integrity < 25 ? 'the isle is failing' : integrity < 50 ? 'the rim is eating in' : 'the rim holds';
    }
    const stamp = formatClock(run.time);
    if (stamp !== cache.clock) {
      cache.clock = stamp;
      clock.textContent = stamp;
    }
    const until = Math.max(0, Math.ceil(CRUMBLE.every - run.crumbleClock));
    if (until !== cache.crumb) {
      cache.crumb = until;
      nextCrumb.textContent = `next crumble ${until}s`;
    }
    if (run.slot !== cache.slot) {
      cache.slot = run.slot;
      slotEls.forEach((slot, index) => slot.root.classList.toggle('active', index === run.slot));
    }
    const bagKey = HOTBAR.map((id) => run.bag[id] ?? 0).join(',');
    if (bagKey !== cache.bag) {
      cache.bag = bagKey;
      slotEls.forEach((slot, index) => {
        const amount = run.bag[HOTBAR[index]] ?? 0;
        slot.count.textContent = `${amount}`;
        slot.root.classList.toggle('empty', amount <= 0);
      });
    }
    if (toastTimer > 0) {
      toastTimer -= 1 / 60;
      if (toastTimer <= 0) toast.classList.remove('on');
    }
  }

  function showWin(run, integrity) {
    el('winTime').textContent = formatClock(run.time);
    el('winIntegrity').textContent = `${integrity}%`;
    el('winBlocks').textContent = `${run.mined}`;
    setScreen('win');
  }

  function showLose(run, integrity, reason, detail) {
    el('loseTitle').textContent = reason;
    el('loseSub').textContent = detail;
    el('loseCrystals').textContent = `${run.crystals} / ${CRYSTALS}`;
    el('loseIntegrity').textContent = `${integrity}%`;
    el('loseTime').textContent = formatClock(run.time);
    setScreen('lose');
  }

  function flashDamage(on) {
    damage.classList.toggle('on', Boolean(on));
  }

  function resetCache() {
    cache.crystals = -1;
    cache.integrity = -1;
    cache.clock = '';
    cache.crumb = -1;
    cache.bag = '';
    toast.classList.remove('on');
    toastTimer = 0;
  }

  return { sync, setScreen, say, showWin, showLose, flashDamage, resetCache, el };
}
