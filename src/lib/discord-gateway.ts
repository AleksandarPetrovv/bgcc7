import "server-only";
import { ActivityType, Client, Events, GatewayIntentBits, type VoiceBasedChannel } from "discord.js";
import { entersState, getVoiceConnection, joinVoiceChannel, VoiceConnectionStatus } from "@discordjs/voice";
import { globalStore } from "./global-store";
import { leftCall, setPresent, setSpeaking } from "./casting";

// bot 1 watches casting call 1, bot 2 casting call 2; both also keep their bot "online" in discord
const PRESENCE = {
  status: "online" as const,
  activities: [
    { name: "Custom Status", type: ActivityType.Custom, state: "osu!" },
    { name: "BGCC7 at https://bgcc7.com", type: ActivityType.Playing },
  ],
};
const BACKOFF_MAX = 5 * 60_000;
const backoff = (fails: number) => Math.min(BACKOFF_MAX, 5000 * 2 ** fails);

type Bot = { slot: number; group: string; client: Client | null; want: string; fails: number };
const bots = globalStore("bgccDcBots", () => new Map<number, Bot>());
const log = (b: Bot, what: string) => (e: unknown) => console.error(`[discord] bot ${b.slot + 1} ${what}`, e);

/** the tick hands over the picked casting channels; the first call logs the bots in (once per process) */
export function watchCasting(channels: [string, string]) {
  // a second process with the same token (local dev) would pull the bot out of the live call
  if (process.env.NODE_ENV !== "production" || !process.env.DISCORD_GUILD_ID) return;
  [process.env.DISCORD_BOT_TOKEN, process.env.DISCORD_BOT_TOKEN_2].forEach((token, slot) => {
    if (!token) return;
    let b = bots.get(slot);
    if (!b) {
      b = { slot, group: `casting${slot + 1}`, client: null, want: channels[slot], fails: 0 };
      bots.set(slot, b);
      login(b, token, 0);
    } else if (b.want !== channels[slot]) {
      b.want = channels[slot];
      follow(b);
    }
  });
}

function login(b: Bot, token: string, wait: number) {
  setTimeout(async () => {
    const c = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates], presence: PRESENCE });
    b.client = c;
    const retry = () => {
      b.client = null;
      getVoiceConnection(process.env.DISCORD_GUILD_ID!, b.group)?.destroy();
      leftCall(b.slot);
      void c.destroy().catch(() => {});
      login(b, token, backoff(b.fails++));
    };
    c.on(Events.Error, log(b, "client"));
    c.on(Events.ShardError, log(b, "shard"));
    c.on(Events.Invalidated, retry);
    c.on(Events.ClientReady, () => {
      b.fails = 0;
      follow(b);
    });
    c.on(Events.VoiceStateUpdate, (was, now) => {
      if (b.want && (was.channelId === b.want || now.channelId === b.want)) follow(b);
    });
    try {
      await c.login(token);
    } catch (e) {
      // a bad token stays bad: retrying would only get it rate limited
      if ((e as { code?: string }).code === "TokenInvalid") {
        b.client = null;
        void c.destroy().catch(() => {});
        return console.error(`[discord] bot ${b.slot + 1}: bad token`);
      }
      log(b, "login")(e);
      retry();
    }
  }, wait).unref();
}

/** joins the channel while a human is in it, leaves when none is left, and mirrors who is there */
function follow(b: Bot) {
  const c = b.client;
  const guildId = process.env.DISCORD_GUILD_ID!;
  if (!c?.isReady()) return;
  const found = b.want ? c.channels.cache.get(b.want) : undefined;
  const ch = found?.isVoiceBased() && found.guildId === guildId ? found : null;
  const humans = ch ? [...ch.members.values()].filter((m) => !m.user.bot) : [];
  setPresent(b.slot, humans.map((m) => ({ id: m.id, name: m.displayName, avatar: m.displayAvatarURL({ size: 128, extension: "png" }) })));
  const conn = getVoiceConnection(guildId, b.group);
  // a switch or an empty call destroys first; the Destroyed handler comes back here to join
  if (conn && (!humans.length || conn.joinConfig.channelId !== ch?.id)) conn.destroy();
  else if (!conn && ch && humans.length) join(b, ch);
}

function join(b: Bot, ch: VoiceBasedChannel) {
  // not deafened: discord only sends the packets "speaking" is read from to listeners
  const conn = joinVoiceChannel({ channelId: ch.id, guildId: ch.guild.id, adapterCreator: ch.guild.voiceAdapterCreator, group: b.group, selfDeaf: false, selfMute: true });
  let ready = false;
  conn.on("error", log(b, "voice"));
  conn.receiver.speaking.on("start", (id) => setSpeaking(b.slot, id, true));
  conn.receiver.speaking.on("end", (id) => setSpeaking(b.slot, id, false));
  conn.on(VoiceConnectionStatus.Ready, () => {
    ready = true;
    b.fails = 0;
  });
  conn.on(VoiceConnectionStatus.Disconnected, () => {
    // discord's own channel moves reconnect within a few seconds; anything longer is a real drop
    Promise.race([entersState(conn, VoiceConnectionStatus.Signalling, 5000), entersState(conn, VoiceConnectionStatus.Connecting, 5000)]).catch(() => conn.destroy());
  });
  conn.on(VoiceConnectionStatus.Destroyed, () => {
    leftCall(b.slot);
    if (!ready) b.fails++;
    setTimeout(() => follow(b), ready ? 0 : backoff(b.fails)).unref();
  });
  entersState(conn, VoiceConnectionStatus.Ready, 20_000).catch((e) => {
    log(b, "voice join")(e);
    if (conn.state.status !== VoiceConnectionStatus.Destroyed) conn.destroy();
  });
}
