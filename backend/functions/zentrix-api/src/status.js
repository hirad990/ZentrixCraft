import { status as pingMinecraft } from 'minecraft-server-util';
import { SERVER_VERSION } from './config.js';
import { createStatusCache } from './status-cache.js';

const statusCache = createStatusCache(30_000);

function cleanMotd(value) {
  if (typeof value === 'string') return value.replace(/§[0-9A-FK-OR]/gi, '').slice(0, 500);
  if (Array.isArray(value)) return value.map((part) => typeof part === 'string' ? part : '').join(' ').slice(0, 500);
  return 'Welcome to ZentrixCraft';
}

export function setStatusFromWebhook(status) {
  statusCache.set(status);
}

export async function getServerStatus() {
  const cached = statusCache.get();
  if (cached) return cached;

  const host = process.env.MC_HOST;
  const port = Number(process.env.MC_PORT || 25565);
  if (!host) {
    const offline = {
      online: false,
      players: 0,
      maxPlayers: 0,
      version: SERVER_VERSION,
      motd: 'Server connection has not been configured yet.',
      latencyMs: null,
    };
    setStatusFromWebhook(offline);
    return offline;
  }

  try {
    const result = await pingMinecraft(host, port, { timeout: 4500, enableSRV: true });
    const online = {
      online: true,
      players: result.players.online,
      maxPlayers: result.players.max,
      version: String(result.version.name || SERVER_VERSION).slice(0, 100),
      motd: cleanMotd(result.motd.clean || result.motd.raw),
      latencyMs: Math.max(0, Math.round(result.roundTripLatency)),
    };
    setStatusFromWebhook(online);
    return online;
  } catch {
    const offline = {
      online: false,
      players: 0,
      maxPlayers: 0,
      version: SERVER_VERSION,
      motd: 'The Minecraft server did not respond to the status ping.',
      latencyMs: null,
    };
    setStatusFromWebhook(offline);
    return offline;
  }
}
