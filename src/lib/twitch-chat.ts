import "server-only";
import { globalStore } from "./global-store";
import { cleanChat, type ChatLine } from "./lobby-chat";
import { TWITCH_CHANNEL } from "./links";

// shortcut: one channel only (the site's own), parallel streams need each stream's own channel, when a second stream goes live
const URL = "wss://irc-ws.chat.twitch.tv:443";
const KEEP = 50;
const RETRY_MIN = 1000;
const RETRY_MAX = 60_000;

type State = { lines: ChatLine[]; ws: WebSocket | null; wait: number; timer: ReturnType<typeof setTimeout> | null };
const st = globalStore<State>("bgccTwitchChat", () => ({ lines: [], ws: null, wait: RETRY_MIN, timer: null }));

const TAG_ESC: Record<string, string> = { s: " ", ":": ";", "\\": "\\", r: "", n: "" };
const unescapeTag = (v: string) => v.replace(/\\(.)/g, (_, c: string) => TAG_ESC[c] ?? c);
const PRIVMSG = /^@(\S+) :([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/;

function onLine(raw: string) {
  if (raw.startsWith("PING")) return st.ws?.send(raw.replace("PING", "PONG"));
  const m = PRIVMSG.exec(raw);
  if (!m) return;
  const tags = new Map(m[1].split(";").map((t) => t.split("=", 2) as [string, string]));
  const from = unescapeTag(tags.get("display-name") ?? "") || m[2];
  const text = cleanChat(m[3].replace(/^\x01ACTION |\x01$/g, ""));
  if (!text) return;
  st.lines.push({ at: Date.now(), from, text, twitch: true });
  if (st.lines.length > KEEP) st.lines.splice(0, st.lines.length - KEEP);
}

function retry(ws: WebSocket | null) {
  if (st.ws !== ws || st.timer) return;
  st.ws = null;
  st.timer = setTimeout(() => {
    st.timer = null;
    connect();
  }, st.wait);
  st.wait = Math.min(st.wait * 2, RETRY_MAX);
}

function connect() {
  let ws: WebSocket;
  try {
    ws = new WebSocket(URL);
  } catch {
    st.ws = null;
    return retry(null);
  }
  st.ws = ws;
  ws.onopen = () => {
    ws.send("CAP REQ :twitch.tv/tags");
    ws.send(`NICK justinfan${Math.floor(10_000 + Math.random() * 89_999)}`);
    ws.send(`JOIN #${TWITCH_CHANNEL}`);
    st.wait = RETRY_MIN;
  };
  ws.onmessage = (ev) => {
    try {
      for (const line of String(ev.data).split("\r\n")) if (line) onLine(line);
    } catch {}
  };
  ws.onerror = () => retry(ws);
  ws.onclose = () => retry(ws);
}

/** the last messages of the channel's chat, newest last; opens the connection on the first call */
export function twitchChat(): ChatLine[] {
  if (!st.ws && !st.timer) connect();
  return st.lines;
}
