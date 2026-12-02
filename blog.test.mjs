import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BLOG_POSTS } from './content/blog.mjs';
import { engine } from './mcp/engine.mjs';

const { FirecalcIO: IO } = engine;
const read = (path) => readFileSync(path, 'utf8');

function words(html) {
    const text = String(html)
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&[a-z#0-9]+;/gi, ' ')
        .replace(/[^A-Za-z0-9’'-]+/g, ' ')
        .trim();
    return text ? text.split(/\s+/).length : 0;
}

test('blog index, posts, feed, sitemap, and llms.txt stay in sync', () => {
    const sitemap = read('sitemap.xml');
    const llms = read('llms.txt');
    const robots = read('robots.txt');
    const index = read('blog/index.html');
    const home = read('index.html');
    const hub = read('guides/index.html');
    const headers = read('_headers');
    assert.match(robots, /Sitemap:\s*https:\/\/firecalc\.ai\/sitemap\.xml/);
    assert.match(headers, /\/blog\/rss\.xml/);
    assert.match(headers, /application\/rss\+xml/);
    assert.match(home, /href="\/blog"/);
    assert.match(home, /application\/rss\+xml/);
    assert.match(hub, /href="\/blog"/);
    assert.match(index, /rel="canonical" href="https:\/\/firecalc\.ai\/blog"/);
    assert.match(index, /application\/rss\+xml/);
    assert.match(index, /href="\/blog\/rss\.xml"/);
    assert.match(sitemap, /<loc>https:\/\/firecalc\.ai\/blog<\/loc>/);
    assert.match(llms, /https:\/\/firecalc\.ai\/blog\)/);
    assert.equal(BLOG_POSTS.length >= 4 && BLOG_POSTS.length <= 6, true);

    const rss = read('blog/rss.xml');
    assert.match(rss, /<rss version="2\.0"/);
    assert.match(rss, /rel="self"/);
    assert.doesNotMatch(read('wrangler.toml'), /^\s*pages_build_output_dir\s*=/m);

    for (const post of BLOG_POSTS) {
        const path = `/blog/${post.slug}`;
        const html = read(`blog/${post.slug}.html`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://firecalc.ai${path}">`));
        assert.match(html, new RegExp(`<meta property="og:url" content="https://firecalc.ai${path}">`));
        assert.match(html, /<meta property="og:image" content="https:\/\/firecalc\.ai\/og-image\.png">/);
        assert.match(html, /<meta name="description" content="[^"]{40,}"/);
        assert.match(html, new RegExp(`<h1 class="display">${post.h1.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h1>`));
        assert.match(html, /By <strong>FIREcalc<\/strong>/);
        assert.match(html, new RegExp(`<time datetime="${post.published}">`));
        assert.match(html, new RegExp(`<time datetime="${post.updated}">`));
        assert.match(html, /Published /);
        assert.match(html, /Updated /);
        assert.match(html, /"@type":"BlogPosting"/);
        assert.match(html, new RegExp(`"datePublished":"${post.published}"`));
        assert.match(html, new RegExp(`"dateModified":"${post.updated}"`));
        assert.match(html, /"@type":"BreadcrumbList"/);
        assert.match(html, /application\/rss\+xml/);
        assert.match(html, /href="\/blog">Blog<\/a>/);
        assert.doesNotMatch(html, /data-signup|action="\/api\/signup"/);
        assert.doesNotMatch(html, /OpenAI|1975–2020|1975-2020/i);
        const lede = html.match(/<p class="lede">([\s\S]*?)<\/p>/)[1];
        const articleStart = html.indexOf('<div class="guide-prose">');
        const article = html.slice(articleStart, html.indexOf('<nav class="guide-more"', articleStart));
        const count = words(`${lede} ${article}`);
        assert.ok(count >= 1200 && count <= 2000, `${post.slug} is ${count} words`);
        const guides = [...new Set([...article.matchAll(/href="(\/guides\/[a-z0-9-]+)"/g)].map((item) => item[1]))];
        assert.ok(guides.length >= 2 && guides.length <= 4, `${post.slug} links ${guides.length} guides in the article`);
        const links = [...html.matchAll(/href="(\/\?[^"]+)"/g)].map((item) => item[1].replace(/&amp;/g, '&'));
        assert.ok(links.length >= 1, post.slug);
        for (const link of links) {
            const parsed = IO.parseShareParams(link.replace(/^\//, ''));
            assert.equal(parsed.empty, false, link);
            assert.ok(parsed.kind === 'accumulation' || parsed.kind === 'retirement', link);
        }
        assert.match(sitemap, new RegExp(`<loc>https://firecalc.ai${path}</loc>\\s*<lastmod>${post.updated}</lastmod>`));
        assert.ok(llms.includes(`https://firecalc.ai${path}`), path);
        assert.ok(index.includes(`href="${path}"`), path);
        assert.ok(rss.includes(`<link>https://firecalc.ai${path}</link>`), path);
        assert.equal(post.related.length >= 2 && post.related.length <= 4, true);
    }

    const limits = read('blog/401k-ira-hsa-contribution-limits-2027.html');
    for (const figure of ['$25,500', '$24,500', '$7,500', '$1,100', '$8,500', '$8,000', '$11,750', '$11,250', '$4,500', '$4,400', '$9,000', '$8,750', '$75,000', '$72,000']) {
        assert.ok(limits.includes(figure), figure);
    }
    assert.match(limits, /IR-2026-136/);
    assert.match(limits, /Notice 2026-66/);
    assert.match(limits, /Revenue Procedure 2026-24/);
    assert.match(limits, /https:\/\/www\.irs\.gov\//);
    assert.doesNotMatch(limits, /\$26,000|\$23,500|\$4,150/);

    const amounts = read('blog/how-much-to-retire-at-40-45-50-or-55.html');
    assert.match(amounts, /\$1,500,000/);
    assert.match(amounts, /\$1,714,286/);
    assert.match(amounts, /divided by 0\.04/);
    assert.match(amounts, /href="\/guides\/safe-withdrawal-rate"/);

    const rule = read('blog/is-the-4-percent-rule-safe-for-early-retirees.html');
    assert.match(rule, /963 of 1,000/);
    assert.match(rule, /981 of 1,000/);
    assert.match(rule, /href="\/guides\/safe-withdrawal-rate"/);
    assert.match(rule, /not a full-history Trinity study|not a repeat of that research|does not include 1966/);

    const family = read('blog/fire-plan-for-a-family-of-four.html');
    assert.match(family, /href="\/guides\/retiring-early-with-kids"/);
    assert.match(family, /989 of 1,000/);
    assert.match(family, /irs\.gov\/taxtopics\/tc313/);

    const checklist = read('blog/year-end-fire-checklist.html');
    assert.match(checklist, /publications\/p590a/);
    assert.match(checklist, /publications\/p550/);
    assert.match(checklist, /href="\/guides\/roth-conversion-ladder"/);

    const penalty = read('blog/social-security-early-retirement-penalty-chart.html');
    assert.match(penalty, /social security early retirement penalty chart/i);
    assert.match(penalty, /\$25,560/);
    assert.match(penalty, /\$67,920/);
    assert.match(penalty, /\$2,400/);
    assert.match(penalty, /\$1,680/);
    assert.match(penalty, /32\.5%/);
    assert.match(penalty, /agereduction\.html/);
    assert.match(penalty, /earlyretire\.html/);
    assert.match(penalty, /delayret\.html/);
    assert.match(penalty, /whileworking\.html/);
    assert.match(penalty, /oact\/cola\/rtea\.html/);
    assert.match(penalty, /href="\/guides\/social-security-early-retirement"/);
    assert.match(penalty, /href="\/social-security-early-retirement-calculator\?pia=2400&amp;years=35&amp;age=62"/);
    assert.match(penalty, /ssMonthlyBenefit=2400/);
    assert.match(penalty, /ssClaimingAge=62/);
});
