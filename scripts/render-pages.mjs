// Writes the static guide and calculator pages. Run from the repo root:
//   node scripts/render-pages.mjs
// Cloudflare Pages serves the HTML this writes. It does not run this script.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, buildPages } from '../content/pages.mjs';
import { BLOG_POSTS } from '../content/blog.mjs';
import {
    PLANS, SEED, money, runSavings, runRetirement, runPacks, sharePath, swrPlan,
    claimingBenefit, portfolioMix, baseRetirement
} from '../content/scenarios.mjs';
import { CONSENT_TEXT } from '../functions/_lib/signup.js';

const DATE = '2026-11-23';
const OG = 'https://firecalc.ai/og-image.png';
const OG_ALT = 'FIREcalc: a savings path chart rising toward a dashed goal line, on a warm off-white background.';

const saveCache = new Map();
const retireCache = new Map();

function S(id) {
    if (!saveCache.has(id)) saveCache.set(id, runSavings(PLANS[id]));
    return saveCache.get(id);
}
function R(id) {
    if (!retireCache.has(id)) retireCache.set(id, runRetirement(PLANS[id]));
    return retireCache.get(id);
}
function swr(withdrawal, horizon, mode) {
    const key = `${withdrawal}:${horizon}:${mode}`;
    if (!retireCache.has(key)) retireCache.set(key, runRetirement(swrPlan(withdrawal, horizon, mode)));
    return retireCache.get(key);
}
function link(kind, id, extra) {
    let plan;
    if (id == null) plan = extra;
    else if (extra && typeof extra === 'object') plan = { ...PLANS[id], ...extra };
    else plan = PLANS[id];
    return sharePath(kind, plan);
}

const pages = buildPages({
    SEED, money, S, R, swr, swrPlan, link,
    packs: (id) => runPacks(PLANS[id]),
    mix: (year) => portfolioMix(year, 0.6),
    claim: claimingBenefit
});

function esc(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function href(value) {
    return String(value).replace(/&/g, '&amp;');
}
function strip(value) {
    return String(value).replace(/<[^>]+>/g, '');
}

const BRAND = `<a class="brand" href="/" aria-label="FIREcalc home"><svg class="brand-mark" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><defs><linearGradient id="brandSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBC77A"/><stop offset="1" stop-color="#EE8F3A"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="#0F7B6C"/><circle cx="16" cy="19.5" r="7.5" fill="url(#brandSun)"/><rect x="3" y="19.5" width="26" height="10" fill="#0F7B6C"/><path d="M5.5 24.5l5.5-2.8 4.6 1.8 5.6-5.4 5.3-2.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="brand-name">FIREcalc</span></a>`;

const CALCULATOR_LINKS = [
    ['/', 'Calculator'],
    ['/fire-number-calculator', 'FIRE number'],
    ['/lean-fire-calculator', 'Lean FIRE'],
    ['/chubby-fire-calculator', 'Chubby FIRE'],
    ['/fat-fire-calculator', 'Fat FIRE'],
    ['/coast-fire-calculator', 'Coast FIRE'],
    ['/barista-fire-calculator', 'Barista FIRE'],
    ['/early-retirement-calculator', 'Early retirement'],
    ['/social-security-early-retirement-calculator', 'Social Security'],
    ['/4-percent-rule', '4% rule income']
];

function calculatorNav() {
    const links = CALCULATOR_LINKS.map(([path, label]) => `<a href="${path}">${label}</a>`).join('');
    return `<nav class="footer-calcs" aria-label="Calculators"><strong>Calculators</strong>${links}</nav>`;
}

function siteFooter() {
    return `<footer class="hub-footer"><nav aria-label="Footer"><a href="/">Calculator</a><a href="/guides">Guides</a><a href="/blog">Blog</a><a href="/ai">Agent &amp; plugins</a><a href="/llms-full.txt">Methodology</a><a href="/privacy-policy.html">Privacy</a><a href="/unsubscribe">Unsubscribe</a></nav>${calculatorNav()}<p>FIREcalc is a planning sketch, not financial advice. Calculations run in your browser. A share link you choose to email is stored only if you opt in.</p></footer>`;
}

function jsonLd(page, faqs) {
    const url = `https://firecalc.ai${page.path}`;
    const crumbs = page.parent
        ? [
            { '@type': 'ListItem', position: 1, name: 'FIREcalc', item: 'https://firecalc.ai/' },
            { '@type': 'ListItem', position: 2, name: page.parent.name, item: `https://firecalc.ai${page.parent.href}` },
            { '@type': 'ListItem', position: 3, name: page.h1, item: url }
        ]
        : page.kind === 'hub'
        ? [
            { '@type': 'ListItem', position: 1, name: 'FIREcalc', item: 'https://firecalc.ai/' },
            { '@type': 'ListItem', position: 2, name: 'Guides', item: url }
        ]
        : page.kind === 'guide'
            ? [
                { '@type': 'ListItem', position: 1, name: 'FIREcalc', item: 'https://firecalc.ai/' },
                { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://firecalc.ai/guides' },
                { '@type': 'ListItem', position: 3, name: page.h1, item: url }
            ]
            : [
                { '@type': 'ListItem', position: 1, name: 'FIREcalc', item: 'https://firecalc.ai/' },
                { '@type': 'ListItem', position: 2, name: page.h1, item: url }
            ];
    const graph = [
        {
            '@type': page.kind === 'hub' ? 'CollectionPage' : 'WebPage',
            '@id': url,
            name: page.h1,
            url,
            description: page.description,
            isPartOf: { '@type': 'WebSite', name: 'FIREcalc', url: 'https://firecalc.ai/' }
        },
        {
            '@type': 'Article',
            headline: page.h1,
            description: page.description,
            datePublished: DATE,
            dateModified: DATE,
            author: { '@type': 'Organization', name: 'FIREcalc', url: 'https://firecalc.ai/' },
            publisher: { '@type': 'Organization', name: 'FIREcalc', url: 'https://firecalc.ai/' },
            image: OG,
            mainEntityOfPage: url
        },
        { '@type': 'BreadcrumbList', itemListElement: crumbs },
        {
            '@type': 'FAQPage',
            mainEntity: faqs.map(item => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: { '@type': 'Answer', text: strip(item.a) }
            }))
        }
    ];
    if (page.kind === 'hub') {
        const items = page.groups.flatMap((group) => group[2]);
        graph.push({
            '@type': 'ItemList',
            itemListElement: items.map((id, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: CARDS[id][1],
                url: `https://firecalc.ai${CARDS[id][0]}`
            }))
        });
    }
    return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function relatedNav(page) {
    if (!page.cards.length) return '';
    const items = page.cards.map(item => `<li><a class="guide-card" href="${item.href}"><strong>${esc(item.title)}</strong><span>${esc(item.blurb)}</span></a></li>`).join('');
    return `<nav class="guide-more" aria-label="More guides"><h2>Related guides</h2><ul class="guide-grid">${items}</ul><p><a href="/guides">All guides</a></p></nav>`;
}

