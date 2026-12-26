<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { PET_STATES, type PetState } from './petConfig';

interface FxParticle {
  id: number;
  text: string;
  left: number;
  bottom: number;
  tx: number;
  rot: number;
  rage: boolean;
}

const appWindow = getCurrentWindow();

const currentState = ref<PetState>('main');
const bubbleText = ref('');
const affection = ref(50);
const showMenu = ref(false);
const soundEnabled = ref(true);
const alwaysOnTop = ref(true);
const typingStep = ref(0);
const isRageTyping = ref(false);
const isBlinking = ref(false);
const particles = ref<FxParticle[]>([]);

const spriteBoxRef = ref<HTMLElement | null>(null);
const irisOffsetL = ref({ x: 0, y: 0 });
const irisOffsetR = ref({ x: 0, y: 0 });

const stateMeta = computed(() => PET_STATES[currentState.value]);

const activeSpriteSrc = computed(() => {
  if (currentState.value === 'typing') {
    if (typingStep.value === 1) return '/pet/typing_left_mask.png';
    if (typingStep.value === 2) return '/pet/typing_right_mask.png';
    return '/pet/typing_mask.png';
  }
  return stateMeta.value.maskImage ?? stateMeta.value.image;
});

let winPos = { x: 0, y: 0 };
let scaleFactor = 1;
let targetMouse = { x: 130, y: 140 };
let curN = { x: 0, y: 0 };
let rafId: number | null = null;
let blinkTimer: number | null = null;
let particleSeq = 0;

let bubbleTimer: number | null = null;
let revertTimer: number | null = null;
let typingTimer: number | null = null;
let idleTimer: number | null = null;
let napTimer: number | null = null;
let moveEndTimer: number | null = null;
let clickTimestamps: number[] = [];
let keyTimestamps: number[] = [];
const unlisteners: UnlistenFn[] = [];

let audioCtx: AudioContext | null = null;
function playTone(type: 'key' | 'purr' | 'angry' | 'happy') {
  if (!soundEnabled.value) return;
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === 'key') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 180, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'purr') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.14);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'happy') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.08);
      osc.frequency.setValueAtTime(784, now + 0.16);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.29);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.15);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  } catch {
    // ignore
  }
}

function spawnParticle(isLeft: boolean, rage: boolean) {
  const texts = rage ? ['💢', '⚡', 'CLACK!', 'RAGE!', 'TAP!'] : ['TAP!', 'CLACK!', '✦', '💢'];
  const id = ++particleSeq;
  particles.value.push({
    id,
    text: texts[Math.floor(Math.random() * texts.length)],
    left: (isLeft ? 42 : 112) + (Math.random() * 16 - 8),
    bottom: 36 + Math.random() * 12,
    tx: Math.round(Math.random() * 30 - 15),
    rot: Math.round(Math.random() * 24 - 12),
    rage,
  });
  window.setTimeout(() => {
    particles.value = particles.value.filter((p) => p.id !== id);
  }, 660);
}

async function syncWindowGeometry() {
  scaleFactor = await appWindow.scaleFactor();
  const pos = await appWindow.outerPosition();
  winPos = { x: pos.x / scaleFactor, y: pos.y / scaleFactor };
}

function animateEyes() {
  const eyes = stateMeta.value.eyes;
  if (eyes && spriteBoxRef.value) {
    const rect = spriteBoxRef.value.getBoundingClientRect();
    const eyeCenterX = rect.left + rect.width * ((eyes[0].cx + eyes[1].cx) / 200);
    const eyeCenterY = rect.top + rect.height * ((eyes[0].cy + eyes[1].cy) / 200);

    const vx = targetMouse.x - eyeCenterX;
    const vy = targetMouse.y - eyeCenterY;
    const dist = Math.hypot(vx, vy);
    const strength = Math.min(1, dist / 260);
    const tNx = dist > 1 ? (vx / dist) * strength : 0;
    const tNy = dist > 1 ? (vy / dist) * strength : 0;

    curN.x += (tNx - curN.x) * 0.22;
    curN.y += (tNy - curN.y) * 0.22;

    irisOffsetL.value = {
      x: curN.x * (eyes[0].maxDx / 100) * rect.width,
      y: curN.y * (eyes[0].maxDy / 100) * rect.height,
    };
    irisOffsetR.value = {
      x: curN.x * (eyes[1].maxDx / 100) * rect.width,
      y: curN.y * (eyes[1].maxDy / 100) * rect.height,
    };
  }
  rafId = requestAnimationFrame(animateEyes);
}

