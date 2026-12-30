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
    assert.equal(BLOG_POSTS.length >= 4 && BLOG_POSTS.length <= 10, true);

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
        assert.ok(count >= 1200 && count <= 2600, `${post.slug} is ${count} words`);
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
        assert.equal(post.related.length >= 2 && post.related.length <= 5, true);
    }

    const limits = read('blog/401k-ira-hsa-contribution-limits-2027.html');
    for (const figure of ['$25,500', '$24,500', '$7,500', '$1,100', '$8,500', '$8,000', '$11,750', '$11,250', '$4,500', '$4,400', '$9,000', '$8,750', '$75,000', '$72,000']) {
        assert.ok(limits.includes(figure), figure);
    }
    assert.match(limits, /IR-2026-136/);
    assert.match(limits, /Notice 2026-66/);
    assert.match(limits, /Revenue Procedure 2026-24/);
    assert.match(limits, /Revenue Procedure 2026-35/);
    assert.match(limits, /Publication 969 \(2025\)/);
    assert.match(limits, /\$3,500/);
    assert.match(limits, /\$700/);
    assert.match(limits, /\$1,000/);
    assert.match(limits, /\$5,500/);
    assert.match(limits, /\$10,000/);
    assert.doesNotMatch(limits, /2026 health FSA (limit|figure) is \$/);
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

    const chubby = read('blog/chubby-fire-number-calculator.html');
    assert.match(chubby, /chubby FIRE calculator/i);
    assert.match(chubby, /Chubby FIRE Calculator: How Much You Need for a \$100k–\$150k Retirement/);
    assert.match(chubby, /\$3,125,000/);
    assert.match(chubby, /\$3,571,429/);
    assert.match(chubby, /\$2,500,000/);
    assert.match(chubby, /\$3,750,000/);
    assert.match(chubby, /\$2,857,143/);
    assert.match(chubby, /\$4,285,714/);
    assert.match(chubby, /\$18,734/);
    assert.match(chubby, /\$16,100/);
    assert.match(chubby, /\$32,200/);
    assert.match(chubby, /\$10,640/);
    assert.match(chubby, /\$12,500/);
    assert.match(chubby, /\$149,650/);
    assert.match(chubby, /\$3,741,250/);
    assert.match(chubby, /\$8,917\.50/);
    assert.match(chubby, /0\.00599488/);
    assert.match(chubby, /medicare\.gov\/basics\/get-started-with-medicare/);
    assert.match(chubby, /healthcare\.gov\/retirees/);
    assert.match(chubby, /healthcare\.gov\/medicare\/changing-from-marketplace-to-medicare/);
    assert.match(chubby, /irs\.gov\/irb\/2025-45_IRB/);
    assert.match(chubby, /publications\/p590b/);
    assert.match(chubby, /retirementAge=50/);
    assert.match(chubby, /retirementSavings=3125000/);
    assert.match(chubby, /retirementSavings=3571429/);
    assert.match(chubby, /annualWithdrawal=125000/);
    assert.match(chubby, /href="\/guides\/lean-fire"/);
    assert.match(chubby, /href="\/guides\/fat-fire"/);
    assert.match(chubby, /href="\/guides\/safe-withdrawal-rate"/);
    assert.match(chubby, /href="\/blog\/is-the-4-percent-rule-safe-for-early-retirees"/);
    assert.doesNotMatch(chubby, /of 1,000/);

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

    const roth = read('blog/roth-conversion-ladder-strategy.html');
    assert.match(roth, /roth conversion ladder strategy/i);
    assert.match(roth, /Roth Conversion Ladder Strategy: The First Year in 2027/);
    assert.match(roth, /href="\/guides\/roth-conversion-ladder"/);
    assert.match(roth, /href="\/guides\/barista-fire"/);
    assert.match(roth, /href="\/blog\/year-end-fire-checklist"/);
    assert.match(roth, /href="\/blog\/aca-subsidy-cliff-2027-early-retirement"/);
    assert.match(roth, /publications\/p590a/);
    assert.match(roth, /publications\/p590b/);
    assert.match(roth, /IR-2026-133/);
    assert.match(roth, /rp-26-35\.pdf/);
    assert.match(roth, /\$16,600/);
    assert.match(roth, /\$33,200/);
    assert.match(roth, /\$12,800/);
    assert.match(roth, /\$52,025/);
    assert.match(roth, /healthcare\.gov\/income-and-household-information\/income/);
    assert.match(roth, /does not track IRA accounts, conversion years, or the 10% additional tax/);
    assert.match(roth, /retirementAge=45/);
    assert.match(roth, /retirementSavings=1000000/);
    assert.match(roth, /annualWithdrawal=40000/);
    assert.match(roth, /datetime="2026-12-30"/);
    assert.doesNotMatch(roth, /of 1,000/);

    const aca = read('blog/aca-subsidy-cliff-2027-early-retirement.html');
    assert.match(aca, /ACA subsidy cliff 2027 early retirement/i);
    assert.match(aca, /ACA Subsidy Cliff 2027: Early Retirement Income Limits/);
    assert.match(aca, /\$63,840/);
    assert.match(aca, /\$86,560/);
    assert.match(aca, /\$109,280/);
    assert.match(aca, /\$132,000/);
    assert.match(aca, /\$6,524/);
    assert.match(aca, /\$8,846/);
    assert.match(aca, /\$11,168/);
    assert.match(aca, /\$13,490/);
    assert.match(aca, /10\.22%/);
    assert.match(aca, /9\.96 percent/);
    assert.match(aca, /\$15,960/);
    assert.match(aca, /\$21,640/);
    assert.match(aca, /questions-and-answers-on-the-premium-tax-credit/);
    assert.match(aca, /rp-26-26\.pdf/);
    assert.match(aca, /2026-00755/);
    assert.match(aca, /healthcare\.gov\/income-and-household-information\/income/);
    assert.match(aca, /bulletins\/4367295/);
    assert.match(aca, /January 31, 2027/);
    assert.match(aca, /February 1, 2027/);
    assert.match(aca, /href="\/guides\/roth-conversion-ladder"/);
    assert.match(aca, /href="\/guides\/barista-fire"/);
    assert.match(aca, /href="\/blog\/401k-ira-hsa-contribution-limits-2027"/);
    assert.match(aca, /href="\/blog\/year-end-fire-checklist"/);
    assert.match(aca, /retirementAge=50/);
    assert.match(aca, /retirementSavings=1500000/);
    assert.match(aca, /annualWithdrawal=60000/);
    assert.match(aca, /does not model ACA premiums or credits/);
    assert.match(aca, /datetime="2026-12-23"/);
    assert.doesNotMatch(aca, /of 1,000/);

    const saved = read('blog/how-much-money-should-i-have-saved-by-45.html');
    assert.match(saved, /how much money should i have saved by 45/i);
    assert.match(saved, /How Much Money Should I Have Saved by 45\?/);
    assert.match(saved, /\$400,000/);
    assert.match(saved, /\$250,000/);
    assert.match(saved, /\$1,200,000/);
    assert.match(saved, /\$1,371,429/);
    assert.match(saved, /\$415,800/);
    assert.match(saved, /\$106,000/);
    assert.match(saved, /54\.9 percent/);
    assert.match(saved, /\$25,500/);
    assert.match(saved, /\$7,500/);
    assert.match(saved, /\$33,000/);
    assert.match(saved, /\$8,500/);
    assert.match(saved, /\$34,000/);
    assert.match(saved, /federalreserve\.gov\/publications\/files\/scf26\.pdf/);
    assert.match(saved, /how-to-plan-for-retirement/);
    assert.match(saved, /retire-better-40s/);
    assert.match(saved, /how-much-do-i-need-to-retire/);
    assert.match(saved, /youre-age-35-50-or-60-how-much-saved-for-retirement/);
    assert.match(saved, /IR-2026-136/);
    assert.match(saved, /href="\/guides\/fire-number"/);
    assert.match(saved, /href="\/guides\/retire-at-45"/);
    assert.match(saved, /href="\/blog\/how-much-to-retire-at-40-45-50-or-55"/);
    assert.match(saved, /href="\/blog\/401k-ira-hsa-contribution-limits-2027"/);
    assert.match(saved, /currentAge=45/);
    assert.match(saved, /currentSavings=400000/);
    assert.match(saved, /targetAmount=1200000/);
    assert.match(saved, /retirementSavings=1200000/);
    assert.match(saved, /annualWithdrawal=48000/);
    assert.match(saved, /datetime="2026-12-16"/);
});
