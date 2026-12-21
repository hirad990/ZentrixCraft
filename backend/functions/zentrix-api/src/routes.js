import { Query, createRow, deleteRow, getRow, listRows, updateRow, ID } from './db.js';
import { ROLE_LEVEL, SERVER_VERSION, SITE_ORIGIN, TABLES } from './config.js';
import { getIdentity, requireRole, toSessionProfile, audit } from './auth.js';
import { ApiError, fail } from './errors.js';
import { rateLimit, constantTimeSecretMatch, idempotencyHash, clientIp, canManageRole } from './security.js';
import { getServerStatus, setStatusFromWebhook } from './status.js';
import { awardVote, getMojangProfile } from './votes.js';
import {
  announcementSchema, assignSchema, newsSchema, noteSchema, replySchema, roleSchema,
  statusSchema, ticketSchema, ticketStatusSchema, usernameSchema, voteSchema,
} from './schemas.js';
import { z } from 'zod';

const oneHour = 60 * 60 * 1000;
const twelveHours = 12 * oneHour;

function bodyOf(req) {
  if (req.bodyJson && typeof req.bodyJson === 'object') return req.bodyJson;
  if (typeof req.body === 'string' && req.body.length > 0) {
    try { return JSON.parse(req.body); } catch { throw new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON.'); }
  }
  return {};
}

function validated(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(422, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Input validation failed.');
  return parsed.data;
}

function userView(row) {
  return {
    id: row.$id,
    discordId: row.discordId,
    username: row.username,
    avatar: row.avatar || null,
    role: row.role,
    minecraftUuid: row.minecraftUuid || null,
    minecraftName: row.minecraftName || null,
    totalVotes: Number(row.totalVotes || 0),
    voteStreak: Number(row.voteStreak || 0),
    lastVoteAt: row.lastVoteAt || null,
    banned: Boolean(row.banned),
    banReason: row.banReason || null,
    createdAt: row.createdAt || row.$createdAt,
    updatedAt: row.updatedAt || row.$updatedAt,
  };
}

function ticketView(row) {
  return {
    id: row.$id,
    authorId: row.authorId,
    subject: row.subject,
    category: row.category,
    status: row.status,
    assignedToId: row.assignedToId || null,
    createdAt: row.createdAt || row.$createdAt,
    updatedAt: row.updatedAt || row.$updatedAt,
  };
}

function newsView(row) {
  return {
    id: row.$id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverImage: row.coverImage || null,
    published: Boolean(row.published),
    publishedAt: row.publishedAt || null,
    authorId: row.authorId,
    createdAt: row.createdAt || row.$createdAt,
    updatedAt: row.updatedAt || row.$updatedAt,
  };
}

function announcementView(row) {
  return { id: row.$id, message: row.message, active: Boolean(row.active), expiresAt: row.expiresAt || null };
}

async function getRecord(table, id, label) {
  try { return await getRow(table, id); }
  catch { throw new ApiError(404, 'NOT_FOUND', `${label} was not found.`); }
}

async function activeAnnouncements() {
  const rows = await listRows(TABLES.announcements, [Query.equal('active', true), Query.orderDesc('$createdAt'), Query.limit(20)]);
  const now = Date.now();
  return rows.filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > now).map(announcementView);
}

async function assignLeastLoadedStaff() {
  const staff = await listRows(TABLES.users, [Query.equal('role', ['HELPER', 'MODERATOR', 'ADMIN', 'OWNER']), Query.equal('banned', false), Query.limit(100)]);
  if (staff.length === 0) return null;
  let selected = null;
  let lowestLoad = Number.POSITIVE_INFINITY;
  let oldestAssignmentAt = Number.POSITIVE_INFINITY;
  for (const member of staff) {
    const active = await listRows(TABLES.tickets, [
      Query.equal('assignedToId', member.$id),
      Query.equal('status', ['OPEN', 'PENDING']),
      Query.limit(100),
    ]);
    const lastAssigned = await listRows(TABLES.tickets, [
      Query.equal('assignedToId', member.$id),
      Query.orderDesc('updatedAt'),
      Query.limit(1),
    ]);
    const lastAssignedAt = lastAssigned[0]?.updatedAt ? Date.parse(lastAssigned[0].updatedAt) : 0;
    if (active.length < lowestLoad || (active.length === lowestLoad && lastAssignedAt < oldestAssignmentAt)) {
      selected = member;
      lowestLoad = active.length;
      oldestAssignmentAt = lastAssignedAt;
    }
  }
  return selected?.$id || null;
}

async function messagesFor(ticketId) {
  const messages = await listRows(TABLES.messages, [Query.equal('ticketId', ticketId), Query.orderAsc('createdAt'), Query.limit(100)]);
  return messages.map((message) => ({
    id: message.$id,
    ticketId: message.ticketId,
    authorId: message.authorId,
    body: message.body,
    isStaff: Boolean(message.isStaff),
    createdAt: message.createdAt || message.$createdAt,
  }));
}

async function createTicket(req, user, ip) {
  const input = validated(ticketSchema, bodyOf(req));
  const cutoff = new Date(Date.now() - oneHour).toISOString();
  const recent = await listRows(TABLES.tickets, [
    Query.equal('authorId', user.id),
    Query.greaterThanEqual('createdAt', cutoff),
    Query.limit(6),
  ]);
  if (recent.length >= 5) throw new ApiError(429, 'TICKET_RATE_LIMIT', 'You can create up to five tickets per hour.');

  const ticketLimit = rateLimit(`ticket-create:${user.id}`, 5, oneHour);
  if (!ticketLimit.allowed) throw new ApiError(429, 'TICKET_RATE_LIMIT', 'You can create up to five tickets per hour.');

  const assignedToId = await assignLeastLoadedStaff();
  const now = new Date().toISOString();
  const ticket = await createRow(TABLES.tickets, {
    authorId: user.id,
    subject: input.subject,
    category: input.category,
    status: 'OPEN',
    assignedToId,
    createdAt: now,
    updatedAt: now,
  });
  await createRow(TABLES.messages, {
    ticketId: ticket.$id,
    authorId: user.id,
    body: input.body,
    isStaff: false,
    createdAt: now,
    updatedAt: now,
  });
  await audit(user.id, 'ticket.created', 'ticket', ticket.$id, { category: input.category, assignedToId }, ip);
  return ticketView(ticket);
}

async function getOwnTickets(user, req) {
  const id = typeof req.query?.id === 'string' ? req.query.id : null;
  if (id) {
    const ticket = await getRecord(TABLES.tickets, id, 'Ticket');
    const staff = ROLE_LEVEL[user.role] >= ROLE_LEVEL.HELPER;
    if (ticket.authorId !== user.id && !staff) throw new ApiError(403, 'TICKET_FORBIDDEN', 'You cannot view this ticket.');
    return { ticket: { ...ticketView(ticket), messages: await messagesFor(ticket.$id) }, profile: toSessionProfile(user) };
  }
  const tickets = await listRows(TABLES.tickets, [Query.equal('authorId', user.id), Query.orderDesc('createdAt'), Query.limit(100)]);
  return { tickets: tickets.map(ticketView), profile: toSessionProfile(user) };
}

async function replyToTicket(req, user, ticketId, ip) {
  const ticket = await getRecord(TABLES.tickets, ticketId, 'Ticket');
  const staff = ROLE_LEVEL[user.role] >= ROLE_LEVEL.HELPER;
  if (ticket.authorId !== user.id && !staff) throw new ApiError(403, 'TICKET_FORBIDDEN', 'You cannot reply to this ticket.');
  if (ticket.status === 'CLOSED') throw new ApiError(409, 'TICKET_CLOSED', 'This ticket is closed.');
  const input = validated(replySchema, bodyOf(req));
  const now = new Date().toISOString();
  const message = await createRow(TABLES.messages, {
    ticketId,
    authorId: user.id,
    body: input.body,
    isStaff: staff,
    createdAt: now,
    updatedAt: now,
  });
  await updateRow(TABLES.tickets, ticketId, { status: staff ? 'PENDING' : 'OPEN', updatedAt: now });
  await audit(user.id, 'ticket.replied', 'ticket', ticketId, { isStaff: staff, messageId: message.$id }, ip);
  return { id: message.$id, ticketId, createdAt: now };
}

async function closeTicket(user, ticketId, ip) {
  const ticket = await getRecord(TABLES.tickets, ticketId, 'Ticket');
  const staff = ROLE_LEVEL[user.role] >= ROLE_LEVEL.HELPER;
  if (ticket.authorId !== user.id && !staff) throw new ApiError(403, 'TICKET_FORBIDDEN', 'You cannot close this ticket.');
  const updated = await updateRow(TABLES.tickets, ticketId, { status: 'CLOSED', updatedAt: new Date().toISOString() });
  await audit(user.id, 'ticket.closed', 'ticket', ticketId, { previousStatus: ticket.status }, ip);
  return ticketView(updated);
}

async function adminStats() {
  const [users, tickets, openTickets, news, votes, staff] = await Promise.all([
    listRows(TABLES.users, [Query.limit(100)]),
    listRows(TABLES.tickets, [Query.limit(100)]),
    listRows(TABLES.tickets, [Query.equal('status', ['OPEN', 'PENDING']), Query.limit(100)]),
    listRows(TABLES.news, [Query.equal('published', true), Query.limit(100)]),
    listRows(TABLES.votes, [Query.limit(100)]),
    listRows(TABLES.users, [Query.equal('role', ['HELPER', 'MODERATOR', 'ADMIN', 'OWNER']), Query.limit(100)]),
  ]);
  return { users: users.length, ticketsTotal: tickets.length, ticketsOpen: openTickets.length, publishedNews: news.length, votes: votes.length, staff: staff.length };
}

async function listAudit(query = []) {
  const rows = await listRows(TABLES.audit, [...query, Query.orderDesc('createdAt'), Query.limit(100)]);
  return rows.map((row) => ({
    id: row.$id,
    actorId: row.actorId,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId || null,
    metadata: row.metadata || null,
    ip: row.ip || null,
    createdAt: row.createdAt || row.$createdAt,
  }));
}

async function updateUserRole(user, targetId, req, ip) {
  const target = await getRecord(TABLES.users, targetId, 'Player');
  const input = validated(roleSchema, bodyOf(req));
  if (!canManageRole(user.role, target.role) || !canManageRole(user.role, input.role)) {
    throw new ApiError(403, 'ROLE_CHANGE_FORBIDDEN', 'Your role cannot assign or change this role.');
  }
  if (target.$id === user.id && input.role !== 'OWNER') throw new ApiError(409, 'SELF_DEMOTION_BLOCKED', 'You cannot remove your own elevated access.');
  if (target.role === 'OWNER' && user.role !== 'OWNER') throw new ApiError(403, 'OWNER_PROTECTED', 'Only the owner can change the owner role.');
  const updated = await updateRow(TABLES.users, targetId, { role: input.role, updatedAt: new Date().toISOString() });
  await audit(user.id, 'user.role.changed', 'user', targetId, { from: target.role, to: input.role }, ip);
  return userView(updated);
}


function getVoteSites() {
  try {
    const parsed = JSON.parse(process.env.VOTE_SITES || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((site) => {
      if (!site || typeof site !== 'object') return [];
      const { id, name, url } = site;
      if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{1,39}$/.test(id)) return [];
      if (typeof name !== 'string' || name.trim().length < 2 || name.length > 80) return [];
      if (typeof url !== 'string' || url.length > 1000) return [];
      try {
        const parsedUrl = new URL(url);
        if (parsedUrl.protocol !== 'https:') return [];
      } catch {
        return [];
      }
      return [{ id, name: name.trim(), url }];
    });
  } catch {
    return [];
  }
}

async function dispatch(req) {
  const method = String(req.method || 'GET').toUpperCase();
  const path = String(req.path || '/').split('?')[0].replace(/\/{2,}/g, '/');
  const query = req.query || {};
  const ip = clientIp(req.headers || {});

  if (method === 'GET' && path === '/api/health') {
    return { status: 200, data: { service: 'zentrixcraft-api', healthy: true, timestamp: new Date().toISOString() } };
  }
  if (method === 'GET' && path === '/api/config') {
    return { status: 200, data: {
      serverAddress: process.env.MC_PUBLIC_ADDRESS || null,
      version: SERVER_VERSION,
      gamemodes: ['Lifesteal', 'PvP/Duels', 'BedWars', 'Arcade'],
      announcements: await activeAnnouncements(),
      maintenance: process.env.MAINTENANCE_MODE === 'true',
      voteSites: getVoteSites(),
    } };
  }
  if (method === 'GET' && path === '/api/status') {
    return { status: 200, data: await getServerStatus(), headers: { 'cache-control': 'public, max-age=30' } };
  }
  if (method === 'GET' && path === '/api/news') {
    const rows = await listRows(TABLES.news, [Query.equal('published', true), Query.orderDesc('publishedAt'), Query.limit(50)]);
    return { status: 200, data: rows.map(newsView) };
  }
  const newsMatch = path.match(/^\/api\/news\/([^/]+)$/);
  if (method === 'GET' && newsMatch) {
    const rows = await listRows(TABLES.news, [Query.equal('slug', decodeURIComponent(newsMatch[1])), Query.equal('published', true), Query.limit(1)]);
    if (rows.length === 0) fail(404, 'NEWS_NOT_FOUND', 'This news article was not found.');
    return { status: 200, data: newsView(rows[0]) };
  }
  if (method === 'GET' && path === '/api/leaderboard') {
    const rows = await listRows(TABLES.users, [Query.orderDesc('totalVotes'), Query.limit(50)]);
    return { status: 200, data: rows.filter((row) => !row.banned).map((row) => ({
      id: row.$id, username: row.username, minecraftName: row.minecraftName || null,
      role: row.role, totalVotes: Number(row.totalVotes || 0), voteStreak: Number(row.voteStreak || 0),
    })) };
  }
  const playerMatch = path.match(/^\/api\/player\/([^/]+)$/);
  if (method === 'GET' && playerMatch) {
    const username = validated(usernameSchema, decodeURIComponent(playerMatch[1]));
    const mojang = await getMojangProfile(username);
    const matches = await listRows(TABLES.users, [Query.equal('minecraftUuid', mojang.uuid), Query.limit(1)]);
    const player = matches[0];
    return { status: 200, data: player ? userView(player) : {
      id: null, username: mojang.name, minecraftName: mojang.name, totalVotes: 0, voteStreak: 0,
      role: 'USER', lastVoteAt: null, banned: false,
    } };
  }
  if (method === 'POST' && path === '/api/vote') {
    const allowed = rateLimit(`vote:${ip}`, 20, oneHour);
    if (!allowed.allowed) throw new ApiError(429, 'RATE_LIMITED', 'Too many vote requests. Please try again later.');
    const input = validated(voteSchema, bodyOf(req));
    const identity = await getIdentity(req, false);
    const result = await awardVote({
      username: input.username,
      site: input.site,
      idempotencyKey: input.idempotencyKey,
      authUser: identity,
      actorId: identity?.id || 'public-vote',
      ip,
      rewardClaimed: false,
    });
    return { status: result.duplicate ? 200 : 201, data: result };
  }

  if (method === 'GET' && path === '/api/tickets') {
    const user = await getIdentity(req);
    return { status: 200, data: await getOwnTickets(user, req) };
  }
  if (method === 'POST' && path === '/api/tickets') {
    const user = await getIdentity(req);
    const ticket = await createTicket(req, user, ip);
    return { status: 201, data: ticket };
  }
  const replyMatch = path.match(/^\/api\/tickets\/([^/]+)\/reply$/);
  if (method === 'POST' && replyMatch) {
    const user = await getIdentity(req);
    return { status: 201, data: await replyToTicket(req, user, decodeURIComponent(replyMatch[1]), ip) };
  }
  const closeMatch = path.match(/^\/api\/tickets\/([^/]+)\/close$/);
  if (method === 'POST' && closeMatch) {
    validated(z.object({}).strict(), bodyOf(req));
    const user = await getIdentity(req);
    return { status: 200, data: await closeTicket(user, decodeURIComponent(closeMatch[1]), ip) };
  }

  if (method === 'POST' && path === '/api/minecraft/vote') {
    const webhookLimit = rateLimit(`minecraft-vote:${ip}`, 120, oneHour);
    if (!webhookLimit.allowed) throw new ApiError(429, 'WEBHOOK_RATE_LIMITED', 'Webhook rate limit reached.');
    const secret = req.headers?.['x-webhook-secret'] || req.headers?.['X-Webhook-Secret'] || '';
    if (!constantTimeSecretMatch(String(secret), process.env.WEBHOOK_SECRET || '')) throw new ApiError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook authentication failed.');
    const body = bodyOf(req);
    const input = validated(voteSchema.omit({ idempotencyKey: true }).extend({ idempotencyKey: voteSchema.shape.idempotencyKey.optional() }), body);
    const key = input.idempotencyKey || idempotencyHash([input.username.toLowerCase(), input.site, new Date().toISOString().slice(0, 13)]);
    const result = await awardVote({ username: input.username, site: input.site, idempotencyKey: key, actorId: 'minecraft-webhook', ip, rewardClaimed: true });
    return { status: result.duplicate ? 200 : 201, data: result };
  }
  if (method === 'POST' && path === '/api/minecraft/status') {
    const webhookLimit = rateLimit(`minecraft-status:${ip}`, 120, oneHour);
    if (!webhookLimit.allowed) throw new ApiError(429, 'WEBHOOK_RATE_LIMITED', 'Webhook rate limit reached.');
    const secret = req.headers?.['x-webhook-secret'] || req.headers?.['X-Webhook-Secret'] || '';
    if (!constantTimeSecretMatch(String(secret), process.env.WEBHOOK_SECRET || '')) throw new ApiError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook authentication failed.');
    const status = validated(statusSchema, bodyOf(req));
    setStatusFromWebhook(status);
    return { status: 200, data: { accepted: true } };
  }

  if (path.startsWith('/api/admin/')) {
    const user = requireRole(await getIdentity(req), 'MODERATOR');
    if (method === 'GET' && path === '/api/admin/stats') return { status: 200, data: await adminStats() };
    if (method === 'GET' && path === '/api/admin/users') {
      const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
      const rows = await listRows(TABLES.users, [Query.orderDesc('createdAt'), Query.limit(100)]);
      const filtered = search ? rows.filter((row) => `${row.username} ${row.minecraftName || ''} ${row.role}`.toLowerCase().includes(search)) : rows;
      return { status: 200, data: filtered.map(userView) };
    }
    const adminUserMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (method === 'GET' && adminUserMatch) {
      const target = await getRecord(TABLES.users, decodeURIComponent(adminUserMatch[1]), 'Player');
      const notes = await listRows(TABLES.notes, [Query.equal('targetUserId', target.$id), Query.orderDesc('createdAt'), Query.limit(100)]);
      return { status: 200, data: { ...userView(target), notes: notes.map((note) => ({ id: note.$id, authorId: note.authorId, body: note.body, createdAt: note.createdAt || note.$createdAt })) } };
    }
    const roleMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
    if (method === 'PATCH' && roleMatch) return { status: 200, data: await updateUserRole(user, decodeURIComponent(roleMatch[1]), req, ip) };
    const noteMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/note$/);
    if (method === 'POST' && noteMatch) {
      const targetId = decodeURIComponent(noteMatch[1]);
      await getRecord(TABLES.users, targetId, 'Player');
      const input = validated(noteSchema, bodyOf(req));
      const now = new Date().toISOString();
      const note = await createRow(TABLES.notes, { targetUserId: targetId, authorId: user.id, body: input.body, createdAt: now, updatedAt: now });
      await audit(user.id, 'user.note.created', 'user', targetId, { noteId: note.$id }, ip);
      return { status: 201, data: { id: note.$id } };
    }
    if (method === 'GET' && path === '/api/admin/tickets') {
      const rows = await listRows(TABLES.tickets, [Query.orderDesc('createdAt'), Query.limit(100)]);
      return { status: 200, data: rows.map(ticketView) };
    }
    const assignMatch = path.match(/^\/api\/admin\/tickets\/([^/]+)\/assign$/);
    if (method === 'POST' && assignMatch) {
      const ticketId = decodeURIComponent(assignMatch[1]);
      const ticket = await getRecord(TABLES.tickets, ticketId, 'Ticket');
      const input = validated(assignSchema, bodyOf(req));
      const staff = await getRecord(TABLES.users, input.staffId, 'Staff member');
      if (!ROLE_LEVEL[staff.role] || ROLE_LEVEL[staff.role] < ROLE_LEVEL.HELPER) throw new ApiError(422, 'INVALID_ASSIGNEE', 'Tickets can only be assigned to an active staff member.');
      const updated = await updateRow(TABLES.tickets, ticketId, { assignedToId: staff.$id, updatedAt: new Date().toISOString() });
      await audit(user.id, 'ticket.assigned', 'ticket', ticketId, { from: ticket.assignedToId || null, to: staff.$id }, ip);
      return { status: 200, data: ticketView(updated) };
    }
    const ticketStatusMatch = path.match(/^\/api\/admin\/tickets\/([^/]+)\/status$/);
    if (method === 'PATCH' && ticketStatusMatch) {
      const ticketId = decodeURIComponent(ticketStatusMatch[1]);
      const ticket = await getRecord(TABLES.tickets, ticketId, 'Ticket');
      const input = validated(ticketStatusSchema, bodyOf(req));
      const updated = await updateRow(TABLES.tickets, ticketId, { status: input.status, updatedAt: new Date().toISOString() });
      await audit(user.id, 'ticket.status.changed', 'ticket', ticketId, { from: ticket.status, to: input.status }, ip);
      return { status: 200, data: ticketView(updated) };
    }
    if (method === 'GET' && path === '/api/admin/news') {
      const rows = await listRows(TABLES.news, [Query.orderDesc('createdAt'), Query.limit(100)]);
      return { status: 200, data: rows.map(newsView) };
    }
    if (method === 'POST' && path === '/api/admin/news') {
      const input = validated(newsSchema, bodyOf(req));
      const now = new Date().toISOString();
      const row = await createRow(TABLES.news, {
        ...input,
        coverImage: input.coverImage || null,
        publishedAt: input.published ? now : null,
        authorId: user.id,
        createdAt: now,
        updatedAt: now,
      });
      await audit(user.id, 'news.created', 'news', row.$id, { slug: row.slug, published: row.published }, ip);
      return { status: 201, data: newsView(row) };
    }
    const adminNewsMatch = path.match(/^\/api\/admin\/news\/([^/]+)$/);
    if (method === 'PUT' && adminNewsMatch) {
      const postId = decodeURIComponent(adminNewsMatch[1]);
      const existing = await getRecord(TABLES.news, postId, 'News post');
      const input = validated(newsSchema, bodyOf(req));
      const now = new Date().toISOString();
      const updated = await updateRow(TABLES.news, postId, {
        ...input,
        coverImage: input.coverImage || null,
        publishedAt: input.published ? existing.publishedAt || now : null,
        updatedAt: now,
      });
      await audit(user.id, 'news.updated', 'news', postId, { slug: updated.slug }, ip);
      return { status: 200, data: newsView(updated) };
    }
    if (method === 'DELETE' && adminNewsMatch) {
      const postId = decodeURIComponent(adminNewsMatch[1]);
      const post = await getRecord(TABLES.news, postId, 'News post');
      await deleteRow(TABLES.news, postId);
      await audit(user.id, 'news.deleted', 'news', postId, { slug: post.slug }, ip);
      return { status: 200, data: { deleted: true } };
    }
    if (method === 'GET' && path === '/api/admin/staff') {
      const rows = await listRows(TABLES.users, [Query.equal('role', ['HELPER', 'MODERATOR', 'ADMIN', 'OWNER']), Query.orderDesc('createdAt'), Query.limit(100)]);
      return { status: 200, data: rows.map(userView) };
    }
    const staffRoleMatch = path.match(/^\/api\/admin\/staff\/([^/]+)\/role$/);
    if (method === 'POST' && staffRoleMatch) return { status: 200, data: await updateUserRole(user, decodeURIComponent(staffRoleMatch[1]), req, ip) };
    const staffActivityMatch = path.match(/^\/api\/admin\/staff\/([^/]+)\/activity$/);
    if (method === 'GET' && staffActivityMatch) return { status: 200, data: await listAudit([Query.equal('actorId', decodeURIComponent(staffActivityMatch[1]))]) };
    if (method === 'GET' && path === '/api/admin/audit-log') return { status: 200, data: await listAudit() };
    if (method === 'POST' && path === '/api/admin/vote/simulate') {
      const input = validated(voteSchema.omit({ idempotencyKey: true }), { ...bodyOf(req), idempotencyKey: undefined });
      const result = await awardVote({
        username: input.username,
        site: input.site,
        idempotencyKey: idempotencyHash([user.id, input.username.toLowerCase(), input.site, String(Date.now())]),
        actorId: user.id,
        ip,
        rewardClaimed: false,
      });
      await audit(user.id, 'vote.simulated', 'player', result.player?.id || null, { username: input.username, site: input.site }, ip);
      return { status: 201, data: result };
    }
    if (method === 'POST' && path === '/api/admin/announcements') {
      const input = validated(announcementSchema, bodyOf(req));
      const now = new Date().toISOString();
      const row = await createRow(TABLES.announcements, {
        message: input.message,
        active: input.active,
        expiresAt: input.expiresAt || null,
        createdAt: now,
        updatedAt: now,
      });
      await audit(user.id, 'announcement.created', 'announcement', row.$id, { active: row.active }, ip);
      return { status: 201, data: announcementView(row) };
    }
    if (method === 'GET' && path === '/api/admin/logs') return { status: 200, data: await listAudit() };
  }

  throw new ApiError(404, 'ROUTE_NOT_FOUND', 'The requested API route does not exist.');
}

