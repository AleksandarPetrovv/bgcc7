import "server-only";
import { ActivityType, Client, Events, GatewayIntentBits, type VoiceBasedChannel } from "discord.js";
import { entersState, getVoiceConnection, joinVoiceChannel, VoiceConnectionStatus } from "@discordjs/voice";
import { globalStore } from "./global-store";
import { quietCall, setPresent, setSpeaking } from "./casting";
import { assignBots } from "./casting-assign";

// up to two voice bots share casting call 1 and 2: call 1 always gets a bot first, each bot prefers its own call
// (bot 1 = call 1, bot 2 = call 2), and a lone bot covers whichever call has people. both also keep their bot "online"
const PRESENCE = {
  status: "online" as const,
  activities: [
    { name: "Custom Status", type: ActivityType.Custom, state: "osu!" },
    { name: "BGCC7 at https://bgcc7.com", type: ActivityType.Playing },
  ],
};
const BACKOFF_MAX = 5 * 60_000;
const backoff = (fails: number) => Math.min(BACKOFF_MAX, 5000 * 2 ** fails);

type Bot = { home: number; group: string; client: Client | null; fails: number };
const bots = globalStore("bgccDcBots", () => new Map<number, Bot>());
const calls = globalStore("bgccDcCalls", () => ({ ids: ["", ""] as [string, string] }));
const log = (b: Bot, what: string) => (e: unknown) => console.error(`[discord] bot ${b.home + 1} ${what}`, e);
const guildId = () => process.env.DISCORD_GUILD_ID!;

/** the tick hands over the picked casting channels; the first call logs the bots in (once per process) */
export function watchCasting(channels: [string, string]) {
  // a second process with the same token (local dev) would pull the bot out of the live call
  if (process.env.NODE_ENV !== "production" || !process.env.DISCORD_GUILD_ID) return;
  const moved = channels.some((id, i) => id !== calls.ids[i]);
  calls.ids = channels;
  [process.env.DISCORD_BOT_TOKEN, process.env.DISCORD_BOT_TOKEN_2].forEach((token, home) => {
    if (!token || bots.has(home)) return;
    const b: Bot = { home, group: `bot${home + 1}`, client: null, fails: 0 };
    bots.set(home, b);
    login(b, token, 0);
  });
  if (moved) plan();
}

function login(b: Bot, token: string, wait: number) {
  setTimeout(async () => {
    const c = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates], presence: PRESENCE });
    b.client = c;
    const retry = () => {
      b.client = null;
      getVoiceConnection(guildId(), b.group)?.destroy();
      void c.destroy().catch(() => {});
      plan();
      login(b, token, backoff(b.fails++));
    };
    c.on(Events.Error, log(b, "client"));
    c.on(Events.ShardError, log(b, "shard"));
    c.on(Events.Invalidated, retry);
    c.on(Events.ClientReady, () => {
      b.fails = 0;
      plan();
    });
    c.on(Events.VoiceStateUpdate, (was, now) => {
      if (calls.ids.some((id) => id && (was.channelId === id || now.channelId === id))) plan();
    });
    try {
      await c.login(token);
    } catch (e) {
      // a bad token stays bad: retrying would only get it rate limited
      if ((e as { code?: string }).code === "TokenInvalid") {
        b.client = null;
        void c.destroy().catch(() => {});
        return console.error(`[discord] bot ${b.home + 1}: bad token`);
      }
      log(b, "login")(e);
      retry();
    }
  }, wait).unref();
}

const ready = () => [...bots.values()].filter((b) => b.client?.isReady()).sort((x, y) => x.home - y.home);

/** mirrors who sits in each call, then moves the bots to where people are */
function plan() {
  const live = ready();
  const eye = live[0]?.client;
  const chans = calls.ids.map((id) => {
    const found = id ? eye?.channels.cache.get(id) : undefined;
    return found?.isVoiceBased() && found.guildId === guildId() ? found : null;
  });
  const humans = chans.map((ch) => (ch ? [...ch.members.values()].filter((m) => !m.user.bot) : []));
  humans.forEach((hs, i) => setPresent(i, hs.map((m) => ({ id: m.id, name: m.displayName, avatar: m.displayAvatarURL({ size: 128, extension: "png" }) }))));
  const want = assignBots(live.map((b) => b.home), humans.map((hs) => hs.length > 0));
  for (const b of live) {
    const call = want.get(b.home);
    const ch = call === undefined ? null : chans[call];
    const conn = getVoiceConnection(guildId(), b.group);
    // a move or an empty call destroys first; the Destroyed handler plans again, which joins
    if (conn && conn.joinConfig.channelId !== ch?.id) conn.destroy();
    else if (!conn && ch) {
      // the bot's own client joins: a voice connection belongs to the account that opens it
      const own = b.client!.channels.cache.get(ch.id);
      if (own?.isVoiceBased()) join(b, own, call!);
    }
  }
}

function join(b: Bot, ch: VoiceBasedChannel, call: number) {
  // not deafened: discord only sends the packets "speaking" is read from to listeners
  const conn = joinVoiceChannel({ channelId: ch.id, guildId: ch.guild.id, adapterCreator: ch.guild.voiceAdapterCreator, group: b.group, selfDeaf: false, selfMute: true });
  let ok = false;
  conn.on("error", log(b, "voice"));
  conn.receiver.speaking.on("start", (id) => setSpeaking(call, id, true));
  conn.receiver.speaking.on("end", (id) => setSpeaking(call, id, false));
  conn.on(VoiceConnectionStatus.Ready, () => {
    ok = true;
    b.fails = 0;
  });
  conn.on(VoiceConnectionStatus.Disconnected, () => {
    // discord's own channel moves reconnect within a few seconds; anything longer is a real drop
    Promise.race([entersState(conn, VoiceConnectionStatus.Signalling, 5000), entersState(conn, VoiceConnectionStatus.Connecting, 5000)]).catch(() => conn.destroy());
  });
  conn.on(VoiceConnectionStatus.Destroyed, () => {
    // another bot may already be listening in this call (a takeover), then its speaking stays
    if (![...bots.values()].some((o) => o !== b && getVoiceConnection(guildId(), o.group)?.joinConfig.channelId === ch.id)) quietCall(call);
    if (!ok) b.fails++;
    setTimeout(plan, ok ? 0 : backoff(b.fails)).unref();
  });
  entersState(conn, VoiceConnectionStatus.Ready, 20_000).catch((e) => {
    log(b, "voice join")(e);
    if (conn.state.status !== VoiceConnectionStatus.Destroyed) conn.destroy();
  });
}
