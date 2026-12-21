export const USER_ROLES = ['USER', 'HELPER', 'MODERATOR', 'ADMIN', 'OWNER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TICKET_CATEGORIES = ['BUG', 'APPEAL', 'REPORT', 'PAYMENT', 'OTHER'] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export const TICKET_STATUSES = ['OPEN', 'PENDING', 'CLOSED'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface PlayerProfile {
  id: string;
  discordId: string;
  username: string;
  avatar: string | null;
  role: UserRole;
  minecraftUuid: string | null;
  minecraftName: string | null;
  totalVotes: number;
  voteStreak: number;
  lastVoteAt: string | null;
  banned: boolean;
  banReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServerStatus {
  online: boolean;
  players: number;
  maxPlayers: number;
  version: string;
  motd: string;
  latencyMs: number | null;
}

export interface NewsPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: string | null;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  authorId: string;
  body: string;
  isStaff: boolean;
  createdAt: string;
}

export interface Ticket {
  id: string;
  authorId: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  assignedToId: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: TicketMessage[];
}

export interface Announcement {
  id: string;
  message: string;
  active: boolean;
  expiresAt: string | null;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error?: { code: string; message: string };
  meta?: Record<string, string | number | boolean>;
}

export interface SessionProfile {
  id: string;
  username: string;
  avatar: string | null;
  role: UserRole;
  minecraftName: string | null;
  totalVotes: number;
  voteStreak: number;
  banned: boolean;
}

export interface SiteConfig {
  serverAddress: string | null;
  version: string;
  gamemodes: string[];
  announcements: Announcement[];
  maintenance: boolean;
  voteSites: { id: string; name: string; url: string }[];
}
