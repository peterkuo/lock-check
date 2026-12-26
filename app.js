'use strict';

const APP_SLUG = 'lock-check';
const IS_BETA = true;
const LANG_KEY = 'lock-check.language';
const STATE_KEY = 'lock-check.state';
const SCHEMA_VERSION = 1;
const MIN_SWITCHES = 1;
const MAX_SWITCHES = 6;

const BUILTIN_DEFAULTS = [
  { id: 'sw-stove', builtinKey: 'swStove', icon: 'flame' },
  { id: 'sw-ac', builtinKey: 'swAc', icon: 'ac' },
  { id: 'sw-door', builtinKey: 'swDoor', icon: 'lock' },
  { id: 'sw-window', builtinKey: 'swWindow', icon: 'window' },
  { id: 'sw-keys', builtinKey: 'swKeys', icon: 'key' }
];

const ICON_OPTIONS = [
  { value: 'flame', labelKey: 'iconFlame' },
  { value: 'ac', labelKey: 'iconAc' },
  { value: 'lock', labelKey: 'iconLock' },
  { value: 'window', labelKey: 'iconWindow' },
  { value: 'key', labelKey: 'iconKey' },
  { value: 'plug', labelKey: 'iconPlug' },
  { value: 'light', labelKey: 'iconLight' },
  { value: 'water', labelKey: 'iconWater' }
];

const ICON_PATHS = {
  flame: '<path d="M12 3c.9 2.7 3.8 4.4 4.8 7.5A5.5 5.5 0 0 1 12 18.5a5.5 5.5 0 0 1-4.8-8c.4-.8 1-1.5 1.5-2.1.2 1.2.9 2 1.8 2.3C10.2 8.2 10.6 5.4 12 3z"/>',
  ac: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9M9.5 5.2L12 7.2l2.5-2M9.5 18.8L12 16.8l2.5 2"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
  window: '<rect x="4" y="4" width="16" height="16" rx="1.8"/><path d="M12 4v16M4 12h16"/>',
  key: '<circle cx="8.5" cy="12" r="3.5"/><path d="M12 12h8M17.5 12v3M20 12v2.2"/>',
  plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0V8zM12 16.5V21"/>',
  light: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.2 1.2 2.1h4.6c.1-.9.5-1.6 1.2-2.1A6 6 0 0 0 12 3z"/>',
  water: '<path d="M12 3.5c3.5 4.4 6 7.5 6 10.5a6 6 0 0 1-12 0c0-3 2.5-6.1 6-10.5z"/>'
};

const VALID_ICONS = new Set(Object.keys(ICON_PATHS));
const el = id => document.getElementById(id);

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

let audioCtx = null;
let noiseBuffer = null;
let toastTimer = null;
let resetArmTimer = null;
let undoSnapshot = null;
let resetArmed = false;
let autoResetPendingNotice = false;
let cycleTimer = null;

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function dict() {
  return messages[currentLang()] || messages.en;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function dateKeyOf(date) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

function computeCycleKey(now, resetHour) {
  if (resetHour === 'off' || !Number.isInteger(resetHour)) return 'manual';
  const shifted = new Date(now.getTime() - resetHour * 3600000);
  return dateKeyOf(shifted);
}

function formatTime(epochMs) {
  if (!Number.isFinite(epochMs) || epochMs <= 0) return '--:--:--';
  const d = new Date(epochMs);
  const now = new Date();
  const hhmmss = pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  if (dateKeyOf(d) === dateKeyOf(now)) return hhmmss;
  return pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + ' ' + hhmmss;
}

function defaultSwitches() {
  return BUILTIN_DEFAULTS.map(item => ({
    id: item.id,
    builtinKey: item.builtinKey,
    customLabel: '',
    icon: item.icon,
    checked: false,
    checkedAt: null
  }));
}

function normalizeResetHour(val) {
  if (val === 'off' || val === null) return 'off';
  const n = Number(val);
  if ([3, 4, 5, 6].includes(n)) return n;
  return 4;
}

function createInitialState() {
  const resetHour = 4;
  return {
    schemaVersion: SCHEMA_VERSION,
    resetHour,
    soundEnabled: true,
    cycleKey: computeCycleKey(new Date(), resetHour),
    switches: defaultSwitches()
  };
}

function sanitizeSwitch(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(raw.id)
    ? raw.id
    : 'sw-item-' + idx;
  const builtinKey = typeof raw.builtinKey === 'string' && Object.hasOwn(messages.en, raw.builtinKey)
    ? raw.builtinKey
    : '';
  const customLabel = typeof raw.customLabel === 'string'
    ? raw.customLabel.replace(/[\x00-\x1f]/g, '').trim().slice(0, 40)
    : '';
  const icon = VALID_ICONS.has(raw.icon) ? raw.icon : 'lock';
  const checked = Boolean(raw.checked);
  const checkedAt = checked && Number.isFinite(raw.checkedAt) && raw.checkedAt > 0 ? raw.checkedAt : null;
  return { id, builtinKey, customLabel, icon, checked: Boolean(checked && checkedAt), checkedAt };
}

function loadState() {
  let parsed = null;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.switches)) {
    return createInitialState();
  }
  const resetHour = normalizeResetHour(parsed.resetHour);
  const soundEnabled = parsed.soundEnabled !== false;
  const seen = new Set();
  const switches = [];
  for (let i = 0; i < parsed.switches.length && switches.length < MAX_SWITCHES; i++) {
    const clean = sanitizeSwitch(parsed.switches[i], i);
    if (!clean) continue;
    let uniqueId = clean.id;
    let suffix = 1;
    while (seen.has(uniqueId)) uniqueId = clean.id + '-' + suffix++;
    clean.id = uniqueId;
    seen.add(uniqueId);
    switches.push(clean);
  }
  if (!switches.length) return { ...createInitialState(), resetHour, soundEnabled };
  const cycleKey = typeof parsed.cycleKey === 'string' ? parsed.cycleKey : computeCycleKey(new Date(), resetHour);
  return {
    schemaVersion: SCHEMA_VERSION,
    resetHour,
    soundEnabled,
    cycleKey,
    switches
  };
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable (e.g. strict private browsing). Keep running in memory.
  }
}

