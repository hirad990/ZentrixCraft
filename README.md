# ZentrixCraft — Zentrix Network

A complete Minecraft network website for Paper 1.21.11, with Java + Bedrock crossplay, Lifesteal, PvP / Duels, BedWars and Arcade. The site includes player profiles, votes and streaks, a leaderboard, news, support tickets and a role-protected staff control room.

## Production architecture

The production target is GitHub Pages plus the existing Appwrite project `zentrixcraft` (`6b2685c000022b1bb5d8`, Frankfurt). The public website is a statically exported Next.js App Router application. The Appwrite Function `zentrix-api` owns the server-side API, authentication verification, RBAC, rate limits, audit records and Minecraft webhooks. Appwrite TablesDB database `zentrix-data` is the production data store.

This split is intentional: GitHub Pages serves static assets and cannot execute Next.js Route Handlers, NextAuth callbacks, or Next.js middleware. Therefore the API paths in this specification run inside the Appwrite Function, not as server endpoints on the Pages host. The site uses Appwrite Discord OAuth sessions and Appwrite user JWTs in place of NextAuth v5. The function verifies those JWTs on each authenticated operation and performs role checks independently of the browser UI.

`prisma/schema.prisma` is the full PostgreSQL equivalent of the application data model for teams that later move the backend to a server-rendered host. The active deployment uses the already-provisioned Appwrite TablesDB tables, so it does not need `DATABASE_URL` or a PostgreSQL service. `prisma/seed.ts` seeds the live Appwrite data store using a server-side Appwrite API key.

### Technology

- Next.js 14 App Router, React 18 and strict TypeScript
- Tailwind CSS and accessible shadcn-style UI primitives
- Appwrite Authentication (Discord OAuth), TablesDB and Node 22 Functions
- Zod validation at the API boundary
- TanStack Query for client data, Recharts for voter visualisation
- Prisma PostgreSQL schema as the migration/reference model
- ESLint, Prettier and Vitest

## Repository structure

```text
app/                         Static App Router pages
components/                  Navigation, page layouts, tables, tickets and UI
lib/                         Typed Appwrite client, API, RBAC, validation and helpers
backend/functions/zentrix-api Appwrite Node 22 Function and API router
prisma/schema.prisma         PostgreSQL reference schema
prisma/seed.ts               Idempotent Appwrite seed script
tests/                       RBAC, vote policy, rate limit, webhook and cache tests
integrations/minecraft/      NuVotifier + Skript bridge
.github/workflows/deploy.yml GitHub Pages verification and deployment
```

## Existing Appwrite resources

The implementation targets resources already present in the specified account:

| Resource | ID |
|---|---|
| Project | `6b2685c000022b1bb5d8` |
| TablesDB database | `zentrix-data` |
| Players / staff | `users` |
| Vote history | `vote_records` |
| Tickets | `tickets` |
| Ticket messages | `ticket_messages` |
| News | `news_posts` |
| Staff notes | `staff_notes` |
| Immutable audit records | `audit_logs` |
| Announcements | `announcements` |
| Appwrite Function | `zentrix-api` |

The Function is configured for Node 22. Each execution uses Appwrite’s request-scoped `x-appwrite-key` header to initialize TablesDB access; no permanent API key is embedded in the deployment. Its `DATABASE_ID` variable must remain `zentrix-data`. Keep `WEBHOOK_SECRET` secret and never add it to a `NEXT_PUBLIC_*` variable.

## Local development

Requirements: Node.js 22, pnpm 10.27+, and access to the Appwrite project.

```bash
corepack enable
pnpm install
cp .env.example .env.local
pnpm dev
```

Set these browser-safe variables in `.env.local`:

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_BASE_PATH=
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://fra.cloud.appwrite.io/v1
NEXT_PUBLIC_APPWRITE_PROJECT_ID=6b2685c000022b1bb5d8
NEXT_PUBLIC_APPWRITE_FUNCTION_ID=zentrix-api
```

Add `localhost` as a Web platform in Appwrite. For local OAuth, the success and failure URLs must use `http://localhost:3000/login/`.

### Appwrite Discord OAuth

