import { z } from 'zod';
import { TICKET_CATEGORIES, TICKET_STATUSES, USER_ROLES } from '@/lib/types';

export const usernameSchema = z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9_]+$/);
export const voteSchema = z.object({
  username: usernameSchema,
  site: z.string().trim().min(2).max(120),
  idempotencyKey: z.string().trim().min(8).max(128),
});
export const ticketSchema = z.object({
  subject: z.string().trim().min(5).max(120),
  category: z.enum(TICKET_CATEGORIES),
  body: z.string().trim().min(10).max(5000),
});
export const replySchema = z.object({ body: z.string().trim().min(1).max(5000) });
export const roleSchema = z.object({ role: z.enum(USER_ROLES) });
export const ticketStatusSchema = z.object({ status: z.enum(TICKET_STATUSES) });
export const assignTicketSchema = z.object({ staffId: z.string().trim().min(1).max(36) });
export const noteSchema = z.object({ body: z.string().trim().min(3).max(3000) });
export const newsSchema = z.object({
  slug: z.string().trim().min(3).max(90).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(5).max(140),
  excerpt: z.string().trim().min(10).max(320),
  body: z.string().trim().min(30).max(30000),
  coverImage: z.string().url().max(1000).nullable().optional(),
  published: z.boolean().default(false),
});
export const announcementSchema = z.object({
  message: z.string().trim().min(4).max(300),
  active: z.boolean().default(true),
  expiresAt: z.string().datetime().nullable().optional(),
});
export const minecraftStatusSchema = z.object({
  online: z.boolean(),
  players: z.number().int().min(0).max(100000),
  maxPlayers: z.number().int().min(0).max(100000),
  version: z.string().max(100),
  motd: z.string().max(500),
  latencyMs: z.number().int().min(0).max(60000).nullable(),
});
