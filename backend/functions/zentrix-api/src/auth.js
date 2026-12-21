import { Account, Client, Query } from 'node-appwrite';
import { DATABASE_ID, ROLE_LEVEL, TABLES } from './config.js';
import { database, listRows, createRow, updateRow, ID } from './db.js';
import { ApiError } from './errors.js';

const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || 'https://fra.cloud.appwrite.io/v1';
const projectId = process.env.APPWRITE_FUNCTION_PROJECT_ID || '6b2685c000022b1bb5d8';

function findJwt(headers) {
  const explicit = headers['x-appwrite-user-jwt'] || headers['X-Appwrite-User-JWT'];
  const authorization = headers.authorization || headers.Authorization;
  if (typeof explicit === 'string' && explicit.length > 0) return explicit;
  if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) return authorization.slice(7);
  return null;
}

async function getDiscordIdentity(account) {
  try {
    const result = await account.listIdentities();
    const identities = result.identities || [];
    const discord = identities.find((identity) => identity.provider === 'discord');
    return typeof discord?.providerUid === 'string' ? discord.providerUid : null;
  } catch {
    return null;
  }
}

export async function getIdentity(req, required = true) {
  const jwt = findJwt(req.headers || {});
  if (!jwt) {
    if (required) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in with Discord to continue.');
    return null;
  }

  try {
    const userClient = new Client().setEndpoint(endpoint).setProject(projectId).setJWT(jwt);
    const account = new Account(userClient);
    const authUser = await account.get();
    const providerId = await getDiscordIdentity(account);
    const discordId = providerId || authUser.$id;
    const existing = await listRows(TABLES.users, [Query.equal('discordId', discordId), Query.limit(1)]);

    if (existing.length > 0) {
      const row = existing[0];
      if (row.banned) throw new ApiError(403, 'ACCOUNT_RESTRICTED', row.banReason || 'This account is restricted.');
      const updated = await updateRow(TABLES.users, row.$id, {
        username: authUser.name || row.username,
        avatar: row.avatar || null,
        updatedAt: new Date().toISOString(),
      });
      return { ...updated, id: updated.$id, authUser };
    }

    const configuredOwner = process.env.OWNER_DISCORD_ID;
    const role = configuredOwner && configuredOwner === discordId ? 'OWNER' : 'USER';
    const created = await createRow(TABLES.users, {
      discordId,
      username: (authUser.name || 'Player').slice(0, 64),
      avatar: null,
      role,
      minecraftUuid: null,
      minecraftName: null,
      totalVotes: 0,
      voteStreak: 0,
      lastVoteAt: null,
      banned: false,
      banReason: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return { ...created, id: created.$id, authUser };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, 'INVALID_SESSION', 'Your Discord session is invalid or has expired. Sign in again.');
  }
}

export function requireRole(user, minimum = 'MODERATOR') {
  if (!user || !Object.hasOwn(ROLE_LEVEL, user.role) || ROLE_LEVEL[user.role] < ROLE_LEVEL[minimum]) {
    throw new ApiError(403, 'INSUFFICIENT_ROLE', `This action requires ${minimum} access or higher.`);
  }
  return user;
}

export function toSessionProfile(user) {
  return {
    id: user.id || user.$id,
    username: user.username,
    avatar: user.avatar || null,
    role: user.role,
    minecraftName: user.minecraftName || null,
    totalVotes: Number(user.totalVotes || 0),
    voteStreak: Number(user.voteStreak || 0),
    banned: Boolean(user.banned),
  };
}

export async function audit(actorId, action, targetType, targetId, metadata, ip) {
  await database.createRow({
    databaseId: DATABASE_ID,
    tableId: TABLES.audit,
    rowId: ID.unique(),
    data: {
      actorId: String(actorId).slice(0, 36),
      action: String(action).slice(0, 120),
      targetType: String(targetType).slice(0, 80),
      targetId: targetId ? String(targetId).slice(0, 36) : null,
      metadata: metadata ? JSON.stringify(metadata).slice(0, 16000) : null,
      ip: ip ? String(ip).slice(0, 64) : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });
}