function scheduleBlink() {
  blinkTimer = window.setTimeout(() => {
    if (stateMeta.value.eyes) {
      isBlinking.value = true;
      window.setTimeout(() => {
        isBlinking.value = false;
      }, 120);
    }
    scheduleBlink();
  }, 3200 + Math.random() * 2800);
}

function pickLine(state: PetState): string {
  const list = PET_STATES[state].lines;
  return list[Math.floor(Math.random() * list.length)];
}

function showBubble(text: string, duration = 2200) {
  bubbleText.value = text;
  if (bubbleTimer) clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => {
    bubbleText.value = '';
  }, duration);
}

function resetInactivityTimers() {
  if (idleTimer) clearTimeout(idleTimer);
  if (napTimer) clearTimeout(napTimer);

  idleTimer = window.setTimeout(() => {
    if (currentState.value === 'main') currentState.value = 'idle';
  }, 30_000);

  napTimer = window.setTimeout(() => {
    if (currentState.value !== 'dragged' && currentState.value !== 'typing') {
      currentState.value = 'nap';
      showBubble(pickLine('nap'), 3000);
    }
  }, 180_000);
}

function triggerTempState(state: PetState, duration = 2600, silent = false) {
  if (revertTimer) clearTimeout(revertTimer);
  currentState.value = state;
  if (!silent) showBubble(pickLine(state), duration);
  resetInactivityTimers();

  if (state !== 'nap' && state !== 'idle' && state !== 'main') {
    revertTimer = window.setTimeout(() => {
      if (currentState.value === state) currentState.value = 'main';
    }, duration);
  }
}

function feedTreats() {
  showMenu.value = false;
  affection.value = Math.min(100, affection.value + 15);
  playTone('happy');
  triggerTempState('treats', 3200);
}

function goNap() {
  showMenu.value = false;
  currentState.value = 'nap';
  showBubble(pickLine('nap'), 3000);
}

async function toggleAlwaysOnTop() {
  alwaysOnTop.value = !alwaysOnTop.value;
  await appWindow.setAlwaysOnTop(alwaysOnTop.value);
  showMenu.value = false;
  showBubble(alwaysOnTop.value ? 'Pinned on top!' : 'Unpinned', 1600);
}