1. Open Appwrite Console → project `zentrixcraft` → Auth → Settings → OAuth2 providers.
2. Enable Discord and enter the Discord application Client ID and Client Secret. Those provider credentials are configured in Appwrite, not placed in the website bundle.
3. Set the OAuth callback URL shown by Appwrite in the Discord application's OAuth2 redirect settings.
4. Add Web platforms for `hirad990.github.io` and `localhost` under project Platforms.
5. Allow the website URL `https://hirad990.github.io/ZentrixCraft` and the local development URL in the Appwrite platform configuration.
6. The frontend requests only Discord `identify` and `email` scopes.

On first successful sign-in, the function creates a player row. The account receives `OWNER` only when its verified Discord provider ID exactly matches `OWNER_DISCORD_ID`; when that variable is unset, every new account receives `USER`. Configure the real owner ID and run the seed script before enabling public sign-in. Never seed a guessed Discord ID.

## Environment configuration

The root `.env.example` lists the complete variable contract. Browser variables are prefixed with `NEXT_PUBLIC_`; all Appwrite API keys, Minecraft hostnames, owner IDs and shared webhook secrets stay on the server.

| Variable | Runtime | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Website | Canonical static site URL |
| `NEXT_PUBLIC_BASE_PATH` | Website | `/ZentrixCraft` for GitHub Pages; empty for root-hosted builds |
| `NEXT_PUBLIC_APPWRITE_ENDPOINT` | Website | Frankfurt Appwrite endpoint |
| `NEXT_PUBLIC_APPWRITE_PROJECT_ID` | Website | Appwrite project ID |
| `NEXT_PUBLIC_APPWRITE_FUNCTION_ID` | Website | Function used for API requests |
| `APPWRITE_API_KEY` | Seed only | Short-lived/operator-managed key with only the required database read/write scopes; never configure this in the browser or Function source |
| `DATABASE_ID` | Function / seed | `zentrix-data` |
| `WEBHOOK_SECRET` | Function + Minecraft server | Random shared secret checked with `timingSafeEqual` |
| `OWNER_DISCORD_ID` | Function / seed | Optional Discord ID for the designated owner |
| `MC_HOST` | Function | Private Java server hostname; never returned by public APIs |
| `MC_PORT` | Function | Java status port, normally `25565` |
| `MC_PUBLIC_ADDRESS` | Function | Public address displayed on `/play` |
| `VOTE_SITES` | Function | JSON array of HTTPS vote-listing links shown on `/vote` |
| `SITE_ORIGIN` | Function | `https://hirad990.github.io` (origin only, without `/ZentrixCraft`) |
| `SITE_PATH` | Function | `/ZentrixCraft` |
| `MAINTENANCE_MODE` | Function | Set to `true` to enable the maintenance flag |
| `DATABASE_URL` | Prisma reference | PostgreSQL connection for a later migration |
| `NEXTAUTH_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Future SSR migration | Retained for a server-rendered NextAuth deployment; not used by the GitHub Pages build |

## Deploy the Appwrite Function

The repository contains the complete Function source under `backend/functions/zentrix-api`. The function ID `zentrix-api` is already deployed to the configured project. For a replacement deployment, upload the contents of that directory using Appwrite Console → Functions → ZentrixCraft API → Deployments, with:

- Runtime: Node.js 22
- Entrypoint: `src/index.js`
- Build commands: `npm install --omit=dev`
- Execution permission: `Any` (public routes are public; protected routes still verify Appwrite user JWTs and role on the server)
- Scopes: `users.read`, `databases.read`, `tables.read`, `rows.read`, `rows.write`

Set or verify the Function variables:

```dotenv
DATABASE_ID=zentrix-data
SITE_ORIGIN=https://hirad990.github.io
SITE_PATH=/ZentrixCraft
MC_PORT=25565
```

The live Appwrite Function has a secret `WEBHOOK_SECRET` variable. Keep it secret and rotate it in Appwrite and in the private Minecraft configuration together if it is ever exposed. Set `VOTE_SITES` to a JSON array containing only actual HTTPS listing URLs for ZentrixCraft; an empty array hides the links rather than showing fabricated vote pages. Set `MC_HOST` to the private Java status host and `MC_PUBLIC_ADDRESS` to the join address shown to players. Do not copy the private host or secret into the public frontend variables. If the status request fails or the status probe cannot confirm the server is online, the website displays “Server under construction or being updated” instead of a raw error or an offline warning.

The Function router supports the specified API paths by setting the Appwrite execution `path` and `method`. The browser SDK sends a synchronous Function execution and reads the `{ ok, data, error?, meta? }` envelope.

## Seed data

The seed command creates exactly one configured owner, one seed administrator, two seed moderators, one seed helper, five seed player rows, three published news posts, and two tickets with their opening messages. It is idempotent: existing Discord IDs, article slugs and ticket author/subject pairs are reused.

```bash
APPWRITE_ENDPOINT=https://fra.cloud.appwrite.io/v1 \
APPWRITE_PROJECT_ID=6b2685c000022b1bb5d8 \
DATABASE_ID=zentrix-data \
APPWRITE_API_KEY='server-side-key' \
OWNER_DISCORD_ID='real-discord-user-id' \
pnpm seed
```

The non-owner seed accounts use reserved `seed-zentrix-*` Discord IDs and are demonstration staff/player records, not OAuth login identities. Remove those seed rows after verification if the live directory should contain only actual community accounts. The Function's first-login owner bootstrap remains available for an unseeded database.

## API contract

All responses use an envelope:

```json
{
  "ok": true,
  "data": {},
  "meta": { "timestamp": "2026-12-19T12:00:00.000Z" }
}
```

Errors use `ok: false`, `data: null` and an `error` object containing a stable code and safe message. Unexpected errors never return stack traces. Protected browser requests include an Appwrite user JWT in `X-Appwrite-User-JWT`.

### Public endpoints

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | Public |
| GET | `/api/config` | Public |
| GET | `/api/status` | Public; server status cached for 30 seconds |
| GET | `/api/player/[username]` | Public; username verified against Mojang |
| POST | `/api/vote` | Public; Zod validation, Mojang verification, 12-hour site cooldown, idempotency key and audit entry |
| GET | `/api/leaderboard` | Public |
| GET | `/api/news` | Public; published posts only |
| GET | `/api/news/[slug]` | Public; published post only |
| GET | `/api/tickets` | Appwrite session required; own tickets, or one ticket by `?id=` |
| POST | `/api/tickets` | Session required; five tickets per hour and least-loaded staff assignment |
| POST | `/api/tickets/[id]/reply` | Session required; owner or staff |
| POST | `/api/tickets/[id]/close` | Session required; owner or staff |

### Staff endpoints

Every `/api/admin/*` endpoint requires `MODERATOR` or higher inside the Function. `ADMIN` and `OWNER` role changes follow the hierarchy policy. Mutations write an audit row; audit records have no update/delete route.

| Method | Path |
|---|---|
| GET | `/api/admin/stats` |
| GET | `/api/admin/users` |
| GET | `/api/admin/users/[userId]` |
| PATCH | `/api/admin/users/[userId]/role` |
| POST | `/api/admin/users/[userId]/note` |
| GET | `/api/admin/tickets` |
| POST | `/api/admin/tickets/[id]/assign` |
| PATCH | `/api/admin/tickets/[id]/status` |
| GET | `/api/admin/news` |
| POST | `/api/admin/news` |
| PUT | `/api/admin/news/[id]` |
| DELETE | `/api/admin/news/[id]` |
| GET | `/api/admin/staff` |
| POST | `/api/admin/staff/[id]/role` |
| GET | `/api/admin/staff/[id]/activity` |
| GET | `/api/admin/audit-log` |
| POST | `/api/admin/vote/simulate` |
| POST | `/api/admin/announcements` |
| GET | `/api/admin/logs` |

### Minecraft webhooks

Both webhook routes require the `X-Webhook-Secret` header and are protected by a constant-time comparison. They have independent request limits.

| Method | Path | Payload |
|---|---|---|
| POST | `/api/minecraft/vote` | `{ "username": "Steve", "site": "topg" }` |
| POST | `/api/minecraft/status` | `{ "online": true, "players": 14, "maxPlayers": 100, "version": "Paper 1.21.11", "motd": "ZentrixCraft", "latencyMs": 32 }` |

## NuVotifier + Skript integration

The ready-to-load event listener is in `integrations/minecraft/zentrix-vote.sk`. It uses `skript-reflect` to receive NuVotifier's `VotifierEvent`, and Reqn to send the HTTPS request. Install Paper-compatible versions of NuVotifier, Skript, `skript-reflect` and [Reqn](https://github.com/btk5h/reqn) on the server, restart, and then place the bridge script in `plugins/Skript/scripts/`. The `VotifierEvent` listener uses the `skript-reflect` Java event syntax documented in the [Skript Votifier integration reference](https://www.skriptsuite.com/templates/voting-rewards).

Store the shared secret in the server's private Skript variables; do not commit it. The bridge expects `{zentrix.webhook-secret}` to be set by a private server-only script. After the Appwrite execution has returned an accepted `201` response for the vote, the sample bridge grants one emerald; change that server-side command to the reward configured for your network. The event payload sends the Minecraft username and vote service name to the Appwrite Function. The Function validates the Mojang profile, prevents repeated votes, updates the player's streak and vote totals, marks webhook-delivered rewards as claimed, and writes the audit record.

A direct execution request has this shape:

```bash
curl --request POST 'https://fra.cloud.appwrite.io/v1/functions/zentrix-api/executions' \
  --header 'X-Appwrite-Project: 6b2685c000022b1bb5d8' \
  --header 'Content-Type: application/json' \
  --data '{"method":"POST","path":"/api/minecraft/vote","async":false,"headers":{"X-Webhook-Secret":"your-private-shared-secret"},"body":"{\"username\":\"Steve\",\"site\":\"topg\"}"}'
```

Use the same execution format for `/api/minecraft/status`. Status events can come from a server-side scheduler or status plugin. Do not pass `MC_HOST` or the Appwrite API key in the webhook body.

## GitHub Pages deployment

The workflow at `.github/workflows/deploy.yml` runs lint, TypeScript, Vitest and the static Next.js build before publishing `out/` to GitHub Pages.

1. In GitHub, open `hirad990/ZentrixCraft` → Settings → Pages.
2. Set the source to **GitHub Actions**.
3. Push to `main` or run **Publish ZentrixCraft to GitHub Pages** from Actions.
4. The generated website is served at `https://hirad990.github.io/ZentrixCraft/`.

The build sets `basePath` to `/ZentrixCraft`; local builds use the root path. The `public/404.html` redirect maps GitHub Pages deep links for news, support tickets and staff user details to pre-rendered route shells with query-string identifiers. The route data is loaded from Appwrite after the page opens.

## Docker deployment option

Docker builds the same static export and serves it with Nginx:

```bash
docker build -t zentrixcraft-web .
docker run --rm -p 8080:80 zentrixcraft-web
```

The Docker build uses the root-hosted static path. The API remains on Appwrite; the container does not contain Appwrite API keys or Minecraft server credentials.

## Quality commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm build:pages
```

The CI workflow runs the first four checks relevant to the GitHub Pages output (using `pnpm build:pages` for the deployment artifact). Run `pnpm format:check` to verify formatting.

## Operational security

- Only `NEXT_PUBLIC_*` Appwrite endpoint/project identifiers enter the browser bundle.
- Server-side Appwrite keys, `MC_HOST`, `OWNER_DISCORD_ID` and `WEBHOOK_SECRET` remain Function/seed environment variables.
- Appwrite user JWTs are sent per request; the server checks identity and role on protected operations.
- Each input-bearing POST, PUT and PATCH route is validated with Zod.
- Mojang API checks are performed server-side; the website never trusts a submitted Minecraft UUID.
- Webhook shared-secret comparison uses Node.js `timingSafeEqual`.
- Audit records are append-only from the application API.
- News MDX is rendered as sanitized Markdown; executable MDX components are not evaluated.
- Private server hostnames are not included in public config or status responses.

## Migration to a server-rendered Next.js host

For a later Vercel/Node deployment that must use Next.js Route Handlers, NextAuth v5 and PostgreSQL directly, move the Function dispatchers to `app/api/**/route.ts`, connect Prisma to PostgreSQL, implement a server-side session adapter, and move the website off GitHub Pages. The current Pages/Appwrite topology avoids pretending that a static host can run server-side Next.js code.
