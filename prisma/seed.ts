import { Client, ID, Query, TablesDB } from 'node-appwrite';

const endpoint = process.env.APPWRITE_ENDPOINT ?? 'https://fra.cloud.appwrite.io/v1';
const projectId = process.env.APPWRITE_PROJECT_ID ?? '6b2685c000022b1bb5d8';
const databaseId = process.env.DATABASE_ID ?? 'zentrix-data';
const apiKey = process.env.APPWRITE_API_KEY;
const ownerDiscordId = process.env.OWNER_DISCORD_ID;

if (!apiKey) throw new Error('APPWRITE_API_KEY is required to seed ZentrixCraft.');

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const tables = new TablesDB(client);
const now = new Date().toISOString();

interface SeedUser {
  discordId: string;
  username: string;
  role: 'OWNER' | 'ADMIN' | 'MODERATOR' | 'HELPER' | 'USER';
}

async function existing(tableId: string, field: string, value: string): Promise<boolean> {
  const result = await tables.listRows({
    databaseId,
    tableId,
    queries: [Query.equal(field, value), Query.limit(1)],
  });
  return result.rows.length > 0;
}

async function createUser(user: SeedUser): Promise<string> {
  const result = await tables.listRows({ databaseId, tableId: 'users', queries: [Query.equal('discordId', user.discordId), Query.limit(1)] });
  if (result.rows[0]) return result.rows[0].$id;
  const row = await tables.createRow({
    databaseId,
    tableId: 'users',
    rowId: ID.unique(),
    data: {
      ...user,
      avatar: null,
      minecraftUuid: null,
      minecraftName: null,
      totalVotes: 0,
      voteStreak: 0,
      lastVoteAt: null,
      banned: false,
      banReason: null,
      createdAt: now,
      updatedAt: now,
    },
  });
  return row.$id;
}

async function main(): Promise<void> {
  if (!ownerDiscordId) {
    throw new Error('OWNER_DISCORD_ID must be set to the real Discord user ID that will own this network.');
  }
  const users: SeedUser[] = [
    { discordId: ownerDiscordId, username: 'ZentrixOwner', role: 'OWNER' },
    { discordId: 'seed-zentrix-admin', username: 'ZentrixAdmin', role: 'ADMIN' },
    { discordId: 'seed-zentrix-mod-01', username: 'NovaMod', role: 'MODERATOR' },
    { discordId: 'seed-zentrix-mod-02', username: 'AstraMod', role: 'MODERATOR' },
    { discordId: 'seed-zentrix-helper', username: 'EchoHelper', role: 'HELPER' },
    ...Array.from({ length: 5 }, (_, index) => ({
      discordId: `seed-zentrix-player-${index + 1}`,
      username: `NetworkPlayer${index + 1}`,
      role: 'USER' as const,
    })),
  ];
  const ids = new Map<string, string>();
  for (const user of users) ids.set(user.discordId, await createUser(user));

  const adminId = ids.get('seed-zentrix-admin');
  const playerOneId = ids.get('seed-zentrix-player-1');
  const playerTwoId = ids.get('seed-zentrix-player-2');
  if (!adminId || !playerOneId || !playerTwoId) throw new Error('Seed user creation did not return all required IDs.');

  const posts = [
    {
      slug: 'welcome-to-zentrixcraft',
      title: 'Welcome to ZentrixCraft',
      excerpt: 'A new network built around competitive modes, crossplay and a better player experience.',
      body: '## A new chapter begins\n\nWelcome to **ZentrixCraft**, a Minecraft network built for players who enjoy meaningful competition and a friendly community.\n\nExplore Lifesteal, PvP and Duels, BedWars and Arcade. Java and Bedrock players can join the same network.',
    },
    {
      slug: 'four-ways-to-play',
      title: 'Four ways to find your game',
      excerpt: 'From survival stakes to fast arcade rounds, choose the mode that fits your play style.',
      body: '## Choose your mode\n\n- **Lifesteal:** build your survival story and take on other players.\n- **PvP / Duels:** sharpen your skills in direct competition.\n- **BedWars:** coordinate with teammates and defend your bed.\n- **Arcade:** jump into short, varied games.',
    },
    {
      slug: 'community-first-network',
      title: 'A community-first network',
      excerpt: 'Player reports, appeals and bug reports now have a clear support workflow.',
      body: '## Support that keeps things moving\n\nUse the website support area to open a ticket, add context and follow replies from the staff team. Be respectful, provide useful details and keep private information out of public chat.',
    },
  ];
  for (const post of posts) {
    if (await existing('news_posts', 'slug', post.slug)) continue;
    await tables.createRow({
      databaseId,
      tableId: 'news_posts',
      rowId: ID.unique(),
      data: { ...post, coverImage: null, published: true, publishedAt: now, authorId: adminId, createdAt: now, updatedAt: now },
    });
  }

  const tickets = [
    { authorId: playerOneId, subject: 'BedWars match did not finish', category: 'BUG', body: 'The match stayed in the results state after the final team was eliminated. Please review the match flow.' },
    { authorId: playerTwoId, subject: 'Question about a punishment appeal', category: 'APPEAL', body: 'I would like to ask the staff team to review the context of a recent moderation action.' },
  ];
  for (const ticketData of tickets) {
    const duplicate = await tables.listRows({
      databaseId,
      tableId: 'tickets',
      queries: [Query.equal('authorId', ticketData.authorId), Query.equal('subject', ticketData.subject), Query.limit(1)],
    });
    if (duplicate.rows.length > 0) continue;
    const ticket = await tables.createRow({
      databaseId,
      tableId: 'tickets',
      rowId: ID.unique(),
      data: { ...ticketData, status: 'OPEN', assignedToId: ids.get('seed-zentrix-helper') ?? null, createdAt: now, updatedAt: now },
    });
    await tables.createRow({
      databaseId,
      tableId: 'ticket_messages',
      rowId: ID.unique(),
      data: { ticketId: ticket.$id, authorId: ticketData.authorId, body: ticketData.body, isStaff: false, createdAt: now, updatedAt: now },
    });
  }

  process.stdout.write('ZentrixCraft seed complete: 1 owner, 1 admin, 2 moderators, 1 helper, 5 players, 3 news posts and 2 tickets.\n');
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'ZentrixCraft seed failed.'}\n`);
  process.exitCode = 1;
});