function hasActiveChecks() {
  return state.switches.some(sw => sw.checked);
}

function switchDisplayName(sw) {
  if (sw.customLabel) return sw.customLabel;
  const t = dict();
  if (sw.builtinKey && t[sw.builtinKey]) return t[sw.builtinKey];
  return t.newSwitchDefault;
}

function maybeAutoReset(showNotice) {
  const nowCycle = computeCycleKey(new Date(), state.resetHour);
  if (state.resetHour === 'off') {
    state.cycleKey = 'manual';
    return false;
  }
  if (state.cycleKey === nowCycle) return false;
  const hadChecked = hasActiveChecks();
  if (hadChecked) {
    undoSnapshot = state.switches.map(sw => ({ ...sw }));
    for (const sw of state.switches) {
      sw.checked = false;
      sw.checkedAt = null;
    }
    autoResetPendingNotice = Boolean(showNotice);
  }
  state.cycleKey = nowCycle;
  saveState();
  if (hadChecked && showNotice) {
    showToast(dict().autoResetNotice);
  }
  return hadChecked;
}

// --- Web Audio tactile mechanical switch click synthesis (zero idle audio) ---
function ensureAudio() {
  if (!state.soundEnabled) return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  if (!noiseBuffer && audioCtx) {
    const len = Math.floor(audioCtx.sampleRate * 0.06);
    noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const ch = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.008));
    }
  }
  return audioCtx;
}

function suspendAudio() {
  if (audioCtx && audioCtx.state === 'running') {
    audioCtx.suspend().catch(() => {});
  }
}

function playMechanicalClick(kind) {
  if (!state.soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;

  try {
    // Layer 1: crisp metallic spring snap
    const snap = ctx.createBufferSource();
    snap.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(kind === 'on' ? 2850 : kind === 'reset' ? 1600 : 2100, now);
    hp.Q.setValueAtTime(2.2, now);
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(kind === 'reset' ? 0.34 : 0.45, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'reset' ? 0.04 : 0.022));
    snap.connect(hp);
    hp.connect(snapGain);
    snapGain.connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.045);

    // Layer 2: solid micro-switch body thock
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const fStart = kind === 'on' ? 340 : kind === 'reset' ? 200 : 250;
    const fEnd = kind === 'on' ? 115 : kind === 'reset' ? 72 : 88;
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + 0.028);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(kind === 'reset' ? 0.24 : 0.3, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);

    // Layer 3: secondary detent click for "ON" double-latch realism
    if (kind === 'on') {
      const snap2 = ctx.createBufferSource();
      snap2.buffer = noiseBuffer;
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'highpass';
      bp2.frequency.setValueAtTime(1400, now + 0.011);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.setValueAtTime(0.22, now + 0.011);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      snap2.connect(bp2);
      bp2.connect(g2);
      g2.connect(ctx.destination);
      snap2.start(now + 0.011);
      snap2.stop(now + 0.036);
    }
  } catch {
    // Audio hardware unavailable must never break switching.
  }

  try {
    if (navigator.vibrate) navigator.vibrate(kind === 'reset' ? 18 : 10);
  } catch {}
}