function signup(page) {
    if (!page.source || !page.primary) return '';
    const plan = `https://firecalc.ai${page.primary}`;
    return `<form class="plan-signup" id="email-plan" data-signup action="/api/signup" method="post" data-source="${esc(page.source)}">
            <h2 id="signup-title">Email me my plan</h2>
            <p class="signup-note">Save the example plan linked above. A monthly re-check is why the list exists. Sending is not connected yet, so this only stores the signup. Open the calculator, change the numbers, and save again from the results if you want your own link instead.</p>
            <div class="signup-hp" aria-hidden="true"><label>Company website <input type="text" name="fc_website" tabindex="-1" autocomplete="off" value=""></label></div>
            <div class="signup-row">
                <label class="sr-only" for="email-${esc(page.source)}">Email</label>
                <input id="email-${esc(page.source)}" type="email" name="email" required maxlength="254" autocomplete="email" inputmode="email" placeholder="you@example.com">
                <button type="submit" class="btn btn-primary">Save my plan link</button>
            </div>
            <label class="signup-consent"><input type="checkbox" name="consent" value="yes" required><span>${esc(CONSENT_TEXT)}</span></label>
            <input type="hidden" name="source" value="${esc(page.source)}">
            <input type="hidden" name="plan_url" value="${href(plan)}">
            <input type="hidden" name="return_to" value="${esc(page.path)}">
            <p class="signup-status" role="status"></p>
            <p class="signup-fine">Delete it anytime on the <a href="/unsubscribe">unsubscribe page</a>. Details are in the <a href="/privacy-policy.html">privacy policy</a>.</p>
        </form>`;
}

function latestBlogDate() {
    return BLOG_POSTS.reduce((latest, post) => (post.updated > latest ? post.updated : latest), '2026-11-30');
}

function formatDate(iso) {
    const [year, month, day] = iso.split('-').map(Number);
    const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return `${names[month - 1]} ${day}, ${year}`;
}

function rfc822(iso) {
    return new Date(`${iso}T12:00:00Z`).toUTCString();
}

function xml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function blogCards() {
    return BLOG_POSTS.map((post) => `<li><a class="guide-card" href="/blog/${post.slug}"><strong>${esc(post.h1)}</strong><span>${esc(formatDate(post.published))} · ${esc(post.card)}</span></a></li>`).join('');
}