function handleMouseDown(e: MouseEvent) {
  if (e.button === 2) return;
  showMenu.value = false;

  const startX = e.screenX;
  const startY = e.screenY;
  const targetRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const relY = (e.clientY - targetRect.top) / targetRect.height;

  const onMouseMove = async (moveEvent: MouseEvent) => {
    const dx = Math.abs(moveEvent.screenX - startX);
    const dy = Math.abs(moveEvent.screenY - startY);
    if (dx > 5 || dy > 5) {
      cleanup();
      if (revertTimer) clearTimeout(revertTimer);
      currentState.value = 'dragged';
      playTone('angry');
      showBubble(pickLine('dragged'), 2000);
      await appWindow.startDragging();
      await syncWindowGeometry();
      if (moveEndTimer) clearTimeout(moveEndTimer);
      moveEndTimer = window.setTimeout(() => {
        if (currentState.value === 'dragged') currentState.value = 'main';
      }, 400);
    }
  };

  const onMouseUp = () => {
    cleanup();
    handlePetClick(relY);
  };

  const cleanup = () => {
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}

function handlePetClick(relY: number) {
  const now = Date.now();
  clickTimestamps = clickTimestamps.filter((t) => now - t < 2000);
  clickTimestamps.push(now);

  if (clickTimestamps.length >= 3) {
    clickTimestamps = [];
    affection.value = Math.max(0, affection.value - 10);
    playTone('angry');
    triggerTempState('furious', 2500);
    return;
  }

  if (relY < 0.58) {
    affection.value = Math.min(100, affection.value + 5);
    playTone('purr');
    triggerTempState('petting', 2600);
    return;
  }

  if (affection.value >= 60) {
    playTone('happy');
    triggerTempState('belly', 2800);
  } else {
    playTone('angry');
    triggerTempState('furious', 2200, true);
    showBubble('Hands off! Treats first!', 2400);
  }
}

onMounted(async () => {
  await syncWindowGeometry();

  // 预加载全部立绘与眼球切片
  const preloadUrls = [
    ...Object.values(PET_STATES).flatMap((m) =>
      [m.image, m.maskImage, m.irisL, m.irisR].filter(Boolean) as string[]
    ),
    '/pet/typing_left_mask.png',
    '/pet/typing_right_mask.png',
  ];
  preloadUrls.forEach((src) => {
    const img = new Image();
    img.src = src;
  });

  rafId = requestAnimationFrame(animateEyes);
  scheduleBlink();
  resetInactivityTimers();
  showBubble('Hmph. Watching you now.', 2600);

  unlisteners.push(
    await appWindow.onMoved(async () => {
      await syncWindowGeometry();
      if (currentState.value === 'dragged') {
        if (moveEndTimer) clearTimeout(moveEndTimer);
        moveEndTimer = window.setTimeout(() => {
          if (currentState.value === 'dragged') {
            currentState.value = 'main';
            resetInactivityTimers();
          }
        }, 350);
      }
    })
  );

  // 全局鼠标坐标 -> 驱动原画蓝紫眼眸实时追踪光标
  unlisteners.push(
    await listen<{ x: number; y: number }>('global-mouse', ({ payload }) => {
      const isWin = navigator.userAgent.includes('Windows');
      const gx = isWin ? payload.x / scaleFactor : payload.x;
      const gy = isWin ? payload.y / scaleFactor : payload.y;
      targetMouse = { x: gx - winPos.x, y: gy - winPos.y };
    })
  );

  // 全局按键 -> 左右爪交替暴躁狂敲键盘 + 飞溅火花 + 暴走模式
  unlisteners.push(
    await listen('pet-typing', () => {
      if (currentState.value === 'dragged') return;

      const now = Date.now();
      keyTimestamps = keyTimestamps.filter((t) => now - t < 1000);
      keyTimestamps.push(now);
      const rage = keyTimestamps.length >= 5;
      isRageTyping.value = rage;

      const isNewTyping = currentState.value !== 'typing';
      currentState.value = 'typing';
      typingStep.value = (typingStep.value % 2) + 1;
      playTone('key');
      spawnParticle(typingStep.value === 1, rage);

      if (isNewTyping) {
        showBubble(rage ? 'Keyboard is smoking!!' : pickLine('typing'), 1800);
      }

      resetInactivityTimers();
      if (typingTimer) clearTimeout(typingTimer);
      typingTimer = window.setTimeout(() => {
        isRageTyping.value = false;
        if (currentState.value === 'typing') {
          currentState.value = 'main';
          typingStep.value = 0;
        }
      }, 1400);
    })
  );

  unlisteners.push(
    await listen<string>('pet-action', (event) => {
      if (event.payload === 'treats') feedTreats();
      if (event.payload === 'nap') goNap();
    })
  );
});

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId);
  if (blinkTimer) clearTimeout(blinkTimer);
  unlisteners.forEach((fn) => fn());
  [bubbleTimer, revertTimer, typingTimer, idleTimer, napTimer, moveEndTimer].forEach(
    (t) => t && clearTimeout(t)
  );
});
</script>