function hideToast() {
  const node = el('toast');
  clearTimeout(toastTimer);
  toastTimer = null;
  if (!node) return;
  node.classList.remove('is-visible', 'toast-has-action');
  if (typeof node.hidePopover === 'function') {
    try { if (node.matches(':popover-open')) node.hidePopover(); } catch {}
  }
}

function showToast(text, options) {
  const node = el('toast');
  if (!node) return;
  const opts = options && typeof options === 'object' ? options : {};
  const durationMs = Number.isFinite(opts.durationMs)
    ? opts.durationMs
    : (opts.actionLabel ? 4500 : 2200);

  clearTimeout(toastTimer);
  node.replaceChildren();

  const textNode = document.createElement('span');
  textNode.className = 'toast-text';
  textNode.textContent = String(text ?? '');
  node.append(textNode);

  if (opts.actionLabel && typeof opts.onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = opts.actionLabel;
    btn.addEventListener('click', () => {
      hideToast();
      opts.onAction();
    });
    node.append(btn);
    node.classList.add('toast-has-action');
  } else {
    node.classList.remove('toast-has-action');
  }

  if (typeof node.showPopover === 'function') {
    try { if (node.matches(':popover-open')) node.hidePopover(); } catch {}
    try { node.showPopover(); } catch {}
  }
  node.classList.add('is-visible');
  toastTimer = setTimeout(hideToast, durationMs);
}

function createIconSvg(iconName) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', 'sw-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICON_PATHS[iconName] || ICON_PATHS.lock;
  return svg;
}

function disarmReset() {
  resetArmed = false;
  clearTimeout(resetArmTimer);
  resetArmTimer = null;
  const btn = el('resetAll');
  if (btn) {
    btn.classList.remove('is-armed');
    btn.textContent = dict().resetAll;
  }
}

function updateSummary() {
  const t = dict();
  const total = state.switches.length;
  const checkedList = state.switches.filter(sw => sw.checked);
  const done = checkedList.length;
  const allDone = total > 0 && done === total;

  const board = document.querySelector('.board');
  if (board) board.classList.toggle('all-checked', allDone);

  el('statusText').textContent = done === 0 ? t.statusNone : allDone ? t.statusAll : t.statusSome;
  el('progressCount').textContent = done + ' / ' + total;

  let latest = 0;
  for (const sw of checkedList) {
    if (sw.checkedAt > latest) latest = sw.checkedAt;
  }
  el('lastTime').textContent = latest > 0 ? formatTime(latest) : '--:--:--';
  el('lastTime').setAttribute('aria-label', latest > 0 ? t.lastChecked + ' ' + formatTime(latest) : '');

  const cycleHint = el('resetCycleHint');
  cycleHint.textContent = state.resetHour === 'off'
    ? t.cycleHintOff
    : t.cycleHintAt.replace('{time}', pad2(state.resetHour) + ':00');

  const resetBtn = el('resetAll');
  resetBtn.disabled = done === 0 && !resetArmed;
  resetBtn.textContent = resetArmed ? t.resetConfirm : t.resetAll;
  resetBtn.classList.toggle('is-armed', resetArmed);

  const undoBtn = el('undoReset');
  undoBtn.hidden = !undoSnapshot || done > 0;
}