function render(page) {
    if (page.kind === 'hub' && !page.body.includes('href="/blog"')) {
        const section = `<section class="guide-group"><h2>Blog</h2><p>Dated notes that sit next to these guides. A guide stays the reference page. A post names the day it was written, then opens the same calculator.</p><ul class="guide-grid">${blogCards()}</ul><p><a href="/blog">All posts</a></p></section>`;
        page = { ...page, body: page.body.replace('<h2>Questions people ask next</h2>', section + '<h2>Questions people ask next</h2>') };
    }
    const url = `https://firecalc.ai${page.path}`;
    const buttons = (page.links || []).map(item => `<a class="btn ${item.ghost ? 'btn-ghost' : 'btn-primary'}" href="${href(item.href)}">${esc(item.label)}</a>`).join('');
    const crumb = page.parent
        ? `<a href="/">FIREcalc</a> · <a href="${esc(page.parent.href)}">${esc(page.parent.name)}</a> · <span aria-current="page">${esc(page.crumb)}</span>`
        : page.kind === 'hub'
        ? `<a href="/">FIREcalc</a> · <span aria-current="page">Guides</span>`
        : page.kind === 'guide'
            ? `<a href="/">FIREcalc</a> · <a href="/guides">Guides</a> · <span aria-current="page">${esc(page.crumb)}</span>`
            : `<a href="/">FIREcalc</a> · <a href="/guides">Guides</a> · <span aria-current="page">${esc(page.crumb)}</span>`;
    const faqs = page.faqs.map(item => ({ q: item.q, a: item.a }));
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(page.title)}</title>
    <link rel="canonical" href="${url}">
    <link rel="alternate" type="application/rss+xml" title="FIREcalc blog" href="https://firecalc.ai/blog/rss.xml">
    <link rel="describedby" href="/llms.txt" type="text/plain">
    <meta name="description" content="${esc(page.description)}">
    <meta property="og:title" content="${esc(page.title)}">
    <meta property="og:description" content="${esc(page.description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="FIREcalc">
    <meta property="og:image" content="${OG}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(OG_ALT)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="${OG}">
    <meta name="twitter:title" content="${esc(page.title)}">
    <meta name="twitter:description" content="${esc(page.description)}">
    <meta name="theme-color" content="#FAF8F4">
    <script type="application/ld+json">
    ${jsonLd(page, faqs)}
    </script>
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-57CCGCXNJT"></script>
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-57CCGCXNJT');
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..650&family=Inter:wght@400..700&display=swap" rel="stylesheet">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icon-192x192.png">
    <link rel="manifest" href="/manifest.json">
    <link rel="stylesheet" href="/styles.css?v=16">
</head>
<body class="hub-page">
    <a href="#main" class="skip-to-content">Skip to content</a>
    <div class="sky" aria-hidden="true"></div>
    <header class="app-header" role="banner">
        <div class="header-inner">
            ${BRAND}
            <nav class="tabs" aria-label="Site">
                <a class="tab" href="/">Calculator</a>
                <a class="tab" href="/guides"${page.kind === 'hub' ? ' aria-current="page"' : ''}>Guides</a>
                <a class="tab" href="/blog">Blog</a>
                <a class="tab" href="/ai"><span class="lbl-long">Agent &amp; plugins</span><span class="lbl-short">Agents</span></a>
            </nav>
            <div class="header-actions"><a class="header-link" href="/llms-full.txt">Methodology</a></div>
        </div>
    </header>
    <main id="main" class="hub guide" tabindex="-1">
        <nav class="crumbs" aria-label="Breadcrumb">${crumb}</nav>
        <div class="intro">
            <p class="eyebrow"><span class="eyebrow-dot"></span>${esc(page.eyebrow)}</p>
            <h1 class="display">${esc(page.h1)}</h1>
            <p class="lede">${page.lede}</p>
            <div class="hero-actions">${buttons}</div>
            <p class="hero-hint">${page.hint}</p>
        </div>
        <dl class="honesty" aria-label="Sample and method">
            <div><dt>Sample</dt><dd>1975–2024, 50 years</dd></div>
            <div><dt>Assets</dt><dd>S&amp;P 500 and 10-yr Treasuries</dd></div>
            <div><dt>Not in the sample</dt><dd>1966 and 1973–74</dd></div>
            <div><dt>Framing</dt><dd>An illustration, not advice</dd></div>
            <a class="honesty-link" href="/llms-full.txt">Methodology</a>
        </dl>
        <div class="${page.kind === 'hub' ? 'guide-prose guide-prose-wide' : 'guide-prose'}">
            ${page.body}
            ${faqs.map(item => `<h3>${esc(item.q)}</h3><p>${item.a}</p>`).join('')}
        </div>
        ${signup(page)}
        ${relatedNav(page)}
        ${siteFooter()}
    </main>
    <script defer src="/signup.js?v=1"></script>${page.scriptSrc ? `\n    <script defer src="${esc(page.scriptSrc)}"></script>` : ''}