export async function handleRequest(req, res, _log, error) {
  const requestOrigin = req.headers?.origin || req.headers?.Origin || '';
  const allowedOrigin = requestOrigin === SITE_ORIGIN ? requestOrigin : SITE_ORIGIN;
  const corsHeaders = {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Appwrite-User-JWT, X-Appwrite-Key, X-Webhook-Secret',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': 'no-store',
  };

  if (req.method === 'OPTIONS') return res.empty(204, corsHeaders);

  try {
    const result = await dispatch(req);
    return res.json({ ok: true, data: result.data, meta: { timestamp: new Date().toISOString() } }, result.status, { ...corsHeaders, ...(result.headers || {}) });
  } catch (caught) {
    const normalized = caught instanceof ApiError ? caught : null;
    if (!normalized) error('A request failed. The response was sanitized.');
    const status = normalized?.status || (caught && typeof caught === 'object' && 'code' in caught && caught.code === 409 ? 409 : 500);
    const code = normalized?.code || (status === 409 ? 'CONFLICT' : 'INTERNAL_ERROR');
    const message = normalized?.message || (status === 409 ? 'The requested record conflicts with existing data.' : 'The request could not be completed.');
    return res.json({ ok: false, data: null, error: { code, message }, meta: { timestamp: new Date().toISOString() } }, status, corsHeaders);
  }
}
