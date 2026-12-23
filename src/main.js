import { CHAR_ARCHETYPES, ZOMBIE_ARCHETYPES } from './characters.js';
import { PlushBiohazardGame } from './game.js';
import { MAP_HALF } from './map.js';
import { modelRegistry } from './modelLoader.js';

const $ = (id) => document.getElementById(id);

const minimapCanvas = $('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

const ui = {
  showMenu(show) {
    $('menu-overlay').classList.toggle('hidden', !show);
  },
  showPause(show) {
    $('pause-overlay').classList.toggle('hidden', !show);
  },
  showRoundEnd(show, data = null) {
    $('round-end-overlay').classList.toggle('hidden', !show);
    if (show && data) {
      $('end-badge').textContent = data.badge;
      $('end-title').textContent = data.title;
      $('end-desc').textContent = data.desc;
      $('end-kills').textContent = data.kills;
      $('end-damage').textContent = data.damage;
      $('end-infects').textContent = data.infects;
    }
  },
  showMatchHUD(show) {
    ['hud-top', 'hud-topleft', 'hud-bottom-left', 'hud-bottom-right', 'crosshair'].forEach((id) => {
      $(id).classList.toggle('hidden', !show);
    });
    if (!show) {
      $('action-prompt').classList.add('hidden');
      $('center-banner').classList.add('hidden');
      $('screen-vignette').className = '';
    }
  },
  setCamBadge(text) {
    $('hud-cam-badge').textContent = text;
  },
  clearKillfeed() {
    $('killfeed').innerHTML = '';
  },
  pushKillfeed(text, cls = '') {
    const feed = $('killfeed');
    const div = document.createElement('div');
    div.className = `kf-item ${cls}`;
    div.textContent = text;
    feed.prepend(div);
    while (feed.children.length > 5) {
      feed.lastElementChild.remove();
    }
    setTimeout(() => div.remove(), 6200);
  },
  updateMatchHUD({ phase, timer, humans, zombies, player, weaponDef, stats, entities, supplyCrates }) {
    $('hud-human-count').textContent = humans;
    $('hud-zombie-count').textContent = zombies;
    $('hud-phase-label').textContent = phase === 'PREP' ? '准备守点' : '生化激战';

    const t = Math.max(0, Math.ceil(timer));
    const mm = String(Math.floor(t / 60)).padStart(2, '0');
    const ss = String(t % 60).padStart(2, '0');
    $('hud-timer').textContent = `${mm}:${ss}`;

    // Role & status bars
    const roleBadge = $('hud-role-badge');
    const hpBar = $('hud-hp-bar');
    if (player.isZombie) {
      const zName = ZOMBIE_ARCHETYPES[player.zombieType]?.name || '毛绒幽灵';
      roleBadge.textContent = `👾 ${zName}`;
      roleBadge.className = 'role-badge role-zombie';
      hpBar.className = 'bar-fill hp-fill zombie-hp';
      $('hud-ap-label').textContent = '狂暴';
      const cdPct = player.frenzyActive
        ? (player.frenzyTimer / 5.5) * 100
        : Math.max(0, 100 - (player.frenzyCd / 15) * 100);
      $('hud-ap-bar').style.width = `${cdPct}%`;
      $('hud-ap-val').textContent = player.frenzyActive ? '狂暴' : player.frenzyCd > 0 ? `${Math.ceil(player.frenzyCd)}s` : '就绪';
    } else if (player.isHero) {
      roleBadge.textContent = '✨ 毛绒幽灵猎手';
      roleBadge.className = 'role-badge role-hero';
      hpBar.className = 'bar-fill hp-fill hero-hp';
      $('hud-ap-label').textContent = '圣甲';
      $('hud-ap-bar').style.width = `${(player.armor / player.maxArmor) * 100}%`;
      $('hud-ap-val').textContent = Math.ceil(player.armor);
    } else {
      roleBadge.textContent = `🧸 佣兵 · ${CHAR_ARCHETYPES[player.archetype]?.name || '玩偶'}`;
      roleBadge.className = 'role-badge role-human';
      hpBar.className = 'bar-fill hp-fill';
      $('hud-ap-label').textContent = '棉甲';
      $('hud-ap-bar').style.width = `${(player.armor / player.maxArmor) * 100}%`;
      $('hud-ap-val').textContent = Math.ceil(player.armor);
    }

    hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    $('hud-hp-val').textContent = Math.ceil(player.hp);

    const buffEl = $('hud-buff-badge');
    if (!player.isZombie && player.damageMult > 1.01) {
      buffEl.classList.remove('hidden');
      buffEl.textContent = `⚡ 士气 +${Math.round((player.damageMult - 1) * 100)}%`;
    } else {
      buffEl.classList.add('hidden');
    }

    $('hud-kills').textContent = stats.kills;
    $('hud-damage').textContent = stats.damage;
    $('hud-infects').textContent = stats.infects;

    // Weapon & ammo HUD
    if (weaponDef) {
      $('hud-weapon-title').textContent = weaponDef.name;
      $('hud-weapon-quote').textContent = weaponDef.quote;
      if (weaponDef.type === 'gun') {
        const a = player.ammo[weaponDef.id];
        $('hud-ammo-mag').textContent = a ? a.mag : 0;
        $('hud-ammo-reserve').textContent = a ? a.reserve : 0;
      } else if (weaponDef.type === 'grenade') {
        $('hud-ammo-mag').textContent = player.grenades;
        $('hud-ammo-reserve').textContent = 'G 投掷';
      } else {
        $('hud-ammo-mag').textContent = '∞';
        $('hud-ammo-reserve').textContent = '右键重击';
      }
    }

    // Reload prompt
    const reloadEl = $('reload-ring');
    if (player.reloadTimer > 0) {
      reloadEl.classList.remove('hidden');
      reloadEl.textContent = `换弹中 ${player.reloadTimer.toFixed(1)}s`;
    } else {
      reloadEl.classList.add('hidden');
    }

    // Action prompt: Hero Transform (E) or Zombie Frenzy (F)
    const promptEl = $('action-prompt');
    if (phase === 'PLAYING' && player.alive && !player.isZombie && !player.isHero && humans <= 3 && zombies > 0) {
      promptEl.classList.remove('hidden', 'zombie-skill');
      $('action-prompt-key').textContent = 'E';
      $('action-prompt-text').textContent = '按 E 变身【毛绒幽灵猎手】！';
    } else if (phase === 'PLAYING' && player.alive && player.isZombie && !player.frenzyActive && player.frenzyCd <= 0) {
      promptEl.classList.remove('hidden');
      promptEl.classList.add('zombie-skill');
      $('action-prompt-key').textContent = 'F';
      $('action-prompt-text').textContent = '按 F 开启【狂暴毛绒冲刺】！';
    } else {
      promptEl.classList.add('hidden');
    }

    // Render Minimap Radar
    drawMinimap(player, entities, supplyCrates);
  },
};

function drawMinimap(player, entities, supplyCrates) {
  const ctx = minimapCtx;
  const W = minimapCanvas.width;
  const H = minimapCanvas.height;
  const toMap = (v) => ((v + MAP_HALF) / (MAP_HALF * 2)) * W;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#252a2e';
  ctx.fillRect(0, 0, W, H);

  // Pool landmark
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(toMap(-7.4), toMap(-7.4), toMap(7.4) - toMap(-7.4), toMap(7.4) - toMap(-7.4));

  // Stronghold pads (Slide Tower, Balcony, Gazebo, South Bar)
  ctx.fillStyle = 'rgba(244, 210, 165, 0.25)';
  ctx.fillRect(toMap(-6.5), toMap(-26.5), toMap(6.5) - toMap(-6.5), toMap(-20.2) - toMap(-26.5));
  ctx.fillRect(toMap(19), toMap(-10), toMap(28) - toMap(19), toMap(10) - toMap(-10));
  ctx.fillRect(toMap(-25), toMap(5), toMap(-17) - toMap(-25), toMap(13) - toMap(5));
  ctx.fillRect(toMap(-7), toMap(21.4), toMap(4) - toMap(-7), toMap(26.6) - toMap(21.4));

  // Supply crates
  for (const s of supplyCrates) {
    if (s.collected) continue;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(toMap(s.pos.x) - 3, toMap(s.pos.z) - 3, 6, 6);
  }

  // Entities
  for (const e of entities) {
    if (!e.alive || e.isPlayer) continue;
    const x = toMap(e.pos.x);
    const y = toMap(e.pos.z);
    ctx.fillStyle = e.isZombie ? '#a3e635' : e.isHero ? '#facc15' : '#7dd3fc';
    ctx.beginPath();
    ctx.arc(x, y, e.isZombie && e.zombieType === 'mother' ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player arrow
  const px = toMap(player.pos.x);
  const py = toMap(player.pos.z);
  const fx = -Math.sin(player.yaw);
  const fz = -Math.cos(player.yaw);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + fx * 13, py + fz * 13);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(px, py, 4.3, 0, Math.PI * 2);
  ctx.fill();
}

// Prevent duplicate RAF loops during Vite HMR hot reloads
if (window.__plushGame) {
  window.__plushGame.dispose();
}
const game = new PlushBiohazardGame($('game-canvas'), ui);
if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}

// Lobby Picker Wiring
function wirePicker(containerId, attr, onSelect) {
  const container = $(containerId);
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.pick-card');
    if (!btn) return;
    container.querySelectorAll('.pick-card').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    onSelect(btn.dataset[attr]);
  });
}