</body>
</html>
`;
}

function itemListFix(page, html) {
    return html;
}

const sitemapExtras = [
    ['https://firecalc.ai/', DATE, 'monthly', '1.0'],
    ['https://firecalc.ai/privacy-policy.html', '2026-10-01', 'yearly', '0.3'],
    ['https://firecalc.ai/ai', DATE, 'monthly', '0.6'],
    ['https://firecalc.ai/guides/when-can-i-retire', DATE, 'monthly', '0.8'],
    ['https://firecalc.ai/guides/retire-on-one-million', DATE, 'monthly', '0.8'],
    ['https://firecalc.ai/guides/fire-calculator-for-families', DATE, 'monthly', '0.8'],
    ['https://firecalc.ai/guides/coast-fire', DATE, 'monthly', '0.8'],
    ['https://firecalc.ai/guides/four-percent-rule', DATE, 'monthly', '0.8']
];

let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
for (const [loc, lastmod, freq, priority] of sitemapExtras) {
    sitemap += `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
}
const ordered = [...pages].sort((a, b) => a.path.localeCompare(b.path));
for (const page of ordered) {
    const priority = page.kind === 'hub' ? '0.9' : page.kind === 'landing' ? '0.9' : '0.8';
    sitemap += `  <url>\n    <loc>https://firecalc.ai${page.path}</loc>\n    <lastmod>${DATE}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
}
sitemap += `  <url>\n    <loc>https://firecalc.ai/blog</loc>\n    <lastmod>${latestBlogDate()}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
for (const post of BLOG_POSTS) {
    sitemap += `  <url>\n    <loc>https://firecalc.ai/blog/${post.slug}</loc>\n    <lastmod>${post.updated}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
}
sitemap += `  <url>\n    <loc>https://firecalc.ai/blog/rss.xml</loc>\n    <lastmod>${latestBlogDate()}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.3</priority>\n  </url>\n`;
sitemap += `</urlset>\n`;

for (const page of pages) {
    let html = render(page);
    html = itemListFix(page, html);
    html = html.replace(/href="([^"]*)"/g, (match, url) => `href="${url.replace(/&amp;/g, '&').replace(/&/g, '&amp;')}"`);
    mkdirSync(dirname(page.file), { recursive: true });
    writeFileSync(page.file, html);
    console.log(page.path, '->', page.file);
}
writeFileSync('sitemap.xml', sitemap);
const root = dirname(fileURLToPath(import.meta.url));
const estimateLib = readFileSync(join(root, '../content/ss-estimate.mjs'), 'utf8').replace(/^export /gm, '');
const estimateUi = readFileSync(join(root, '../content/ss-estimator-ui.js'), 'utf8');
writeFileSync(join(root, '../ss-estimator.js'), `${estimateLib}\n${estimateUi}`);
console.log('wrote', pages.length, 'pages');

const legacyExtras = {
    'guides/when-can-i-retire.html': [
        ['/guides/retire-at-40', 'Retire at 40', 'A 50-year horizon, and one historical window.'],
        ['/guides/fire-number', 'FIRE number', 'Spending divided by the rate you will test.']
    ],
    'guides/retire-on-one-million.html': [
        ['/guides/fire-number', 'FIRE number', 'How 25× spending becomes a portfolio to test.'],
        ['/guides/fat-fire', 'Fat FIRE', 'The same test at a high budget.']
    ],
    'guides/fire-calculator-for-families.html': [
        ['/guides/retiring-early-with-kids', 'Retiring early with kids', 'College and health premiums inside one spending number.'],
        ['/guides/social-security-early-retirement', 'Social Security', 'A long gap before the first check.']
    ],
    'guides/coast-fire.html': [
        ['/coast-fire-calculator', 'Coast FIRE calculator', 'The zero-contribution example, opened directly.'],
        ['/guides/barista-fire', 'Barista FIRE', 'Part-time pay after you have started spending.']
    ],
    'guides/four-percent-rule.html': [
        ['/guides/safe-withdrawal-rate', '3.5% and 3.25%', 'The same portfolio at four withdrawal rates.'],
        ['/guides/sequence-of-returns', 'Sequence of returns', 'Why the start year changes the ending balance.']
    ]
};

for (const [file, extras] of Object.entries(legacyExtras)) {
    let html = readFileSync(file, 'utf8');
    html = html.replace('Email me my FIRE plan', 'Email me my plan');
    html = html.replace(
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">FIREcalc</a> · <span',
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">FIREcalc</a> · <a href="/guides">Guides</a> · <span'
    );
    if (!html.includes('class="tab" href="/guides"')) {
        html = html.replace(
            '<a class="tab" href="/">Calculator</a>',
            '<a class="tab" href="/">Calculator</a>\n                <a class="tab" href="/guides">Guides</a>'
        );
    }
    if (!html.includes('class="tab" href="/blog"')) {
        html = html.replace(
            '<a class="tab" href="/guides">Guides</a>',
            '<a class="tab" href="/guides">Guides</a>\n                <a class="tab" href="/blog">Blog</a>'
        );
    }
    if (!html.includes('<a href="/blog">Blog</a>')) {
        html = html.replace(
            '<footer class="hub-footer"><nav aria-label="Footer"><a href="/">Calculator</a><a href="/guides">Guides</a>',
            '<footer class="hub-footer"><nav aria-label="Footer"><a href="/">Calculator</a><a href="/guides">Guides</a><a href="/blog">Blog</a>'
        );
    }
    html = html.replace('/styles.css?v=14', '/styles.css?v=16').replace('/styles.css?v=15', '/styles.css?v=16');
    if (!html.includes('blog/rss.xml')) {
        html = html.replace(
            '<link rel="canonical"',
            '<link rel="alternate" type="application/rss+xml" title="FIREcalc blog" href="https://firecalc.ai/blog/rss.xml">\n    <link rel="canonical"'
        );
    }
    if (!html.includes('<footer class="hub-footer"><nav aria-label="Footer"><a href="/">Calculator</a><a href="/guides">Guides</a>')) {
        html = html.replace(
            '<footer class="hub-footer"><nav aria-label="Footer"><a href="/">Calculator</a>',
            '<footer class="hub-footer"><nav aria-label="Footer"><a href="/">Calculator</a><a href="/guides">Guides</a>'
        );
    }
    const block = JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/)[1]);
    const crumbs = block['@graph'].find(node => node['@type'] === 'BreadcrumbList');
    if (!crumbs.itemListElement.some(item => item.name === 'Guides')) {
        const pageItem = crumbs.itemListElement[crumbs.itemListElement.length - 1];
        crumbs.itemListElement = [
            crumbs.itemListElement[0],
            { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://firecalc.ai/guides' },
            { ...pageItem, position: 3 }
        ];
    }
    const web = block['@graph'].find(node => node['@type'] === 'WebPage');
    if (!block['@graph'].some(node => node['@type'] === 'Article')) {
        block['@graph'].splice(1, 0, {
            '@type': 'Article',
            headline: web.name,
            description: web.description,
            datePublished: '2026-10-26',
            dateModified: DATE,
            author: { '@type': 'Organization', name: 'FIREcalc', url: 'https://firecalc.ai/' },
            publisher: { '@type': 'Organization', name: 'FIREcalc', url: 'https://firecalc.ai/' },
            image: OG,
            mainEntityOfPage: web.url
        });
    }
    const json = JSON.stringify(block).replace(/</g, '\\u003c');
    html = html.replace(/<script type="application\/ld\+json">\s*[\s\S]*?<\/script>/, `<script type="application/ld+json">\n    ${json}\n    </script>`);
    if (file.endsWith('coast-fire.html') && !html.includes('href="/guides/barista-fire">Barista FIRE')) {
        html = html.replace('Barista FIRE, a sabbatical', '<a href="/guides/barista-fire">Barista FIRE</a>, a sabbatical');
    }
    if (file.endsWith('four-percent-rule.html') && !html.includes('href="/early-retirement-calculator">early retirement calculator')) {
        html = html.replace(
            'The <a href="/guides/market-crash-at-retirement">crash page</a> replays 2000, 2008, and 2022.</p>',
            'The <a href="/guides/market-crash-at-retirement">crash page</a> replays 2000, 2008, and 2022. The <a href="/early-retirement-calculator">early retirement calculator</a> opens retire-at-40, 45, 50, and 55 examples. Round 4% portfolios are on the <a href="/4-percent-rule">4% rule pages</a>.</p>'
        );
        if (!html.includes('withdrawal-rate guide')) {
            html = html.replace(
                '<h2>Questions people ask next</h2>',
                '<p>A longer early retirement is a different test. The <a href="/guides/safe-withdrawal-rate">withdrawal-rate guide</a> compares 4%, 3.5%, 3.25%, and 3% on one portfolio. The <a href="/guides/sequence-of-returns">sequence page</a> shows how the start year moves the ending balance even when every window survives. The <a href="/guides/market-crash-at-retirement">crash page</a> replays 2000, 2008, and 2022. The <a href="/early-retirement-calculator">early retirement calculator</a> opens retire-at-40, 45, 50, and 55 examples. Round 4% portfolios are on the <a href="/4-percent-rule">4% rule pages</a>.</p><h2>Questions people ask next</h2>'
            );
        }
    }
    if (file.endsWith('fire-calculator-for-families.html') && !html.includes('retiring-with-kids guide')) {
        html = html.replace(
            '<h2>Questions people ask next</h2>',
            '<p>College bills and health premiums are still one spending number. The <a href="/guides/retiring-early-with-kids">retiring-with-kids guide</a> says what a 529 and an insurance premium can and cannot be in this tool. <a href="/guides/social-security-early-retirement">Social Security</a> is off unless you turn it on.</p><h2>Questions people ask next</h2>'
        );
    }
    for (const [path, title, blurb] of extras) {
        if (!html.includes(`href="${path}"`)) {
            html = html.replace('</ul></nav>', `<li><a class="guide-card" href="${path}"><strong>${title}</strong><span>${blurb}</span></a></li></ul></nav>`);
        }
    }
    if (!html.includes('>All guides<')) {
        html = html.replace('</ul></nav>', '</ul><p><a href="/guides">All guides</a></p></nav>');
    }
    if (!html.includes('aria-label="Calculators"')) {
        html = html.replace(
            '<p>FIREcalc is a planning sketch, not financial advice.',
            calculatorNav() + '<p>FIREcalc is a planning sketch, not financial advice.'
        );
    }
    writeFileSync(file, html);
    console.log('patched', file);
}

