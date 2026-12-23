// Register real newsletter sites/pages in a local notebook; never seed demo metrics.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const sites = [
    { domain: 'novathisweek.com', name: 'NOVA This Week', timezone: 'America/New_York', repo: 'novathisweek-site' },
    { domain: 'newportnewsletter.com', name: 'Newport News This Week', timezone: 'America/New_York', repo: 'newportnewsletter-site' },
    { domain: 'stufftodoinutah.com', name: 'Stuff To Do In Utah', timezone: 'America/Denver', repo: 'stufftodoinutah-site' },
];
const notebook = new URL(process.env.SEO_NOTEBOOK_URL ?? 'http://127.0.0.1:8788');
if (notebook.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(notebook.hostname)
    || notebook.username || notebook.password || notebook.pathname !== '/' || notebook.search || notebook.hash)
    throw new Error('SEO_NOTEBOOK_URL must be a local HTTP origin');
const origin = notebook.origin;
const localRoot = process.env.NEWSLETTER_SITES_ROOT;

async function api(path, data) {
    const response = await fetch(origin + path, {
        method: data ? 'POST' : 'GET',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
        signal: AbortSignal.timeout(60_000),
    });
    const result = await response.json().catch(() => {
        throw new Error(`${origin}${path} did not return JSON; check the notebook URL and port`);
    });
    if (!response.ok)
        throw new Error(`${path}: ${result.error ?? response.status}`);
    return result;
}

async function sitemap(site) {
    let xml;
    let source = 'live sitemap';
    try {
        const response = await fetch(`https://${site.domain}/sitemap.xml`, {
            signal: AbortSignal.timeout(30_000),
        });
        if (!response.ok)
            throw new Error(`HTTP ${response.status}`);
        xml = await response.text();
        if (!xml.includes('<urlset'))
            throw new Error('Expected a sitemap URL set');
    }
    catch (error) {
        if (!localRoot)
            throw error;
        const file = resolve(localRoot, site.repo, 'dist/sitemap.xml');
        xml = await readFile(file, 'utf8');
        source = `local build (${file}); live publication not verified`;
    }
    const urls = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map(match => {
        const url = new URL(match[1].trim().replaceAll('&amp;', '&'));
        if (url.protocol !== 'https:' || url.hostname.replace(/^www\./, '') !== site.domain
            || url.username || url.password)
            throw new Error(`Unexpected sitemap URL: ${url}`);
        url.search = '';
        url.hash = '';
        return url.toString();
    });
    if (!urls.length)
        throw new Error(`No URLs in ${site.domain} sitemap`);
    return { urls: [...new Set(urls)], source };
}

const identity = await api('/v1/me');
if (identity.auth !== 'local')
    throw new Error('This setup command requires the local notebook with Access unset');

const existing = await api('/v1/clients');
let failed = false;
for (const site of sites) {
    try {
        // Resolve the sitemap before creating anything, then reuse existing records on reruns.
        const { urls, source } = await sitemap(site);
        const client = existing.find(row => row.domain === site.domain)
            ?? await api('/v1/clients', {
                domain: site.domain, name: site.name, timezone: site.timezone,
            });
        const context = await api(`/v1/clients/${client.id}/context`);
        const known = new Set(context.pages.map(page => page.url));
        let added = 0;
        for (const url of urls) {
            if (known.has(url))
                continue;
            const page = await api('/v1/pages', { client_id: client.id, url });
            known.add(page.url);
            if (!page.existing)
                added++;
        }
        console.log(`${site.name}: ${urls.length} sitemap URLs, ${added} pages added; ${source}`);
    }
    catch (error) {
        failed = true;
        console.error(`${site.name}: ${error.message}`);
    }
}
if (failed)
    process.exitCode = 1;
