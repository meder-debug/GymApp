import { getProfile } from '@/db/workouts';
import { EXERCISES, exercise, type EquipGroup, type Exercise } from '@/data/library';

import { CANDIDATES, canDo } from './plan';

const PATTERN = /press|row|pulldown|pull-up|chin|curl|fly|raise|extension|pushdown|squat|lunge|deadlift|bridge|crunch|dip|shrug|kickback/g;
// Not offered as a quick swap: hard on the shoulders or the back for a beginner.
const RISKY = /behind (the )?neck|behind head|rear pulldown|rear pull-up|good morning|jefferson|guillotine|zercher/;
const GROUP_RANK: Record<EquipGroup, number> = { machine: 0, cable: 1, dumbbell: 2, barbell: 3, bodyweight: 4, other: 5 };

/**
 * "Machine taken": exercises for the same main muscle, not on the same machine.
 * The plan's own lists come first (they were picked as stand-ins for each other),
 * then the closest movements from the whole library.
 */
export function alternatives(cur: Exercise, limit = 4): Exercise[] {
  const p = getProfile() ?? { equipment: 'gym' as const, limits: [] };
  const ok = (x: Exercise | undefined): x is Exercise =>
    !!x && x.id !== cur.id && x.k === cur.k && (!cur.m || x.m !== cur.m) && canDo(x, p) && !RISKY.test(x.n.en.toLowerCase());

  const related = [...new Set(Object.values(CANDIDATES).filter((l) => l.includes(cur.id)).flat())]
    .map((id) => exercise(id))
    .filter(ok)
    .sort((a, b) => GROUP_RANK[a.g] - GROUP_RANK[b.g])
    .slice(0, limit - 1);

  const words = new Set(cur.n.en.toLowerCase().match(PATTERN) ?? []);
  const scored = EXERCISES.filter((x) => ok(x) && x.t === cur.t && !related.includes(x))
    .map((x) => {
      let score = 0;
      if (x.p) score += x.p <= 10 ? 6 : 4;
      for (const w of x.n.en.toLowerCase().match(PATTERN) ?? []) if (words.has(w)) score += 2;
      score += Math.min(2, x.s.filter((m) => cur.s.includes(m)).length);
      if (x.tp && x.tp === cur.tp) score += 1;
      if (x.g === 'machine' || x.g === 'cable') score += 1;
      if (x.g === 'other') score -= 3;
      return { x, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((a) => a.x);

  // One option per machine, so the list offers real choices if that area of the gym is busy.
  const seen = new Set<string>();
  return [...related, ...scored]
    .filter((x) => {
      const key = x.m && !x.m.match(/^(dumbbells|barbell|cable-station|bands|kettlebell|ez-bar|exercise-ball)$/) ? x.m : x.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}
