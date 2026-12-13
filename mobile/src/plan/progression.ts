// Double progression (CLAUDE.md): top of the rep range on every set -> +2.5 kg next time.
// No improvement for 3 workouts in a row -> drop 10% and build back up.

export const STEP_KG = 2.5;

export type Reason = 'up' | 'same' | 'deload' | 'new';
export type ExerciseState = {
  kg: number;
  stalls: number;
  bestReps: number;
  lastReps: number[];
  reason: Reason;
};

export type DoneSet = { kg: number; reps: number };

export function roundTo(kg: number, step = STEP_KG) {
  return Math.max(0, Math.round(kg / step) * step);
}

/** The working weight of a session: the heaviest weight used. */
export function workingKg(sets: DoneSet[]) {
  return sets.reduce((m, s) => Math.max(m, s.kg), 0);
}

/**
 * What to lift next time, after a session of this exercise.
 * `prev` is the state before the session (undefined the first time).
 */
export function nextState(
  prev: ExerciseState | undefined,
  sets: DoneSet[],
  target: { sets: number; repsMax: number },
): ExerciseState | undefined {
  if (!sets.length) return prev;
  const kg = workingKg(sets);
  const atWorking = sets.filter((s) => s.kg === kg);
  const reps = sets.map((s) => s.reps);
  const total = atWorking.reduce((t, s) => t + s.reps, 0);
  const hitTop = sets.length >= target.sets && sets.every((s) => s.reps >= target.repsMax);

  if (kg <= 0) {
    // Bodyweight: nothing to add on the bar; the reps tell the story.
    return { kg: 0, stalls: 0, bestReps: Math.max(total, prev?.bestReps ?? 0), lastReps: reps, reason: hitTop ? 'up' : 'same' };
  }
  if (hitTop) {
    return { kg: kg + STEP_KG, stalls: 0, bestReps: 0, lastReps: reps, reason: 'up' };
  }
  const sameWeight = prev && Math.abs(prev.kg - kg) < 0.01;
  if (!sameWeight) {
    // New weight (first time, or the user chose a different one): start counting from here.
    return { kg, stalls: 0, bestReps: total, lastReps: reps, reason: 'same' };
  }
  if (total > prev.bestReps) {
    return { kg, stalls: 0, bestReps: total, lastReps: reps, reason: 'same' };
  }
  const stalls = prev.stalls + 1;
  if (stalls >= 3) {
    return { kg: roundTo(kg * 0.9), stalls: 0, bestReps: 0, lastReps: reps, reason: 'deload' };
  }
  return { kg, stalls, bestReps: prev.bestReps, lastReps: reps, reason: 'same' };
}
