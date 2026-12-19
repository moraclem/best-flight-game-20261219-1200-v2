// Three sorties, three different verbs: seed the wall, thread the caldera
// gates, then put the aircraft on the strip before the ash closes it. Each
// goal spends a different resource — flares, altitude, nerve.

export const GATES = [
  { x: -420, y: 330, z: 1180, radius: 62 },
  { x: -760, y: 430, z: 1520, radius: 58 },
  { x: -1010, y: 520, z: 1830, radius: 54 },
  { x: -620, y: 400, z: 2140, radius: 58 },
];

export function newSortie() {
  return {
    phase: 'seed',          // seed -> gates -> land -> done | lost
    flares: 6, seededHere: 0, gatesFlown: 0,
    score: 0, clock: 0, message: '', messageTimer: 0,
    verdict: '', detail: '',
  };
}

export function say(sortie, text) {
  sortie.message = text;
  sortie.messageTimer = 4.2;
}

export function missionCard(sortie) {
  if (sortie.phase === 'seed') {
    return {
      title: 'SORTIE 1 — SEED THE WALL',
      goal: `Drop flares in ${3 - sortie.seededHere} updraft columns (SPACE)`,
      note: 'Each bloom stalls the ash front. Flares are finite.',
    };
  }
  if (sortie.phase === 'gates') {
    return {
      title: 'SORTIE 2 — CALDERA GATES',
      goal: `Thread gate ${sortie.gatesFlown + 1} of ${GATES.length} over the crater`,
      note: 'Climbing costs speed. The wall does not wait.',
    };
  }
  if (sortie.phase === 'land') {
    return {
      title: 'SORTIE 3 — BEAT THE ASH HOME',
      goal: 'Land on the strip: slow, gentle sink, wings level',
      note: 'Burner gets you home and empties the tank. Choose.',
    };
  }
  return { title: sortie.verdict, goal: sortie.detail, note: 'Press R to fly again.' };
}

export function currentTarget(sortie) {
  if (sortie.phase === 'gates') return GATES[sortie.gatesFlown] ?? null;
  if (sortie.phase === 'land') return { x: 0, y: 8, z: 60, radius: 90 };
  return null;
}
