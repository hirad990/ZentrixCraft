import { Query, createRow, listRows, updateRow, ID } from './db.js';
import { TABLES } from './config.js';
import { ApiError } from './errors.js';
import { audit } from './auth.js';
import { VOTE_COOLDOWN_MS, isVoteCoolingDown, nextVoteStreak } from './vote-policy.js';

export async function getMojangProfile(username) {
  const response = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(6000),
  });
  if (response.status === 204 || response.status === 404) throw new ApiError(422, 'MINECRAFT_USER_NOT_FOUND', 'That Minecraft username could not be verified.');
  if (!response.ok) throw new ApiError(502, 'MOJANG_UNAVAILABLE', 'Minecraft account verification is temporarily unavailable.');
  const profile = await response.json();
  if (typeof profile.id !== 'string' || typeof profile.name !== 'string') {
    throw new ApiError(422, 'INVALID_MOJANG_RESPONSE', 'Minecraft account verification returned an invalid response.');
  }
  const uuid = profile.id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  return { uuid, name: profile.name };
}

export async function awardVote({ username, site, idempotencyKey, authUser = null, actorId = 'public-vote', ip = null, rewardClaimed = false }) {
  const minecraft = await getMojangProfile(username);
  const existingByKey = await listRows(TABLES.votes, [Query.equal('idempotencyKey', idempotencyKey), Query.limit(1)]);
  if (existingByKey.length > 0) {
    return { duplicate: true, reason: 'idempotency', player: null, vote: existingByKey[0] };
  }

  let user = null;
  if (authUser) {
    const linked = await listRows(TABLES.users, [Query.equal('minecraftUuid', minecraft.uuid), Query.limit(1)]);
    if (linked.length > 0 && linked[0].$id !== authUser.id) {
      throw new ApiError(409, 'MINECRAFT_ACCOUNT_LINKED', 'This Minecraft account is already linked to another network account.');
    }
    user = await updateRow(TABLES.users, authUser.id, {
      minecraftUuid: minecraft.uuid,
      minecraftName: minecraft.name,
      updatedAt: new Date().toISOString(),
    });
  } else {
    const linked = await listRows(TABLES.users, [Query.equal('minecraftUuid', minecraft.uuid), Query.limit(1)]);
    user = linked[0] || null;
    if (!user) {
      user = await createRow(TABLES.users, {
        discordId: `mc_${minecraft.uuid.replaceAll('-', '')}`,
        username: minecraft.name,
        avatar: null,
        role: 'USER',
        minecraftUuid: minecraft.uuid,
        minecraftName: minecraft.name,
        totalVotes: 0,
        voteStreak: 0,
        lastVoteAt: null,
        banned: false,
        banReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  if (user.banned) throw new ApiError(403, 'ACCOUNT_RESTRICTED', 'This account is restricted from voting.');
  const now = Date.now();
  const cutoff = new Date(now - VOTE_COOLDOWN_MS).toISOString();
  const recent = await listRows(TABLES.votes, [
    Query.equal('userId', user.$id),
    Query.equal('site', site),
    Query.greaterThanEqual('votedAt', cutoff),
    Query.limit(1),
  ]);
  if (recent.length > 0 || isVoteCoolingDown(recent[0]?.votedAt ?? null, now)) {
    throw new ApiError(429, 'VOTE_COOLDOWN', 'You have already voted on this site within the last 12 hours.');
  }

  const streak = nextVoteStreak(user.lastVoteAt || null, Number(user.voteStreak || 0), now);
  let vote;
  try {
    vote = await createRow(TABLES.votes, {
      userId: user.$id,
      site,
      votedAt: new Date(now).toISOString(),
      rewardClaimed,
      idempotencyKey,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    }, ID.unique());
  } catch (error) {
    const duplicate = await listRows(TABLES.votes, [Query.equal('idempotencyKey', idempotencyKey), Query.limit(1)]);
    if (duplicate.length > 0) return { duplicate: true, reason: 'idempotency', player: null, vote: duplicate[0] };
    throw error;
  }

  const updatedUser = await updateRow(TABLES.users, user.$id, {
    minecraftName: minecraft.name,
    totalVotes: Number(user.totalVotes || 0) + 1,
    voteStreak: streak,
    lastVoteAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
  });
  await audit(actorId, 'vote.recorded', 'player', user.$id, { site, minecraftName: minecraft.name, rewardClaimed }, ip);

  return {
    duplicate: false,
    player: { id: updatedUser.$id, username: updatedUser.minecraftName, totalVotes: updatedUser.totalVotes, voteStreak: updatedUser.voteStreak },
    vote,
  };
}