<template>
  <div
    class="pet-stage"
    @mousedown="handleMouseDown"
    @contextmenu.prevent="showMenu = !showMenu"
  >
    <Transition name="pop">
      <div v-if="bubbleText" class="speech-bubble">
        {{ bubbleText }}
      </div>
    </Transition>

    <!-- 打字飞溅漫画特效 -->
    <div
      v-for="p in particles"
      :key="p.id"
      class="fx-particle"
      :style="{
        left: p.left + 'px',
        bottom: p.bottom + 'px',
        color: p.rage ? '#dc2626' : '#ea580c',
        '--tx': p.tx + 'px',
        '--rot': p.rot + 'deg',
      }"
    >
      {{ p.text }}
    </div>

    <!-- 暴躁布偶分层立绘容器（眼白 + 动态眼珠 + 眨眼 + 原画遮罩） -->
    <div
      ref="spriteBoxRef"
      :class="[
        'sprite-box',
        stateMeta.animClass,
        currentState === 'typing' && typingStep === 1 ? (isRageTyping ? 'key-rage-left rage-glow' : 'key-left') : '',
        currentState === 'typing' && typingStep === 2 ? (isRageTyping ? 'key-rage-right rage-glow' : 'key-right') : '',
      ]"
    >
      <div v-if="stateMeta.eyes" class="eye-layer">
        <div
          class="sclera"
          :style="{
            left: stateMeta.eyes[0].sx + '%',
            top: stateMeta.eyes[0].sy + '%',
            width: stateMeta.eyes[0].sw + '%',
            height: stateMeta.eyes[0].sh + '%',
          }"
        />
        <div
          class="sclera"
          :style="{
            left: stateMeta.eyes[1].sx + '%',
            top: stateMeta.eyes[1].sy + '%',
            width: stateMeta.eyes[1].sw + '%',
            height: stateMeta.eyes[1].sh + '%',
          }"
        />
        <img
          :src="stateMeta.irisL"
          class="iris"
          draggable="false"
          :style="{
            left: stateMeta.eyes[0].left + '%',
            top: stateMeta.eyes[0].top + '%',
            width: stateMeta.eyes[0].w + '%',
            height: stateMeta.eyes[0].h + '%',
            transform: `translate3d(${irisOffsetL.x.toFixed(2)}px, ${irisOffsetL.y.toFixed(2)}px, 0)`,
          }"
        />
        <img
          :src="stateMeta.irisR"
          class="iris"
          draggable="false"
          :style="{
            left: stateMeta.eyes[1].left + '%',
            top: stateMeta.eyes[1].top + '%',
            width: stateMeta.eyes[1].w + '%',
            height: stateMeta.eyes[1].h + '%',
            transform: `translate3d(${irisOffsetR.x.toFixed(2)}px, ${irisOffsetR.y.toFixed(2)}px, 0)`,
          }"
        />
        <div
          :class="['eyelid-blink', { closed: isBlinking }]"
          :style="{
            left: stateMeta.eyes[0].sx + '%',
            top: stateMeta.eyes[0].sy + '%',
            width: stateMeta.eyes[0].sw + '%',
            height: stateMeta.eyes[0].sh + '%',
          }"
        />
        <div
          :class="['eyelid-blink', { closed: isBlinking }]"
          :style="{
            left: stateMeta.eyes[1].sx + '%',
            top: stateMeta.eyes[1].sy + '%',
            width: stateMeta.eyes[1].sw + '%',
            height: stateMeta.eyes[1].sh + '%',
          }"
        />
      </div>

      <img :src="activeSpriteSrc" class="pet-sprite" draggable="false" alt="Grumpy Ragdoll" />
    </div>

    <Transition name="pop">
      <div v-if="showMenu" class="context-menu" @mousedown.stop>
        <div class="menu-header">Affection {{ affection }}%</div>
        <button @click="feedTreats">🐟 Feed Treats</button>
        <button @click="goNap">💤 Nap Time</button>
        <button @click="soundEnabled = !soundEnabled">
          {{ soundEnabled ? '🔊 Mute Sound' : '🔇 Unmute' }}
        </button>
        <button @click="toggleAlwaysOnTop">
          {{ alwaysOnTop ? '📌 Unpin Top' : '📌 Pin on Top' }}
        </button>
        <button @click="showMenu = false">✕ Close</button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.pet-stage {
  position: relative;
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 8px;
  box-sizing: border-box;
  cursor: grab;
}

.pet-stage:active {
  cursor: grabbing;
}

.sprite-box {
  position: relative;
  width: 150px;
  height: 150px;
  pointer-events: none;
  filter: drop-shadow(0 6px 10px rgba(60, 40, 28, 0.2));
  transform-origin: center bottom;
  transition: transform 0.05s ease;
}

