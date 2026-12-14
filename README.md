# Zebulon Commander Operating System (ZCOS)

`zebulon-hub` is the implementation repository for **ZCOS**. This README is the operational onboarding guide for developers and coding assistants. The canonical requirements remain in `SPEC.md` and `docs/specifications/`; this file explains how to find them, run the repository, and verify changes without redefining them.

If this README, existing code, historical exports, or a migration-source repository conflicts with the governing specifications, the specifications win. Report missing referenced documents or unresolved contradictions instead of inventing requirements.

## 1. Required reading for every assistant

Read these before changing architecture, ownership, routing, authentication, persistence, galaxy boundaries, Memory, Knowledge, Personal Files, or Dock behavior:

1. [`SPEC.md`](./SPEC.md) — repository-level ZCOS authority and definition of done.
2. [`docs/specifications/README.md`](./docs/specifications/README.md) — canonical documentation read order and authority rules.
3. [`ZCOS_ARCHITECTURE_FOUNDATION.md`](./docs/specifications/ZCOS_ARCHITECTURE_FOUNDATION.md) — system ownership and galaxy/domain boundaries.
4. [`ZCOS_MEMORY_ENGINE_SPECIFICATION.md`](./docs/specifications/ZCOS_MEMORY_ENGINE_SPECIFICATION.md) — canonical Memory contract.
5. [`ZCOS_KNOWLEDGE_ENGINE_REQUIREMENTS.md`](./docs/specifications/ZCOS_KNOWLEDGE_ENGINE_REQUIREMENTS.md) — canonical Knowledge contract.
6. [`ZCOS_UNIVERSAL_DOCK_SPECIFICATION.md`](./docs/specifications/ZCOS_UNIVERSAL_DOCK_SPECIFICATION.md) — locked five-control Dock contract.
7. [`ZCOS_ZAR_REPOSITORY_MIGRATION_PLAN.md`](./docs/specifications/ZCOS_ZAR_REPOSITORY_MIGRATION_PLAN.md) — migration phases, ownership rules, and verification gates.
8. [`CROSS_GALAXY_SOCIAL_MEDIA_CAPABILITY.md`](./docs/specifications/CROSS_GALAXY_SOCIAL_MEDIA_CAPABILITY.md) — coordinated social capability contract when working in that area.

The Markdown files make the contracts searchable. The source PDFs under [`docs/specifications/source-pdfs/`](./docs/specifications/source-pdfs/) remain locked source authority as described in the documentation index.

## 2. Architecture that must not be reinvented

- **One ZCOS, eight galaxies, one unified Identity.** ZCOS Auth is universal authentication; galaxies do not create independent login systems.
- **Seven shared domains in every galaxy:** Identity, Memory, Knowledge, Apps, Desk, Settings, and Portal.
- **One specialized Desk per galaxy:**

| Galaxy | Console | Desk |
| --- | --- | --- |
| ZAR | NEXYS | Operate |
| ZYNC | CANVAS | Build |
| ZETA | CONTROL | Integrity |
| ZENO | UNITE | Forum |
| ZYLO | COMPASS | Automate |
| ZWAP! | DISCOVERY | Explore |
| ZENITH | LOGOS | Scholar |
| ZILLION | PROSPER | Capital |

- **One five-button Dock per Console:** Chat, Upload, then three Desk-specific controls in the locked order. History is universal but is not a Dock button.
- **Memory and Knowledge are separate authorities.** Each has one ZCOS engine with eight galaxy partitions. Conversations are History/source evidence, not automatic long-term Memory.
- **Missing authenticated ownership fails closed.** Do not add fallback, anonymous, sender-derived, or request-body durable owners.
- **PostgreSQL is canonical production persistence** for governed ZCOS records. JSON, caches, vectors, exports, and reports are projections or migration sources unless a specification explicitly says otherwise.
- **Original personal files require private durable custody**, authenticated ownership, provenance, versions, hashes, purpose-limited access, and deletion coordination. Git and ephemeral deployment storage are not durable file authorities.
- **Preserve approved UI/UX and architecture.** Do not change visual design, create a parallel authority, or copy ZedAI topology into ZCOS merely to make a feature work.
- `xoclonholdings/ZedAI` is a **migration source only**. Its historical structure does not govern this repository.

## 3. Repository map