function renderSwitches() {
  const t = dict();
  const list = el('switchList');
  list.setAttribute('aria-label', t.checklistLabel);
  list.replaceChildren();

  for (const sw of state.switches) {
    const row = document.createElement('div');
    row.className = 'sw-row' + (sw.checked ? ' is-on' : '');
    row.dataset.id = sw.id;

    const meta = document.createElement('div');
    meta.className = 'sw-meta';

    const led = document.createElement('span');
    led.className = 'sw-led';
    led.setAttribute('aria-hidden', 'true');

    const icon = createIconSvg(sw.icon);

    const text = document.createElement('div');
    text.className = 'sw-text';

    const name = document.createElement('span');
    name.className = 'sw-name';
    name.textContent = switchDisplayName(sw);

    const stampLine = document.createElement('span');
    stampLine.className = 'sw-stamp-line';

    const stamp = document.createElement('span');
    stamp.className = 'sw-stamp mono';
    stamp.dir = 'ltr';
    stamp.textContent = sw.checked ? formatTime(sw.checkedAt) : '--:--:--';

    stampLine.append(stamp);
    text.append(name, stampLine);
    meta.append(led, icon, text);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sw-toggle';
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', String(sw.checked));
    toggle.setAttribute('aria-label', switchDisplayName(sw) + ' — ' + (sw.checked ? t.checkedWord : t.uncheckedWord));
    toggle.dataset.switchId = sw.id;

    const markOn = document.createElement('span');
    markOn.className = 'sw-mark sw-mark-left';
    markOn.setAttribute('aria-hidden', 'true');
    markOn.textContent = 'ON';

    const markOff = document.createElement('span');
    markOff.className = 'sw-mark sw-mark-right';
    markOff.setAttribute('aria-hidden', 'true');
    markOff.textContent = 'OFF';

    const lever = document.createElement('span');
    lever.className = 'sw-lever';
    lever.setAttribute('aria-hidden', 'true');

    toggle.append(markOn, markOff, lever);
    toggle.addEventListener('click', () => onToggleSwitch(sw.id));

    row.append(meta, toggle);
    list.append(row);
  }

  updateSummary();
}

function onToggleSwitch(id) {
  const preResetSnapshot = hasActiveChecks() ? state.switches.map(item => ({ ...item })) : null;
  const didAutoReset = maybeAutoReset(false);
  const sw = state.switches.find(item => item.id === id);
  if (!sw) return;
  disarmReset();

  const wasChecked = sw.checked;
  const prevCheckedAt = sw.checkedAt;
  sw.checked = !sw.checked;
  sw.checkedAt = sw.checked ? Date.now() : null;
  if (sw.checked && !didAutoReset) undoSnapshot = null;
  saveState();
  playMechanicalClick(sw.checked ? 'on' : 'off');
  renderSwitches();

  const t = dict();
  if (didAutoReset && preResetSnapshot) {
    showToast(t.autoResetNotice, {
      durationMs: 4500,
      actionLabel: t.undo,
      onAction: () => {
        const map = new Map(preResetSnapshot.map(item => [item.id, item]));
        for (const item of state.switches) {
          const prev = map.get(item.id);
          if (prev && prev.checked) {
            item.checked = true;
            item.checkedAt = prev.checkedAt;
          } else {
            item.checked = false;
            item.checkedAt = null;
          }
        }
        undoSnapshot = null;
        saveState();
        playMechanicalClick('on');
        renderSwitches();
        showToast(dict().restored);
      }
    });
  } else if (wasChecked && prevCheckedAt) {
    const label = switchDisplayName(sw);
    showToast(t.switchTurnedOff.replace('{name}', label), {
      durationMs: 4500,
      actionLabel: t.undo,
      onAction: () => {
        const target = state.switches.find(item => item.id === id);
        if (!target) return;
        target.checked = true;
        target.checkedAt = prevCheckedAt;
        saveState();
        playMechanicalClick('on');
        renderSwitches();
        showToast(dict().restored);
      }
    });
  }

  const nextBtn = el('switchList').querySelector('[data-switch-id="' + id + '"]');
  if (nextBtn) nextBtn.focus({ preventScroll: true });
}

