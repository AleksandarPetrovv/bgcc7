/** which call each ready bot sits in. `homes`: the ready bots (0 = bot 1, 1 = bot 2); `busy`: which casting calls have people.
 *  call 1 is covered first; a call's own bot takes it when free, otherwise the first free bot covers it */
export function assignBots(homes: number[], busy: boolean[]): Map<number, number> {
  const out = new Map<number, number>();
  busy.forEach((on, call) => {
    if (!on) return;
    const free = homes.filter((h) => !out.has(h));
    const bot = free.includes(call) ? call : free[0];
    if (bot !== undefined) out.set(bot, call);
  });
  return out;
}
