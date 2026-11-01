/**
 * Чистый подсчёт голосов опроса — без firebase, для юнит-тестов. Триггер
 * (polls.ts) берёт все документы .../votes/{uid} и пишет poll.counts/poll.total
 * на сообщение, чтобы клиентам не читать все голоса.
 *
 * total — число проголосовавших (людей), не число голосов: при multiple один
 * человек отмечает несколько вариантов, но в total он один.
 */

/** Один документ голоса: { optionIds: string[] }. */
export interface VoteLike {
  optionIds?: unknown;
}

export interface Tally {
  counts: Record<string, number>;
  total: number;
}

/**
 * Свести голоса в счётчики по вариантам и число проголосовавших.
 * @param {VoteLike[]} votes документы голосов
 * @return {Tally} counts по optionId и total проголосовавших
 */
export function tallyVotes(votes: VoteLike[]): Tally {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const v of votes) {
    const ids = Array.isArray(v.optionIds) ? v.optionIds : [];
    const valid = ids.filter((id): id is string => typeof id === "string" && id.length > 0);
    if (valid.length === 0) continue; // пустой/битый голос не считаем
    total++;
    const seen = new Set<string>();
    for (const id of valid) {
      if (seen.has(id)) continue; // один человек — один голос за вариант
      seen.add(id);
      counts[id] = (counts[id] ?? 0) + 1;
    }
  }
  return {counts, total};
}