.sprite-box.rage-glow {
  filter: drop-shadow(0 0 10px rgba(239, 68, 68, 0.55)) drop-shadow(0 6px 10px rgba(60, 40, 28, 0.2));
}

.eye-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.sclera {
  position: absolute;
  background: radial-gradient(circle at 50% 60%, #ffffff 60%, #e4edf8 100%);
  border-radius: 50%;
}

.iris {
  position: absolute;
  pointer-events: none;
  will-change: transform;
}

.eyelid-blink {
  position: absolute;
  background: #e5d8ca;
  border-radius: 50%;
  transform-origin: center top;
  transform: scaleY(0);
  transition: transform 0.06s ease;
}

.eyelid-blink.closed {
  transform: scaleY(1);
}

.pet-sprite {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}

.speech-bubble {
  position: absolute;
  top: 6px;
  left: 50%;
  transform: translateX(-50%);
  max-width: 168px;
  padding: 4px 10px;
  border-radius: 14px;
  background: rgba(45, 38, 34, 0.92);
  color: #fffaf5;
  font-size: 11px;
  font-weight: 500;
  text-align: center;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  white-space: nowrap;
  z-index: 20;
}

.fx-particle {
  position: absolute;
  font-size: 13px;
  font-weight: 800;
  text-shadow: 0 1px 0 #fff, 0 -1px 0 #fff, 1px 0 0 #fff, -1px 0 0 #fff;
  pointer-events: none;
  z-index: 30;
  animation: floatUp 0.65s ease-out forwards;
}

@keyframes floatUp {
  0% { opacity: 1; transform: translate(0, 0) scale(0.75) rotate(var(--rot)); }
  40% { opacity: 1; transform: translate(var(--tx), -20px) scale(1.15) rotate(var(--rot)); }
  100% { opacity: 0; transform: translate(var(--tx), -44px) scale(0.95) rotate(var(--rot)); }
}

.context-menu {
  position: absolute;
  right: 8px;
  bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px;
  border-radius: 12px;
  background: rgba(255, 250, 244, 0.97);
  border: 1px solid #e6d5c3;
  box-shadow: 0 8px 20px rgba(74, 53, 37, 0.22);
  z-index: 40;
}

.menu-header {
  font-size: 11px;
  font-weight: 600;
  color: #8c6d53;
  text-align: center;
  padding-bottom: 4px;
  margin-bottom: 2px;
  border-bottom: 1px dashed #e6d5c3;
}

.context-menu button {
  border: none;
  background: transparent;
  color: #4a3525;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
}

.context-menu button:hover {
  background: #f5e6d8;
}

.anim-breathe { animation: breathe 3s ease-in-out infinite; }
.anim-nap { animation: breathe 4.5s ease-in-out infinite; }
.anim-swing { transform-origin: center top; animation: swing 0.55s ease-in-out infinite alternate; }
.anim-shake { animation: shake 0.24s linear infinite; }
.anim-purr { animation: purr 1.2s ease-in-out infinite; }
.anim-bounce { animation: bounce 0.6s ease-in-out infinite; }
.anim-typing { transform: scale(1, 1); }

.key-left { transform: scale(1.03, 0.96) translateY(3px) rotate(-1.6deg); }
.key-right { transform: scale(1.03, 0.96) translateY(3px) rotate(1.6deg); }
.key-rage-left { transform: scale(1.06, 0.92) translate(-2px, 4px) rotate(-2.8deg); }
.key-rage-right { transform: scale(1.06, 0.92) translate(2px, 4px) rotate(2.8deg); }

@keyframes breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.018, 0.985); } }
@keyframes swing { 0% { transform: rotate(-7deg); } 100% { transform: rotate(7deg); } }
@keyframes shake {
  0%, 100% { transform: translate(0, 0) rotate(0deg); }
  25% { transform: translate(-3px, 1px) rotate(-2deg); }
  75% { transform: translate(3px, -1px) rotate(2deg); }
}
@keyframes purr { 0%, 100% { transform: scale(1, 1) rotate(0deg); } 50% { transform: scale(1.03, 0.97) rotate(1.5deg); } }
@keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }

.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}
</style>
