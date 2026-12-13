import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';

import { getSetting } from '@/db/db';

// Beeps and the voice play over the user's music instead of stopping it.
let ready = false;
let tick: ReturnType<typeof createAudioPlayer> | null = null;
let go: ReturnType<typeof createAudioPlayer> | null = null;

function init() {
  if (ready) return;
  ready = true;
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  tick = createAudioPlayer(require('../../assets/sounds/tick.wav'));
  go = createAudioPlayer(require('../../assets/sounds/go.wav'));
}

export function beep(kind: 'tick' | 'go') {
  if (!getSetting('beeps', true)) return;
  init();
  const p = kind === 'tick' ? tick : go;
  if (!p) return;
  p.seekTo(0).catch(() => {});
  p.play();
}

export function buzz() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function voiceOn() {
  return getSetting('voice', true);
}

/** Speaks only when the voice coach is on (unless `force`, for buttons the user pressed). */
export function say(text: string, language: string, opts: { force?: boolean; onDone?: () => void } = {}) {
  if (!opts.force && !voiceOn()) return;
  init();
  Speech.speak(text, { language, rate: 1.0, onDone: opts.onDone, onStopped: opts.onDone });
}

export function hush() {
  Speech.stop().catch(() => {});
}

// ---------- Rest timer ----------
// Lives outside the screens so it keeps counting (and beeping) while the user looks at an
// exercise page in the middle of a rest.

export type Rest = { endsAt: number; total: number; label: string; speech: string; ten: string; lang: string };
let rest: Rest | null = null;
let now = Date.now();
let timer: ReturnType<typeof setInterval> | null = null;
let announced = -1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function loop() {
  now = Date.now();
  if (!rest) return stopLoop();
  const left = Math.ceil((rest.endsAt - now) / 1000);
  if (left !== announced) {
    announced = left;
    if (left === 10 && rest.total > 20) say(rest.ten, rest.lang);
    if (left >= 1 && left <= 3) beep('tick');
    if (left <= 0) {
      beep('go');
      buzz();
      if (rest.speech) say(rest.speech, rest.lang);
      rest = null;
      stopLoop();
    }
  }
  emit();
}
function stopLoop() {
  if (timer) clearInterval(timer);
  timer = null;
}

/** `speech` is said when the rest ends, `ten` with 10 seconds left; `lang` is the voice (en-US, fr-FR). */
export function startRest(seconds: number, label: string, speech: string, ten: string, lang: string) {
  rest = { endsAt: Date.now() + seconds * 1000, total: seconds, label, speech, ten, lang };
  announced = -1;
  if (!timer) timer = setInterval(loop, 200);
  loop();
}
export function adjustRest(delta: number) {
  if (!rest) return;
  const endsAt = Math.max(Date.now() + 1000, rest.endsAt + delta * 1000);
  rest = { ...rest, endsAt, total: Math.max(rest.total + delta, 1) };
  loop();
}
export function skipRest() {
  rest = null;
  stopLoop();
  emit();
}

