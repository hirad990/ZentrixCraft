export const DATABASE_ID = process.env.DATABASE_ID || 'zentrix-data';
export const TABLES = Object.freeze({
  users: 'users',
  votes: 'vote_records',
  tickets: 'tickets',
  messages: 'ticket_messages',
  news: 'news_posts',
  notes: 'staff_notes',
  audit: 'audit_logs',
  announcements: 'announcements',
});
export const ROLE_LEVEL = Object.freeze({ USER: 0, HELPER: 1, MODERATOR: 2, ADMIN: 3, OWNER: 4 });
export const TICKET_STATUSES = Object.freeze(['OPEN', 'PENDING', 'CLOSED']);
export const TICKET_CATEGORIES = Object.freeze(['BUG', 'APPEAL', 'REPORT', 'PAYMENT', 'OTHER']);
export const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://hirad990.github.io';
export const SITE_PATH = process.env.SITE_PATH || '/ZentrixCraft';
export const SERVER_VERSION = 'Paper 1.21.11';