let toastTimer = null;
function showToast(msg, duration = 3200) {
  const el = $('toast-pill');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
}

function syncGlbResetButton() {
  const btn = $('btn-reset-glb');
  if (!btn) return;
  btn.classList.toggle('hidden', !modelRegistry.has(game.config.character));
}

wirePicker('char-picker', 'char', (charId) => {
  game.config.character = charId;
  game.updateLobbySelection();
  syncGlbResetButton();
  // Auto-highlight that character's signature melee weapon from the reference photo!
  const defMelee = CHAR_ARCHETYPES[charId]?.defaultMelee;
  if (defMelee) {
    game.config.melee = defMelee;
    $('melee-picker')
      .querySelectorAll('.pick-card')
      .forEach((b) => b.classList.toggle('active', b.dataset.melee === defMelee));
  }
});

wirePicker('primary-picker', 'primary', (wId) => {
  game.config.primary = wId;
});

wirePicker('melee-picker', 'melee', (mId) => {
  game.config.melee = mId;
});

// Live Fur Shader & Post-Processing Quality toggles
$('opt-fur').addEventListener('change', (e) => {
  game.setFurEnabled(e.target.checked);
  showToast(e.target.checked ? '✨ 已开启 Shell Fur 多层绒毛 Shader' : '已关闭绒毛 Shader（对比原模型）', 1800);
});