function postHref(link) {
    if (link.href) return link.href;
    if (link.planId) return sharePath(link.kind || 'retirement', PLANS[link.planId]);
    if (link.swr) return sharePath('retirement', swrPlan(link.swr[0], link.swr[1], link.swr[2]));
    if (link.savings) return sharePath('accumulation', link.savings);
    if (link.retirement) return sharePath('retirement', { ...baseRetirement, ...link.retirement, seed: SEED });
    throw new Error('Blog link is missing a target');
}

function relatedGuides(ids) {
    return ids.map((id) => {
        const [href, title, blurb] = CARDS[id];
        return `<li><a class="guide-card" href="${href}"><strong>${esc(title)}</strong><span>${esc(blurb)}</span></a></li>`;
    }).join('');
}

function blogChrome(current) {
    const here = current === 'index' || current === 'post';
    return `<header class="app-header" role="banner">
        <div class="header-inner">
            ${BRAND}
            <nav class="tabs" aria-label="Site">
                <a class="tab" href="/">Calculator</a>
                <a class="tab" href="/guides">Guides</a>
                <a class="tab" href="/blog"${here ? ' aria-current="page"' : ''}>Blog</a>
                <a class="tab" href="/ai"><span class="lbl-long">Agent &amp; plugins</span><span class="lbl-short">Agents</span></a>
            </nav>
            <div class="header-actions"><a class="header-link" href="/llms-full.txt">Methodology</a></div>
        </div>
    </header>`;
}