let snapshot: { rest: Rest | null; left: number } = { rest: null, left: 0 };
function getSnapshot() {
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  if (snapshot.rest !== rest || snapshot.left !== left) snapshot = { rest, left };
  return snapshot;
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function useRest() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

// ---------- Warm-up and cool-down ----------
// A timed list of moves: a "get ready" countdown before each one, then the move. Moves done on
// both sides run twice as long, with "switch sides" halfway. Lives outside the screens, like the rest.

export type RoutineMove = { id: string; seconds: number; sides: boolean; intro: string };
export type RoutineWords = { go: string; switchSides: string; done: string; lang: string };
export type RoutineRun = {
  /** Which workout and which routine ("12:warmup"). */
  key: string;
  moves: RoutineMove[];
  index: number;
  phase: 'ready' | 'work' | 'done';
  endsAt: number;
  /** Seconds in this phase. */
  total: number;
  /** Milliseconds left, while paused. */
  pausedLeft: number | null;
};

let run: RoutineRun | null = null;
let runWords: RoutineWords = { go: '', switchSides: '', done: '', lang: 'en-US' };
let readyS = 10;
let runTimer: ReturnType<typeof setInterval> | null = null;
let runAnnounced = -1;
const runListeners = new Set<() => void>();
const runEmit = () => runListeners.forEach((l) => l());

function runPhase(phase: 'ready' | 'work', index: number) {
  if (!run) return;
  const m = run.moves[index];
  const total = phase === 'ready' ? readyS : m.sides ? m.seconds * 2 : m.seconds;
  now = Date.now();
  run = { ...run, index, phase, total, endsAt: now + total * 1000, pausedLeft: null };
  runAnnounced = -1;
  if (phase === 'ready') say(m.intro, runWords.lang);
  else say(runWords.go, runWords.lang);
  if (!runTimer) runTimer = setInterval(runLoop, 200);
}

function runNext() {
  if (!run) return;
  beep('go');
  if (run.phase === 'ready') return runPhase('work', run.index);
  buzz();
  if (run.index + 1 < run.moves.length) return runPhase('ready', run.index + 1);
  run = { ...run, phase: 'done', pausedLeft: null };
  stopRunLoop();
  say(runWords.done, runWords.lang);
}

function runLoop() {
  now = Date.now();
  if (!run || run.phase === 'done' || run.pausedLeft != null) return stopRunLoop();
  const left = Math.ceil((run.endsAt - now) / 1000);
  if (left !== runAnnounced) {
    runAnnounced = left;
    const m = run.moves[run.index];
    const half = run.phase === 'work' && m.sides ? left - m.seconds : -1;
    if ((left >= 1 && left <= 3) || (half >= 1 && half <= 3)) beep('tick');
    if (half === 0) {
      beep('go');
      buzz();
      say(runWords.switchSides, runWords.lang);
    }
    if (left <= 0) runNext();
  }
  runEmit();
}
function stopRunLoop() {
  if (runTimer) clearInterval(runTimer);
  runTimer = null;
}

/** Starts with the "get ready" countdown of the first move. */
export function startRoutine(key: string, moves: RoutineMove[], words: RoutineWords, ready: number) {
  if (!moves.length) return;
  skipRest();
  runWords = words;
  readyS = ready;
  run = { key, moves, index: 0, phase: 'ready', endsAt: 0, total: 0, pausedLeft: null };
  runPhase('ready', 0);
  runEmit();
}
export function pauseRoutine() {
  if (!run || run.phase === 'done' || run.pausedLeft != null) return;
  run = { ...run, pausedLeft: Math.max(0, run.endsAt - Date.now()) };
  stopRunLoop();
  hush();
  runEmit();
}
export function resumeRoutine() {
  if (!run || run.pausedLeft == null) return;
  now = Date.now();
  run = { ...run, endsAt: now + run.pausedLeft, pausedLeft: null };
  if (!runTimer) runTimer = setInterval(runLoop, 200);
  runEmit();
}
/** "Start now" while getting ready, "Next move" during a move. */
export function nextInRoutine() {
  if (!run || run.phase === 'done') return;
  hush();
  runNext();
  runEmit();
}
export function stopRoutine() {
  if (!run) return;
  run = null;
  stopRunLoop();
  runEmit();
}

let runSnapshot: { run: RoutineRun | null; left: number } = { run: null, left: 0 };
function getRunSnapshot() {
  const ms = run ? (run.pausedLeft ?? run.endsAt - now) : 0;
  const left = run && run.phase !== 'done' ? Math.max(0, Math.ceil(ms / 1000)) : 0;
  if (runSnapshot.run !== run || runSnapshot.left !== left) runSnapshot = { run, left };
  return runSnapshot;
}
function subscribeRun(l: () => void) {
  runListeners.add(l);
  return () => runListeners.delete(l);
}
export function useRoutine() {
  return useSyncExternalStore(subscribeRun, getRunSnapshot);
}
/** Only the key of the running routine: doesn't re-render on every tick of the timer. */
export function useRoutineKey() {
  return useSyncExternalStore(subscribeRun, () => run?.key ?? null);
}

// ---------- Rep counter ("Count my reps") ----------

export type Phase = 0 | 1 | 2;
export type CountState = { running: boolean; rep: number; phase: Phase; phaseStart: number; phaseMs: number };
let count: CountState = { running: false, rep: 0, phase: 0, phaseStart: 0, phaseMs: 0 };
let countTimer: ReturnType<typeof setTimeout> | null = null;
const countListeners = new Set<() => void>();
const countEmit = () => countListeners.forEach((l) => l());

/**
 * Paces the reps: concentric 1 s, hold 1 s, back 2.5 s; or for "lower first" moves
 * down 2.5 s, pause 0.5 s, up 1 s. Says the rep number and "slow" for the way back.
 */
export function startCount(
  total: number,
  lowerFirst: boolean,
  words: { slow: string; down: string; done: string; lang: string },
) {
  stopCount();
  const durations = lowerFirst ? [2500, 500, 1000] : [1000, 1000, 2500];
  let rep = 1;
  let phase: Phase = 0;
  const step = () => {
    const ms = durations[phase];
    count = { running: true, rep, phase, phaseStart: Date.now(), phaseMs: ms };
    countEmit();
    if (lowerFirst) {
      if (phase === 0) say(words.down, words.lang, { force: true });
      if (phase === 2) say(`${rep}`, words.lang, { force: true });
    } else {
      if (phase === 0) say(`${rep}`, words.lang, { force: true });
      if (phase === 2) say(words.slow, words.lang, { force: true });
    }
    countTimer = setTimeout(() => {
      if (phase < 2) {
        phase = (phase + 1) as Phase;
        step();
      } else if (rep < total) {
        rep++;
        phase = 0;
        step();
      } else {
        count = { running: false, rep, phase: 2, phaseStart: 0, phaseMs: 0 };
        countEmit();
        beep('go');
        say(words.done, words.lang, { force: true });
      }
    }, ms);
  };
  step();
}
export function stopCount() {
  if (countTimer) clearTimeout(countTimer);
  countTimer = null;
  if (count.running) {
    count = { ...count, running: false };
    countEmit();
  }
}
export function useCount() {
  return useSyncExternalStore(
    (l) => {
      countListeners.add(l);
      return () => countListeners.delete(l);
    },
    () => count,
  );
}