- `client/src/system/` — system-level ZCOS surfaces such as the constellation and Command Desk.
- `client/src/galaxies/` — the eight explicit galaxy partitions and their seven shared-domain boundaries.
- `server/` — API runtime, universal Auth, authority enforcement, routes, and services.
- `shared/` — cross-client/server contracts.
- `prisma/` — canonical database schema and migrations.
- `scripts/` — layout, intelligence-migration, database, and runtime verification.
- `docs/specifications/` — governing Markdown contracts and locked source PDFs.
- `render.yaml`, `netlify.toml`, `Dockerfile` — deployment configuration.

## 4. Run locally

### Prerequisites

- Node.js **22.12 or newer**
- PostgreSQL for persistent data and migration testing
- A Privy application secret for real sign-in flows

### Configure and install

```bash
cp .env.example .env
npm ci
npm run db:generate
```

Edit the repository-root `.env`. Both the API and Vite read this file. Never commit real secrets.

Important values:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Canonical PostgreSQL connection; required for persistence and production startup |
| `SESSION_SECRET` | Session-signing secret; required in production |
| `VITE_PRIVY_APP_ID` | Public Privy application identifier used by universal ZCOS Auth |
| `PRIVY_APP_SECRET` | Server-side Privy secret required to verify real sign-in tokens |
| `FRONTEND_URL` | Primary frontend origin |
| `ALLOWED_FRONTEND_ORIGINS` | Comma-separated origins allowed to call the API cross-origin |
| `VITE_API_BASE_URL`, `VITE_API_URL` | API origin when client and API are deployed separately; blank for local Vite proxying |
| `VITE_ZAR_APP_URL`, `ZAR_APP_URL` | ZAR application integration origin |

For a new local database, create it first and then run the Prisma development migration workflow:

```bash
npm run db:migrate
```

### Start development

```bash
npm run dev
```

This starts:

- ZCOS API at `http://localhost:5000`
- Vite client at `http://localhost:5173`

Open `http://localhost:5173`. Vite proxies `/api` requests to the API. A running shell and sign-in page do not prove that database-backed or authenticated workflows are operational; those require their real dependencies and separate verification.

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run dev:server` | Start only the development API |
| `npm run dev:client` | Start only the Vite client |
| `npm run typecheck` | Generate Prisma Client and typecheck |
| `npm test` | Run the automated tests |
| `npm run build` | Build the server and production client |
| `npm run verify` | Run all repository checks plus compiled runtime verification |
| `npm run verify:runtime` | Start the compiled server and verify API health and frontend serving |

## 5. Production startup and deployment

Run the complete verification first:

```bash
npm run verify
```

Start the compiled application:

```bash
npm start
```

`npm start` runs `scripts/prepare-database.mjs` before launching the server. A reachable, authorized `DATABASE_URL` is required. Treat migration execution as a controlled deployment action with an appropriate backup and recovery procedure, not as a harmless local setup step.

### Docker

Use a production environment file, not the development example:

```bash
docker build -t zcos .
docker run --env-file .env -p 5000:5000 zcos
```

### Render

Populate every `sync: false` value in `render.yaml`, including `DATABASE_URL`, `SESSION_SECRET`, and `PRIVY_APP_SECRET`. Render builds with `npm ci --include=dev && npm run build` and starts with `npm start`.

## 6. Safe change protocol

Before editing:

1. Read the governing specification and the relevant implementation and dependencies.
2. Identify the canonical owner of the data, route, control, or capability.
3. Determine whether the request is implemented, partial, blocked, or uncertified; code presence alone proves none of these states.
4. Make the smallest sufficient change and reuse existing systems instead of creating parallel ones.
5. Preserve approved naming, UI/UX, hierarchy, and interaction patterns unless a separate change is authorized.
6. Keep secrets, private exports, uploaded personal files, runtime artifacts, and generated bundles out of Git.
7. Do not weaken authentication, ownership, approval, provenance, or fail-closed behavior to obtain a passing result.

After editing:

1. Run the relevant focused checks.
2. Run `npm run verify` for repository-affecting changes.
3. Exercise the actual user or API path where applicable, including mobile behavior for user-facing Console changes.
4. Verify real database migration and recovery behavior when persistence changes.
5. Report exact evidence and remaining blockers. Do not claim production certification from a successful build alone.

## 7. Definition of done

A capability is complete only when its required ownership, security, runtime, recovery, and interaction paths are implemented and verified. External providers, live financial execution, background mobile activation, and other gated capabilities must remain labeled **partial**, **blocked**, or **uncertified** until their own acceptance requirements pass.

When updating verified status, record the actual commit, date, environment, checks performed, results, and unresolved limitations in the appropriate specification or implementation record. Do not rewrite locked requirements merely to match current code.