$('opt-postfx').addEventListener('change', (e) => {
  game.setPostFXQuality(e.target.checked);
  showToast(e.target.checked ? '📷 已开启微距景深 DoF 与暖阳柔光 Bloom' : '已关闭景深与柔光后处理', 1800);
});

// Live .glb Model Import (File Picker + Drag & Drop!)
async function handleGlbFileImport(file) {
  if (!file) return;
  const charId = game.config.character;
  const charName = CHAR_ARCHETYPES[charId]?.name || charId;
  showToast(`⏳ 正在加载 ${file.name} 并生成绒毛壳层...`, 6000);
  try {
    await modelRegistry.loadFromFile(charId, file);
    syncGlbResetButton();
    showToast(`✅ 已将【${charName}】替换为 ${file.name}（已自动套用绒毛 Shader）！`, 4200);
  } catch (err) {
    console.error(err);
    showToast(`❌ 模型加载失败：请确认是有效的 .glb / .gltf 文件`, 4000);
  }
}

$('btn-import-glb').addEventListener('click', () => $('glb-file-input').click());
$('glb-file-input').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  handleGlbFileImport(file);
});

$('btn-reset-glb').addEventListener('click', () => {
  const charId = game.config.character;
  modelRegistry.clearCustomModel(charId);
  syncGlbResetButton();
  showToast(`↺ 已还原【${CHAR_ARCHETYPES[charId]?.name}】为内置毛绒玩偶`, 2200);
});

modelRegistry.onChange(() => syncGlbResetButton());

// Full-window drag & drop .glb support in Lobby!
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (game.phase !== 'MENU') return;
  e.preventDefault();
  dragDepth++;
  $('glb-drop-overlay')?.classList.remove('hidden');
});
window.addEventListener('dragover', (e) => {
  if (game.phase !== 'MENU') return;
  e.preventDefault();
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) $('glb-drop-overlay')?.classList.add('hidden');
});
window.addEventListener('drop', (e) => {
  dragDepth = 0;
  $('glb-drop-overlay')?.classList.add('hidden');
  if (game.phase !== 'MENU') return;
  e.preventDefault();
  const file = Array.from(e.dataTransfer?.files || []).find((f) => /\.(glb|gltf)$/i.test(f.name));
  if (file) {
    handleGlbFileImport(file);
  }
});

$('btn-start').addEventListener('click', () => {
  game.config.thirdPerson = $('opt-thirdperson').checked;
  game.config.startAsZombie = $('opt-start-zombie').checked;
  game.startMatch();
});

$('btn-resume').addEventListener('click', () => game.resumeGame());
$('btn-restart').addEventListener('click', () => game.startMatch());
$('btn-back-menu').addEventListener('click', () => game.returnToMenu());
$('btn-next-round').addEventListener('click', () => game.startMatch());
$('btn-end-menu').addEventListener('click', () => game.returnToMenu());

// Expose game & modelRegistry for debugging/inspection
window.__plushGame = game;
window.__plushModels = modelRegistry;