const BLOG_FOOTER = siteFooter();

function blogHead(title, description, url, json) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(title)}</title>
    <link rel="canonical" href="${url}">
    <link rel="alternate" type="application/rss+xml" title="FIREcalc blog" href="https://firecalc.ai/blog/rss.xml">
    <link rel="describedby" href="/llms.txt" type="text/plain">
    <meta name="description" content="${esc(description)}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="FIREcalc">
    <meta property="og:image" content="${OG}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(OG_ALT)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="${OG}">
    <meta name="twitter:title" content="${esc(title)}">
    <meta name="twitter:description" content="${esc(description)}">
    <meta name="theme-color" content="#FAF8F4">
    <script type="application/ld+json">
    ${json}
    </script>
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-57CCGCXNJT"></script>
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-57CCGCXNJT');
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..650&family=Inter:wght@400..700&display=swap" rel="stylesheet">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icon-192x192.png">
    <link rel="manifest" href="/manifest.json">
    <link rel="stylesheet" href="/styles.css?v=16">
</head>`;
}

function byline(post) {
    return `<p class="byline">By <strong>FIREcalc</strong> · Published <time datetime="${post.published}">${esc(formatDate(post.published))}</time> · Updated <time datetime="${post.updated}">${esc(formatDate(post.updated))}</time></p>`;
}

function writeBlog() {
    mkdirSync('blog', { recursive: true });
    const indexUrl = 'https://firecalc.ai/blog';
    const indexTitle = 'FIRE and early-retirement blog — FIREcalc';
    const indexDescription = 'Dated posts on a Roth conversion ladder strategy for the first year in 2027, the ACA subsidy cliff in 2027, how much money you should have saved by 45, the chubby FIRE calculator, the Social Security early retirement penalty chart, 2027 contribution limits, retiring at 40, 45, 50, or 55, and the 4% rule. Each one opens the calculator.';
    const indexGraph = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Blog',
                '@id': indexUrl,
                name: 'FIRE and early-retirement blog',
                url: indexUrl,
                description: indexDescription,
                isPartOf: { '@type': 'WebSite', name: 'FIREcalc', url: 'https://firecalc.ai/' },
                blogPost: BLOG_POSTS.map((post) => ({
                    '@type': 'BlogPosting',
                    headline: post.h1,
                    url: `https://firecalc.ai/blog/${post.slug}`,
                    datePublished: post.published,
                    dateModified: post.updated,
                    author: { '@type': 'Organization', name: 'FIREcalc', url: 'https://firecalc.ai/' }
                }))
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'FIREcalc', item: 'https://firecalc.ai/' },
                    { '@type': 'ListItem', position: 2, name: 'Blog', item: indexUrl }
                ]
            }
        ]
    };
    let indexHtml = `${blogHead(indexTitle, indexDescription, indexUrl, JSON.stringify(indexGraph).replace(/</g, '\\u003c'))}
<body class="hub-page">
    <a href="#main" class="skip-to-content">Skip to content</a>
    <div class="sky" aria-hidden="true"></div>
    ${blogChrome('index')}
    <main id="main" class="hub guide" tabindex="-1">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/">FIREcalc</a> · <span aria-current="page">Blog</span></nav>
        <div class="intro">
            <p class="eyebrow"><span class="eyebrow-dot"></span>Blog</p>
            <h1 class="display">FIRE and early-retirement blog</h1>
            <p class="byline">By <strong>FIREcalc</strong></p>
            <p class="lede">The guides are the reference pages. These posts are dated: a Roth conversion ladder strategy for the first year in 2027, the ACA subsidy cliff in 2027, savings benchmarks at 45 against a FIRE number, a chubby FIRE number, a Social Security chart, a limit the IRS has published, a checklist with a real deadline, or a question about the 4% rule. Each one links a calculator with an example filled in. If the question is “can I retire early?”, open the <a href="/early-retirement-calculator">early retirement calculator</a>. Nothing here runs on a server, and none of it is advice.</p>
            <div class="hero-actions"><a class="btn btn-primary" href="/">Open a blank calculator</a><a class="btn btn-primary" href="/early-retirement-calculator">Can I retire early?</a><a class="btn btn-ghost" href="/blog/rss.xml">RSS feed</a></div>
            <p class="hero-hint">The sample behind every calculator link is US large-cap stocks and 10-year Treasury total returns for 1975–2024. It does not include 1966 or 1973–74.</p>
        </div>
        <dl class="honesty" aria-label="Sample and method">
            <div><dt>Sample</dt><dd>1975–2024, 50 years</dd></div>
            <div><dt>Assets</dt><dd>S&amp;P 500 and 10-yr Treasuries</dd></div>
            <div><dt>Not in the sample</dt><dd>1966 and 1973–74</dd></div>
            <div><dt>Framing</dt><dd>An illustration, not advice</dd></div>
            <a class="honesty-link" href="/llms-full.txt">Methodology</a>
        </dl>
        <div class="guide-prose guide-prose-wide">
            <ul class="guide-grid">${blogCards()}</ul>
            <p>Subscribe with the <a href="/blog/rss.xml">RSS feed</a>. The evergreen pages, including the calculators, stay on the <a href="/guides">guides hub</a>.</p>
        </div>
        ${BLOG_FOOTER}
    </main>
</body>
</html>
`;
    indexHtml = indexHtml.replace(/href="([^"]*)"/g, (match, value) => `href="${value.replace(/&amp;/g, '&').replace(/&/g, '&amp;')}"`);
    writeFileSync('blog/index.html', indexHtml);
    console.log('/blog -> blog/index.html');

    for (const post of BLOG_POSTS) {
        const url = `https://firecalc.ai/blog/${post.slug}`;
        const buttons = post.links.map((item) => `<a class="btn ${item.ghost ? 'btn-ghost' : 'btn-primary'}" href="${href(postHref(item))}">${esc(item.label)}</a>`).join('');
        const others = BLOG_POSTS.filter((item) => item.slug !== post.slug).slice(0, 3).map((item) => `<li><a class="guide-card" href="/blog/${item.slug}"><strong>${esc(item.h1)}</strong><span>${esc(formatDate(item.published))} · ${esc(item.card)}</span></a></li>`).join('');
        const graph = {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    '@type': 'BlogPosting',
                    '@id': url,
                    headline: post.h1,
                    name: post.h1,
                    description: post.description,
                    datePublished: post.published,
                    dateModified: post.updated,
                    author: { '@type': 'Organization', name: 'FIREcalc', url: 'https://firecalc.ai/' },
                    publisher: {
                        '@type': 'Organization',
                        name: 'FIREcalc',
                        url: 'https://firecalc.ai/',
                        logo: { '@type': 'ImageObject', url: 'https://firecalc.ai/icon-512x512.png' }
                    },
                    image: OG,
                    url,
                    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
                    isPartOf: { '@type': 'Blog', name: 'FIREcalc blog', url: 'https://firecalc.ai/blog' }
                },
                {
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'FIREcalc', item: 'https://firecalc.ai/' },
                        { '@type': 'ListItem', position: 2, name: 'Blog', item: 'https://firecalc.ai/blog' },
                        { '@type': 'ListItem', position: 3, name: post.h1, item: url }
                    ]
                },
                {
                    '@type': 'FAQPage',
                    mainEntity: post.faqs.map((item) => ({
                        '@type': 'Question',
                        name: item.q,
                        acceptedAnswer: { '@type': 'Answer', text: strip(item.a) }
                    }))
                }
            ]
        };
        let html = `${blogHead(post.title, post.description, url, JSON.stringify(graph).replace(/</g, '\\u003c'))}
<body class="hub-page">
    <a href="#main" class="skip-to-content">Skip to content</a>
    <div class="sky" aria-hidden="true"></div>
    ${blogChrome('post')}
    <main id="main" class="hub guide" tabindex="-1">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/">FIREcalc</a> · <a href="/blog">Blog</a> · <span aria-current="page">${esc(post.crumb)}</span></nav>
        <div class="intro">
            <p class="eyebrow"><span class="eyebrow-dot"></span>${esc(post.eyebrow)}</p>
            <h1 class="display">${esc(post.h1)}</h1>
            ${byline(post)}
            <p class="lede">${esc(post.lede)}</p>
            <div class="hero-actions">${buttons}</div>
            <p class="hero-hint">${esc(post.hint)}</p>
        </div>
        <dl class="honesty" aria-label="Sample and method">
            <div><dt>Sample</dt><dd>1975–2024, 50 years</dd></div>
            <div><dt>Assets</dt><dd>S&amp;P 500 and 10-yr Treasuries</dd></div>
            <div><dt>Not in the sample</dt><dd>1966 and 1973–74</dd></div>
            <div><dt>Framing</dt><dd>An illustration, not advice</dd></div>
            <a class="honesty-link" href="/llms-full.txt">Methodology</a>
        </dl>
        <div class="guide-prose">
            ${post.body}
            <h2>Questions people ask next</h2>
            ${post.faqs.map((item) => `<h3>${esc(item.q)}</h3><p>${item.a}</p>`).join('')}
        </div>
        <nav class="guide-more" aria-label="Related guides"><h2>Related guides</h2><ul class="guide-grid">${relatedGuides(post.related)}</ul><p><a href="/guides">All guides</a></p></nav>
        <nav class="guide-more" aria-label="More from the blog"><h2>More from the blog</h2><ul class="guide-grid">${others}</ul><p><a href="/blog">All posts</a></p></nav>
        ${BLOG_FOOTER}
    </main>
</body>
</html>
`;
        html = html.replace(/href="([^"]*)"/g, (match, value) => `href="${value.replace(/&amp;/g, '&').replace(/&/g, '&amp;')}"`);
        writeFileSync(`blog/${post.slug}.html`, html);
        console.log(`/blog/${post.slug} -> blog/${post.slug}.html`);
    }

    const rssItems = BLOG_POSTS.map((post) => `    <item>
      <title>${xml(post.h1)}</title>
      <link>https://firecalc.ai/blog/${post.slug}</link>
      <guid isPermaLink="true">https://firecalc.ai/blog/${post.slug}</guid>
      <pubDate>${rfc822(post.published)}</pubDate>
      <description>${xml(post.description)}</description>
    </item>`).join('\n');
    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>FIREcalc blog</title>
    <link>https://firecalc.ai/blog</link>
    <description>Dated notes on contribution limits, withdrawal rates, and early-retirement checklists from FIREcalc.</description>
    <language>en-us</language>
    <lastBuildDate>${rfc822(latestBlogDate())}</lastBuildDate>
    <atom:link href="https://firecalc.ai/blog/rss.xml" rel="self" type="application/rss+xml"/>
${rssItems}
  </channel>
</rss>
`;
    writeFileSync('blog/rss.xml', rss);
    console.log('/blog/rss.xml -> blog/rss.xml');

    let llms = readFileSync('llms.txt', 'utf8');
    const lines = [
        '## Blog',
        '',
        'Dated posts. Static HTML. Each one links to guides and opens a share link. They are not a compute API.',
        '',
        '- [Blog](https://firecalc.ai/blog): Dated notes next to the evergreen guides. [RSS](https://firecalc.ai/blog/rss.xml)',
        ...BLOG_POSTS.map((post) => `- [${post.h1}](https://firecalc.ai/blog/${post.slug}): ${post.card}`)
    ];
    const block = lines.join('\n');
    if (llms.includes('\n## Blog\n')) {
        llms = llms.replace(/\n## Blog\n[\s\S]*?(?=\n## )/, `\n${block}\n`);
    } else {
        llms = llms.replace('\n## Optional\n', `\n${block}\n\n## Optional\n`);
    }
    writeFileSync('llms.txt', llms.endsWith('\n') ? llms : llms + '\n');
    console.log('updated llms.txt');
}

writeBlog();