function renderEditor() {
  const t = dict();
  const list = el('editorList');
  list.replaceChildren();
  const count = state.switches.length;
  const canRemove = count > MIN_SWITCHES;

  state.switches.forEach((sw, idx) => {
    const item = document.createElement('div');
    item.className = 'editor-item';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'editor-icon-wrap';

    const iconPreview = createIconSvg(sw.icon);
    iconPreview.setAttribute('class', 'editor-icon-preview');

    const iconSelect = document.createElement('select');
    iconSelect.className = 'editor-icon-select';
    iconSelect.setAttribute('aria-label', switchDisplayName(sw));
    for (const opt of ICON_OPTIONS) {
      iconSelect.add(new Option(t[opt.labelKey], opt.value));
    }
    iconSelect.value = sw.icon;
    iconSelect.addEventListener('change', () => {
      sw.icon = VALID_ICONS.has(iconSelect.value) ? iconSelect.value : 'lock';
      iconPreview.innerHTML = ICON_PATHS[sw.icon] || ICON_PATHS.lock;
      saveState();
      renderSwitches();
    });

    iconWrap.append(iconPreview, iconSelect);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'editor-name-input';
    input.maxLength = 40;
    input.placeholder = t.switchNamePlaceholder;
    input.value = switchDisplayName(sw);
    input.setAttribute('aria-label', t.switchNamePlaceholder);
    input.addEventListener('input', () => {
      const cleaned = input.value.replace(/[\x00-\x1f]/g, '').trim();
      sw.customLabel = cleaned;
      saveState();
      renderSwitches();
    });

    const actions = document.createElement('div');
    actions.className = 'editor-row-actions';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'editor-move';
    upBtn.textContent = '↑';
    upBtn.disabled = idx === 0;
    upBtn.setAttribute('aria-label', t.moveUp);
    upBtn.title = t.moveUp;
    upBtn.addEventListener('click', () => {
      if (idx <= 0) return;
      const arr = state.switches;
      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
      saveState();
      renderSwitches();
      renderEditor();
      const targetRow = el('editorList').children[idx - 1];
      targetRow?.querySelector('.editor-move')?.focus({ preventScroll: true });
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'editor-move';
    downBtn.textContent = '↓';
    downBtn.disabled = idx === count - 1;
    downBtn.setAttribute('aria-label', t.moveDown);
    downBtn.title = t.moveDown;
    downBtn.addEventListener('click', () => {
      if (idx >= state.switches.length - 1) return;
      const arr = state.switches;
      [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
      saveState();
      renderSwitches();
      renderEditor();
      const targetRow = el('editorList').children[idx + 1];
      targetRow?.querySelectorAll('.editor-move')[1]?.focus({ preventScroll: true });
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'editor-remove';
    removeBtn.textContent = '×';
    removeBtn.disabled = !canRemove;
    removeBtn.setAttribute('aria-label', t.removeSwitch);
    removeBtn.addEventListener('click', () => {
      if (state.switches.length <= MIN_SWITCHES) {
        showToast(t.minSwitchHint);
        return;
      }
      const removed = { ...sw };
      const removedIndex = idx;
      const removedName = switchDisplayName(sw);
      state.switches = state.switches.filter(x => x.id !== sw.id);
      saveState();
      renderSwitches();
      renderEditor();
      showToast(dict().switchRemoved.replace('{name}', removedName), {
        durationMs: 4500,
        actionLabel: dict().undo,
        onAction: () => {
          if (state.switches.length >= MAX_SWITCHES) return;
          if (state.switches.some(x => x.id === removed.id)) return;
          const insertAt = Math.min(removedIndex, state.switches.length);
          state.switches.splice(insertAt, 0, removed);
          saveState();
          renderSwitches();
          renderEditor();
          showToast(dict().restored);
        }
      });
    });

    actions.append(upBtn, downBtn, removeBtn);
    item.append(iconWrap, input, actions);
    list.append(item);
  });

  const addBtn = el('addSwitch');
  addBtn.disabled = state.switches.length >= MAX_SWITCHES;
}

function syncPrefsUi() {
  el('soundToggle').checked = state.soundEnabled;
  el('resetHour').value = state.resetHour === 'off' ? 'off' : String(state.resetHour);
}

// --- Language initialization & translation ---
const language = el('language');
const dialog = el('helpDialog');

el('version').textContent = RELEASE;
const betaNode = document.querySelector('.beta-tag');
if (betaNode) betaNode.hidden = !IS_BETA;

language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function translate() {
  const code = currentLang();
  const t = dict();
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appName;
  const appMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (appMeta) appMeta.setAttribute('content', t.appName);
  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) descMeta.setAttribute('content', t.appDesc);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', t.appName);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', t.appDesc);

  el('appTitle').textContent = t.appName;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';

  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  el('shareUrlInput').setAttribute('aria-label', t.urlInputLabel);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (t[key]) node.textContent = t[key];
  }

  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }

  syncPrefsUi();
  renderSwitches();
  renderEditor();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

// --- Controls & Dialog events ---
el('help').onclick = () => {
  renderEditor();
  syncPrefsUi();
  dialog.showModal();
};

el('resetAll').onclick = () => {
  if (!hasActiveChecks() && !resetArmed) return;
  if (!resetArmed) {
    resetArmed = true;
    clearTimeout(resetArmTimer);
    resetArmTimer = setTimeout(disarmReset, 4000);
    updateSummary();
    return;
  }
  undoSnapshot = state.switches.map(sw => ({ ...sw }));
  for (const sw of state.switches) {
    sw.checked = false;
    sw.checkedAt = null;
  }
  disarmReset();
  saveState();
  playMechanicalClick('reset');
  renderSwitches();
  showToast(dict().resetDone);
};

el('undoReset').onclick = () => {
  if (!undoSnapshot) return;
  const map = new Map(undoSnapshot.map(item => [item.id, item]));
  for (const sw of state.switches) {
    const prev = map.get(sw.id);
    if (prev && prev.checked) {
      sw.checked = true;
      sw.checkedAt = prev.checkedAt;
    }
  }
  undoSnapshot = null;
  saveState();
  playMechanicalClick('on');
  renderSwitches();
  showToast(dict().restored);
};

el('soundToggle').onchange = () => {
  state.soundEnabled = el('soundToggle').checked;
  saveState();
  if (state.soundEnabled) playMechanicalClick('on');
};

el('testSound').onclick = () => {
  const prev = state.soundEnabled;
  state.soundEnabled = true;
  playMechanicalClick('on');
  state.soundEnabled = prev;
};

el('resetHour').onchange = () => {
  state.resetHour = normalizeResetHour(el('resetHour').value);
  state.cycleKey = computeCycleKey(new Date(), state.resetHour);
  saveState();
  updateSummary();
};

el('addSwitch').onclick = () => {
  if (state.switches.length >= MAX_SWITCHES) {
    showToast(dict().maxSwitchesHint);
    return;
  }
  const id = 'sw-c-' + Date.now().toString(36).slice(-5);
  state.switches.push({
    id,
    builtinKey: '',
    customLabel: dict().newSwitchDefault,
    icon: 'plug',
    checked: false,
    checkedAt: null
  });
  saveState();
  renderSwitches();
  renderEditor();
  const inputs = el('editorList').querySelectorAll('.editor-name-input');
  inputs[inputs.length - 1]?.focus();
};

el('restoreDefaults').onclick = () => {
  state.switches = defaultSwitches();
  undoSnapshot = null;
  disarmReset();
  saveState();
  renderSwitches();
  renderEditor();
  showToast(dict().defaultsRestored);
};

// Share (R053: personal utility → placed at top of Help dialog)
el('shareApp').onclick = async () => {
  const t = dict();
  const shareUrl = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/lock-check/'
    : location.origin + location.pathname;
  const fallback = el('shareFallback');
  const input = el('shareUrlInput');
  input.value = shareUrl;

  if (navigator.share) {
    try {
      await navigator.share({ title: t.appName, text: t.shareText, url: shareUrl });
      fallback.hidden = true;
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      fallback.hidden = true;
      showToast(t.shareCopied);
      return;
    }
  } catch {}
  fallback.hidden = false;
  input.focus();
  input.select();
  showToast(t.shareCopyFailed);
};

// Global keyboard shortcut: ? opens help
document.addEventListener('keydown', event => {
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (!dialog.open) {
      event.preventDefault();
      renderEditor();
      syncPrefsUi();
      dialog.showModal();
    }
  }
});

// Auto-reset on load, return to foreground, and periodic minute check
maybeAutoReset(true);
translate();
if (autoResetPendingNotice) {
  autoResetPendingNotice = false;
  showToast(dict().autoResetNotice);
}

cycleTimer = setInterval(() => {
  if (document.visibilityState === 'visible') {
    if (maybeAutoReset(true)) renderSwitches();
  }
}, 60000);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    suspendAudio();
  } else {
    if (maybeAutoReset(true)) renderSwitches();
  }
});

window.addEventListener('pagehide', () => {
  suspendAudio();
  clearInterval(cycleTimer);
  clearTimeout(resetArmTimer);
  clearTimeout(toastTimer);
});

// Global error escape hatch (never leave a dead screen)
function showErrorBanner() {
  const banner = el('errorBanner');
  if (banner) banner.hidden = false;
}
window.addEventListener('error', showErrorBanner);
window.addEventListener('unhandledrejection', showErrorBanner);
el('recoverBtn').onclick = () => {
  try { localStorage.removeItem(STATE_KEY); } catch {}
  try { localStorage.removeItem(LANG_KEY); } catch {}
  state = createInitialState();
  choice = null;
  undoSnapshot = null;
  disarmReset();
  const banner = el('errorBanner');
  if (banner) banner.hidden = true;
  translate();
  showToast(dict().defaultsRestored);
};
