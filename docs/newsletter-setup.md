# Newsletter tracking

Deployed to Cloudflare on October 22, 2026:
https://seo-notebook.mike-66d.workers.dev.

The Worker, D1 database, R2 bucket, and import queue are deployed. The Google key
is installed as a Worker secret, and a dedicated production MCP agent is
connected. The browser dashboard and REST API require Cloudflare Access sign-in.
The MCP endpoint bypasses the Access login and requires its own agent bearer
token; anonymous MCP requests return 401.

Production imports run daily at 07:00 UTC (3 a.m. Eastern during daylight saving
time, 2 a.m. in winter). Initial production imports cover the latest 28 days in
bounded batches; the local notebook retains the earlier 16-month import.

| Site | Timezone | GA4 property | Measurement ID |
| --- | --- | --- | --- |
| novathisweek.com | America/New_York | 543504315 | G-C6WBNNZ060 |
| newportnewsletter.com | America/New_York | 547186369 | G-NBCD5YGRCN |
| stufftodoinutah.com | America/Denver | 548151257 | G-ERME16NKE0 |

Each site is connected to its matching `sc-domain:` Search Console property and
numeric GA4 property in **live** mode. These IDs were verified through the Google
property discovery endpoint using the supplied service account. Google access
uses the existing read-only scopes. The key is in gitignored `.dev.vars`, with
owner-only file permissions. Production stores the key only as a Worker secret.
No Google credentials are stored in D1 or committed.

## Production maintenance

Use the ignored `wrangler.production.toml` for production commands. It pins the
account, database, bindings, and Access settings; the shared `wrangler.toml` is
for the upstream defaults and local development. Deployment was explicitly
authorized by Mike in this setup chat despite the repository's default ban.

```sh
npx wrangler d1 migrations apply DB -c wrangler.production.toml --remote
npx wrangler deploy -c wrangler.production.toml
```

Never use the default `npm run deploy` for this production instance: it uses the
shared config and would overwrite the private instance's settings. Run
`npm run check` before code changes are deployed. Keep `.dev.vars`,
`wrangler.production.toml`, `.wrangler/`, and the project's private MCP config
out of commits. The production queue consumes one job at a time.

Cloudflare Access is configured with the existing `signal17.cloudflareaccess.com`
team, its existing identity provider, and the reusable **my Home access** owner
policy. The main application protects `seo-notebook.mike-66d.workers.dev`.
A second application for `seo-notebook.mike-66d.workers.dev/mcp` uses a Bypass
policy so the notebook's own agent bearer authentication handles that path.
The main application's AUD and team domain are pinned in the ignored production
config. Do not bypass the dashboard or `/v1/*`.

The local database has migrations only, without the fictional demo seed. Do not
run `npm run setup` or `npm run db:seed` on this notebook: those insert demo data.

## Local backup and development

From `/Volumes/SSD/Projects/seo-notebook`:

```sh
npm run dev:newsletters
```

The local copy is independent of Cloudflare. Keep that process running only
when using the local dashboard. Local state lives under `.wrangler/state`;
preserve it across restarts. Port 8787 is occupied by another application, so
this copy uses port 8788. Production runs without this Mac.

In another terminal, register newly published sitemap pages:

```sh
NEWSLETTER_SITES_ROOT=/Volumes/SSD/Projects/newsletter-sites npm run setup:newsletters
```

The registration command reuses existing sites/pages and continues to the next
site if one fails. It reads the public `sitemap.xml`; setting
`NEWSLETTER_SITES_ROOT` explicitly permits fallback to that site's local
`dist/sitemap.xml` if the public sitemap fails. A local build may contain URLs
whose live publication has not been verified. The first run used this fallback
for NOVA because its public sitemap returned a Cloudflare challenge. Its 97
sitemap entries resolved to 96 distinct notebook pages; Newport registered 78
pages and Utah 71. New pages on connected sites automatically queue history.

Refresh existing pages using **Imports & data → select site → Sync last 7 days**.
Repeat for each site. **Backfill 16 months** reimports history if needed; large
production backfills need to respect the account's D1 quotas and Worker limits.
Local development does not automatically run the production cron schedule;
refresh that independent copy manually. Recent days are provisional.
GA4 reports Organic Search landing-page sessions and key events.

## Agent change logging

A private project-scoped Codex MCP connection is installed at
`/Volumes/SSD/Projects/newsletter-sites/.codex/config.toml` using a dedicated
production agent named **Codex · newsletter websites (Cloudflare)**. Mike
explicitly approved its `read:metrics` and `write:changes` permissions. Its MCP
handshake, tool listing, and authenticated `list_sites` call were verified. The five tools are
`log_change`, `update_change`, `list_sites`, `list_changes`, and `get_impact`.

Start a new Codex chat in the trusted newsletter-sites project (or restart its
MCP connection) to load the new server. Project-scoped MCP configuration and HTTP
headers follow the [official OpenAI MCP documentation](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).
The local connection was backed up privately under `.wrangler/`. The parent
`newsletter-sites/AGENTS.md` tells agents to log URL-based old/new
values, keep unpublished changes planned, and preserve pending entries if the
notebook is offline. It applies to the individual site repositories too.

No historical changes were invented. Add known past edits with their real
publication dates, or begin recording changes going forward. Default scoring
compares 28 days before and after a change with a 3-day lag. Incomplete data,
low traffic, or overlapping changes can keep results inconclusive.

Dixie's Digest is excluded until its actual domain and Google properties are
confirmed; its current site config has a placeholder domain and no analytics ID.
