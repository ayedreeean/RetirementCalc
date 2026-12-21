import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { engine } from './mcp/engine.mjs';
import { CONSENT_TEXT, SOURCES, ALLOWED_RETURNS } from './functions/_lib/signup.js';
import { PLANS, runSavings, runRetirement, swrPlan } from './content/scenarios.mjs';
import { RULE_SIZES, RULE_RATES, SAVINGS_AMOUNTS, annualIncome, monthlyCents, formatMonthly, portfolioForRate, grossUpCents } from './content/rule-income.mjs';
import { existsSync, statSync } from 'node:fs';
import { claimFactor, careerAverage } from './content/ss-estimate.mjs';

const { FirecalcSim: Sim, FirecalcIO: IO, FirecalcPacks: Packs } = engine;
const read = (path) => readFileSync(path, 'utf8');

const PAGES = [
    'guides/when-can-i-retire.html',
    'guides/retire-on-one-million.html',
    'guides/fire-calculator-for-families.html',
    'guides/coast-fire.html',
    'guides/four-percent-rule.html'
];

function savings(cfg) {
    const rng = Sim.seededRandom(246813);
    const sequences = Sim.buildSequences(null, cfg.returnMode, 50, cfg.simulationCount, false, rng);
    const sims = sequences.map(seq => Sim.runAccumulationTrial({
        currentAge: cfg.currentAge,
        currentSavings: cfg.currentSavings,
        income: cfg.income,
        expenses: cfg.expenses,
        targetAmount: cfg.targetAmount,
        stockAllocation: cfg.stockAllocationPercent / 100,
        incomeGrowth: cfg.incomeGrowthPercent / 100,
        maxYears: 50
    }, seq));
    return IO.summarizeSavings(sims, 50);
}

function retirement(cfg) {
    const full = cfg.returnMode === 'historical';
    const sequences = Sim.buildSequences(null, cfg.returnMode, cfg.horizonYears, cfg.simulationCount || 1000, full, Sim.seededRandom(246813));
    const factor = (age) => IO.SS_AGE_FACTORS[age] || 1;
    const inp = {
        retirementAge: cfg.retirementAge,
        retirementSavings: cfg.retirementSavings,
        annualWithdrawal: cfg.annualWithdrawal,
        adjustForInflation: true,
        taxRate: cfg.taxRatePercent / 100,
        stockAllocation: cfg.stockAllocationPercent / 100,
        lifeExpectancy: cfg.horizonYears,
        returnMode: cfg.returnMode,
        includeSS: !!cfg.includeSS,
        ssClaimingAge: cfg.ssClaimingAge || 67,
        ssAnnualBase: cfg.includeSS ? cfg.ssMonthlyBenefit * factor(cfg.ssClaimingAge || 67) * 12 : 0,
        includeSpouseSS: !!cfg.includeSpouseSS,
        spouseSSClaimingAge: cfg.spouseSSClaimingAge || 67,
        spouseSSAnnualBase: cfg.includeSpouseSS ? cfg.spouseSSMonthlyBenefit * factor(cfg.spouseSSClaimingAge || 67) * 12 : 0,
        includeOtherIncome: false,
        annualPension: 0,
        annualOtherIncome: 0,
        pensionStartAge: 65,
        otherIncomeDuration: 0
    };
    const sims = sequences.map(seq => Sim.runRetirementTrial(inp, seq));
    return IO.summarizeRetirement(sims, inp);
}

test('guide pages are indexable, consented, and deep-link real share params', () => {
    const sitemap = read('sitemap.xml');
    const llms = read('llms.txt');
    const home = read('index.html');
    const robots = read('robots.txt');
    assert.match(robots, /Disallow:\s*\/api\//);
    assert.match(robots, /Allow:\s*\/app\.js/);
    assert.match(sitemap, /<loc>https:\/\/firecalc\.ai\/<\/loc>\s*<lastmod>2026-11-23<\/lastmod>/);
    for (const file of PAGES) {
        const html = read(file);
        const slug = file.slice('guides/'.length, -'.html'.length);
        assert.match(html, new RegExp(`<title>[^<]+</title>`));
        assert.match(html, new RegExp(`<link rel="canonical" href="https://firecalc.ai/guides/${slug}">`));
        assert.match(html, new RegExp(`<meta property="og:url" content="https://firecalc.ai/guides/${slug}">`));
        assert.match(html, /<meta name="description" content="[^"]{40,}"/);
        assert.match(html, /"@type":"FAQPage"/);
        assert.match(html, /G-57CCGCXNJT/);
        assert.ok(html.includes(CONSENT_TEXT));
        assert.match(html, /1975/);
        assert.doesNotMatch(html, /OpenAI|Bloomberg aggregate|1975–2020|1975-2020/i);
        assert.match(sitemap, new RegExp(`<loc>https://firecalc.ai/guides/${slug}</loc>`));
        assert.ok(llms.includes(`https://firecalc.ai/guides/${slug}`));
        assert.ok(home.includes(`/guides/${slug}`));
        const links = [...html.matchAll(/href="(\/\?[^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));
        assert.ok(links.length >= 1, file);
        for (const link of links) {
            const parsed = IO.parseShareParams(link.replace(/^\/\?/, '?'));
            assert.equal(parsed.empty, false, link);
            assert.ok(parsed.kind === 'accumulation' || parsed.kind === 'retirement', link);
        }
    }
});

test('worked examples match the engine', () => {
    const when = read('guides/when-can-i-retire.html');
    const million = read('guides/retire-on-one-million.html');
    const family = read('guides/fire-calculator-for-families.html');
    const coast = read('guides/coast-fire.html');
    const rule = read('guides/four-percent-rule.html');

    const whenS = savings({ currentAge: 38, currentSavings: 220000, income: 110000, expenses: 72000, targetAmount: 1800000, stockAllocationPercent: 70, incomeGrowthPercent: 2, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(when, new RegExp(`the median path takes ${whenS.median} years`, 'i'));
    assert.match(when, new RegExp(`by ${whenS.p10} years`));
    assert.match(when, new RegExp(`at least ${whenS.p90} years`));
    const whenH = savings({ currentAge: 38, currentSavings: 220000, income: 110000, expenses: 72000, targetAmount: 1800000, stockAllocationPercent: 70, incomeGrowthPercent: 2, simulationCount: 1000, returnMode: 'historical' });
    assert.match(when, new RegExp(`${whenH.reached} of ${whenH.n} start years`));

    const main = savings({ currentAge: 32, currentSavings: 80000, income: 95000, expenses: 62000, targetAmount: 1000000, stockAllocationPercent: 70, incomeGrowthPercent: 2, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(million, new RegExp(`the median path takes ${main.median} years`, 'i'));
    const close = savings({ currentAge: 45, currentSavings: 650000, income: 120000, expenses: 80000, targetAmount: 1000000, stockAllocationPercent: 60, incomeGrowthPercent: 1, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(million, new RegExp(`the median path takes ${close.median} years`, 'i'));
    const half = savings({ currentAge: 30, currentSavings: 40000, income: 75000, expenses: 50000, targetAmount: 500000, stockAllocationPercent: 80, incomeGrowthPercent: 2, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(million, new RegExp(`the median path takes ${half.median} years`, 'i'));
    const two = savings({ currentAge: 35, currentSavings: 250000, income: 160000, expenses: 90000, targetAmount: 2000000, stockAllocationPercent: 80, incomeGrowthPercent: 2, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(million, new RegExp(`the median path takes ${two.median} years`, 'i'));

    const fam = savings({ currentAge: 34, currentSavings: 180000, income: 150000, expenses: 110000, targetAmount: 1750000, stockAllocationPercent: 70, incomeGrowthPercent: 1, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(family, new RegExp(`the median path takes ${fam.median} years`, 'i'));
    assert.match(family, /no separate input for each child/i);
    const famBase = { retirementAge: 60, retirementSavings: 1750000, stockAllocationPercent: 60, taxRatePercent: 15, horizonYears: 35, returnMode: 'historical', ssClaimingAge: 67, spouseSSClaimingAge: 67, ssMonthlyBenefit: 2200, spouseSSMonthlyBenefit: 1600 };
    const at = (withdrawal, ss) => retirement({ ...famBase, annualWithdrawal: withdrawal, includeSS: ss, includeSpouseSS: ss });
    const off70 = at(70000, false);
    const on100 = at(100000, true);
    const off100 = at(100000, false);
    const off110 = at(110000, false);
    assert.match(family, new RegExp(`${off70.successes} of ${off70.n}`));
    assert.match(family, new RegExp(`${off100.successes} of ${off100.n}`));
    assert.match(family, new RegExp(`${on100.successes} of ${on100.n}`));
    assert.match(family, new RegExp(`${off110.successes} of ${off110.n}`));
    assert.match(family, /includeSpouseSS=true/);

    const coastS = savings({ currentAge: 40, currentSavings: 450000, income: 85000, expenses: 85000, targetAmount: 1500000, stockAllocationPercent: 80, incomeGrowthPercent: 0, simulationCount: 1000, returnMode: 'shuffled' });
    assert.match(coast, new RegExp(`the median path takes ${coastS.median} years`, 'i'));
    assert.match(coast, new RegExp(`${coastS.reached} of ${coastS.n.toLocaleString('en-US')}`));
    const coastH = savings({ currentAge: 40, currentSavings: 450000, income: 85000, expenses: 85000, targetAmount: 1500000, stockAllocationPercent: 80, incomeGrowthPercent: 0, simulationCount: 1000, returnMode: 'historical' });
    assert.match(coast, new RegExp(`${coastH.reached} of ${coastH.n} start years`));
    assert.match(coast, /does not solve for the balance you would need today/);
    assert.match(coast, /incomeGrowth=0/);

    const classic = retirement({ retirementAge: 65, retirementSavings: 1000000, annualWithdrawal: 40000, stockAllocationPercent: 50, taxRatePercent: 0, horizonYears: 30, returnMode: 'historical', includeSS: false, includeSpouseSS: false });
    assert.match(rule, new RegExp(`${classic.successes} of ${classic.n}`));
    const shuffled = retirement({ retirementAge: 65, retirementSavings: 1000000, annualWithdrawal: 40000, stockAllocationPercent: 50, taxRatePercent: 0, horizonYears: 30, returnMode: 'shuffled', simulationCount: 1000, includeSS: false, includeSpouseSS: false });
    assert.match(rule, new RegExp(`${shuffled.successes} of ${shuffled.n.toLocaleString('en-US')}`));
    assert.match(rule, /not a full-history Trinity/);
    assert.match(rule, /taxRate=0/);
    assert.match(rule, /includeSS=false/);

    const packInput = {
        retirementAge: 65, retirementSavings: 1000000, annualWithdrawal: 40000,
        adjustForInflation: true, taxRate: 0, stockAllocation: 0.5, lifeExpectancy: 30,
        includeSS: false, includeSpouseSS: false, includeOtherIncome: false,
        ssAnnualBase: 0, spouseSSAnnualBase: 0, ssClaimingAge: 67, spouseSSClaimingAge: 67,
        pensionStartAge: 65, annualPension: 0, annualOtherIncome: 0, otherIncomeDuration: 0
    };
    const results = Packs.availablePacks().map(pack => Packs.runPack(pack, packInput));
    assert.equal(results.length, 6);
    if (results.every(r => r.survived)) assert.match(rule, /none of the six packs ran out of money/);
    const stag = results.find(r => r.pack.id === 'stagflation');
    assert.match(rule, new RegExp(`${stag.window.startYear}–${stag.window.endYear}`));
    assert.match(rule, new RegExp(`${Math.round(stag.low.multiple * 100)}%`));
    for (const id of ['dotcom', 'gfc', 'rate-shock-22']) {
        const row = results.find(r => r.pack.id === id);
        assert.match(rule, new RegExp(`${row.window.startYear}–${row.window.endYear}, ${row.window.years} years`));
    }
});

test('signup code does not run the simulator, and the privacy policy covers the list', () => {
    const sources = [
        'functions/_lib/signup.js',
        'functions/api/signup.js',
        'functions/api/unsubscribe.js'
    ].map(read).join('\n');
    assert.doesNotMatch(sources, /FirecalcSim|market-data|runRetirementTrial|runAccumulationTrial/);
    const privacy = read('privacy-policy.html');
    assert.match(privacy, /Google Analytics 4/);
    assert.match(privacy, /Cloudflare Web Analytics/);
    assert.match(privacy, /unsubscribe/);
    assert.match(privacy, /FIRECALC_SIGNUPS/);
    assert.doesNotMatch(privacy, /OpenAI|AI Analysis|openai/i);
    const home = read('index.html');
    assert.ok(home.includes(CONSENT_TEXT));
    assert.match(home, /G-57CCGCXNJT/);
    assert.doesNotMatch(read('wrangler.toml'), /^\s*pages_build_output_dir\s*=/m);
});

const NEW_PAGES = [
    ['guides/index.html', '/guides', null],
    ['guides/lean-fire.html', '/guides/lean-fire', 'lean-fire'],
    ['guides/fat-fire.html', '/guides/fat-fire', 'fat-fire'],
    ['guides/barista-fire.html', '/guides/barista-fire', 'barista-fire'],
    ['guides/retire-at-40.html', '/guides/retire-at-40', 'retire-at-40'],
    ['guides/retire-at-45.html', '/guides/retire-at-45', 'retire-at-45'],
    ['guides/retire-at-50.html', '/guides/retire-at-50', 'retire-at-50'],
    ['guides/sequence-of-returns.html', '/guides/sequence-of-returns', 'sequence-of-returns'],
    ['guides/roth-conversion-ladder.html', '/guides/roth-conversion-ladder', 'roth-conversion-ladder'],
    ['guides/retiring-early-with-kids.html', '/guides/retiring-early-with-kids', 'retiring-early-with-kids'],
    ['guides/safe-withdrawal-rate.html', '/guides/safe-withdrawal-rate', 'safe-withdrawal-rate'],
    ['guides/fire-number.html', '/guides/fire-number', 'fire-number'],
    ['guides/social-security-early-retirement.html', '/guides/social-security-early-retirement', 'social-security-early-retirement'],
    ['guides/market-crash-at-retirement.html', '/guides/market-crash-at-retirement', 'market-crash-at-retirement'],
    ['coast-fire-calculator.html', '/coast-fire-calculator', 'coast-fire-calculator'],
    ['early-retirement-calculator.html', '/early-retirement-calculator', 'early-retirement-calculator'],
    ['fire-number-calculator.html', '/fire-number-calculator', 'fire-number-calculator'],
    ['lean-fire-calculator.html', '/lean-fire-calculator', 'lean-fire-calculator'],
    ['barista-fire-calculator.html', '/barista-fire-calculator', 'barista-fire-calculator'],
    ['fat-fire-calculator.html', '/fat-fire-calculator', 'fat-fire-calculator'],
    ['chubby-fire-calculator.html', '/chubby-fire-calculator', 'chubby-fire-calculator'],
    ['4-percent-rule.html', '/4-percent-rule', '4-percent-rule'],
    ...RULE_SIZES.map((size) => [`4-percent-rule/${size.slug}.html`, `/4-percent-rule/${size.slug}`, `rule-${size.slug}`]),
    ['social-security-early-retirement-calculator.html', '/social-security-early-retirement-calculator', 'social-security-early-retirement-calculator']
];

test('new guides and calculator pages are static HTML with real engine numbers', () => {
    const sitemap = read('sitemap.xml');
    const llms = read('llms.txt');
    const hub = read('guides/index.html');
    const home = read('index.html');
    const robots = read('robots.txt');
    assert.match(robots, /Allow:\s*\//);
    assert.match(robots, /Sitemap:\s*https:\/\/firecalc\.ai\/sitemap\.xml/);
    assert.match(home, /href="\/guides"/);
    assert.ok(hub.includes('Lean FIRE'));
    assert.ok(hub.includes('/guides/roth-conversion-ladder'));
    const { FirecalcIO: IO } = engine;

    for (const [file, path, source] of NEW_PAGES) {
        const html = read(file);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://firecalc.ai${path}">`));
        assert.match(html, new RegExp(`<meta property="og:url" content="https://firecalc.ai${path}">`));
        assert.match(html, /<meta property="og:image" content="https:\/\/firecalc\.ai\/og-image\.png">/);
        assert.match(html, /<meta name="description" content="[^"]{40,}"/);
        assert.match(html, /<h1 class="display">[^<]+<\/h1>/);
        assert.match(html, /"@type":"FAQPage"/);
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"BreadcrumbList"/);
        assert.match(html, /1975/);
        assert.doesNotMatch(html, /OpenAI|Bloomberg aggregate|1975–2020|1975-2020/i);
        assert.doesNotMatch(html, /href="\/\?[^"]*&(?!amp;)/);
        assert.match(sitemap, new RegExp(`<loc>https://firecalc.ai${path}</loc>\\s*<lastmod>2026-11-23</lastmod>`));
        assert.ok(llms.includes(`https://firecalc.ai${path}`), path);
        if (path !== '/guides') assert.ok(hub.includes(`href="${path}"`), path);
        const links = [...html.matchAll(/href="(\/\?[^"]+)"/g)].map(item => item[1].replace(/&amp;/g, '&'));
        if (path !== '/guides') assert.ok(links.length >= 1, file);
        for (const link of links) {
            const parsed = IO.parseShareParams(link.replace(/^\//, ''));
            assert.equal(parsed.empty, false, link);
            assert.ok(parsed.kind === 'accumulation' || parsed.kind === 'retirement', link);
        }
        if (source) {
            assert.ok(html.includes(CONSENT_TEXT), file);
            assert.equal(html.match(/data-source="([^"]+)"/)[1], source);
            assert.ok(SOURCES.has(source), source);
            assert.equal(html.match(/name="return_to" value="([^"]+)"/)[1], path);
            assert.ok(ALLOWED_RETURNS.has(path), path);
            assert.match(html, /action="\/api\/signup"/);
        } else {
            assert.doesNotMatch(html, /data-signup/);
        }
        assert.doesNotMatch(html, /runRetirementTrial|runAccumulationTrial/);
    }

    const lean = read('guides/lean-fire.html');
    const leanSave = runSavings(PLANS.leanSave);
    const leanRet = runRetirement(PLANS.leanRetShuf);
    assert.match(lean, new RegExp(`the median path takes ${leanSave.median} years`));
    assert.match(lean, new RegExp(`${leanRet.successes} of ${leanRet.n.toLocaleString('en-US')}`));

    const bar = read('guides/barista-fire.html');
    const barOff = runRetirement(PLANS.barOff);
    const barOn = runRetirement(PLANS.barOnShuf);
    assert.match(bar, new RegExp(`${barOff.successes} of ${barOff.n}`));
    assert.match(bar, new RegExp(`${barOn.successes} of ${barOn.n.toLocaleString('en-US')}`));

    const at40 = read('guides/retire-at-40.html');
    const save40 = runSavings(PLANS.r40Save);
    const ret40 = runRetirement(PLANS.r40Ret);
    assert.match(at40, new RegExp(`the median path takes ${save40.median} years`));
    assert.match(at40, new RegExp(`${ret40.successes} of ${ret40.n}`));
    assert.match(at40, /one complete 50-year window|1 complete 50-year window|has 1 complete/);

    const swr = read('guides/safe-withdrawal-rate.html');
    const four = runRetirement(swrPlan(40000, 40, 'shuffled'));
    const three = runRetirement(swrPlan(32500, 40, 'shuffled'));
    assert.match(swr, new RegExp(`${four.successes} of 1,000`));
    assert.match(swr, new RegExp(`${three.successes} of 1,000`));
    assert.match(swr, /not a full-history Trinity study/);

    const crash = read('guides/market-crash-at-retirement.html');
    assert.match(crash, /2000–2024, 25 years/);
    assert.match(crash, /2008–2024, 17 years/);
    assert.match(crash, /2022–2024, 3 years/);
    assert.match(crash, /−14\.16%/);
    assert.match(crash, /−17\.96%/);

    const ladder = read('guides/roth-conversion-ladder.html');
    const tax0 = runRetirement(PLANS.tax0);
    const tax22 = runRetirement(PLANS.tax22);
    assert.match(ladder, new RegExp(`${tax0.successes} of 1,000`));
    assert.match(ladder, new RegExp(`${tax22.successes} of 1,000`));
    assert.match(ladder, /Publication 590-B/);
    assert.match(ladder, /does not track accounts/);

    const ss = read('guides/social-security-early-retirement.html');
    const off = runRetirement(PLANS.ssOff);
    const at67 = runRetirement(PLANS.ss67);
    assert.match(ss, new RegExp(`${off.successes} of 1,000`));
    assert.match(ss, new RegExp(`${at67.successes} of 1,000`));
    assert.match(ss, /ssa\.gov/);

    const kids = read('guides/retiring-early-with-kids.html');
    const kid95 = runRetirement(PLANS.kids95);
    assert.match(kids, new RegExp(`${kid95.successes} of ${kid95.n.toLocaleString('en-US')}`));
    assert.match(kids, /irs\.gov\/taxtopics\/tc313/);
    assert.match(kids, /no 529/i);

    const seq = read('guides/sequence-of-returns.html');
    const seqHist = runRetirement(PLANS.seq);
    const low = seqHist.windows.reduce((a, b) => a.endReal < b.endReal ? a : b);
    assert.match(seq, new RegExp(String(low.start)));
    assert.match(seq, /\$3,619,589|\$13,102,244/);

    const coast = read('coast-fire-calculator.html');
    const coastSave = runSavings(PLANS.coast);
    assert.match(coast, new RegExp(`the median path takes ${coastSave.median} years`));
    assert.match(coast, /does not solve for/);
    assert.match(coast, /<h1 class="display">Coast FIRE calculator<\/h1>/);
    assert.match(coast, /\$75,525/);
    assert.match(coast, /\$108,665/);
    assert.match(coast, /\$155,512/);
    assert.match(coast, /\$219,314/);

    const early = read('early-retirement-calculator.html');
    assert.match(early, /<title>Can I retire early\? Early retirement calculator — FIREcalc<\/title>/);
    assert.match(early, /<link rel="canonical" href="https:\/\/firecalc\.ai\/early-retirement-calculator">/);
    assert.match(early, /<h1 class="display">Can I retire early\? Early retirement calculator<\/h1>/);
    assert.match(early, /Quick-start early retirement scenarios/);
    assert.match(early, /Retire at 40/);
    assert.match(early, /Retire at 55/);
    assert.match(early, /"@type":"FAQPage"/);
    assert.match(early, /Can I retire early\?/);
    assert.doesNotMatch(early, /fetch\(|\/api\/compute/);

    const ssCalc = read('social-security-early-retirement-calculator.html');
    assert.match(ssCalc, /<h1 class="display">How to calculate Social Security benefits if you retire early<\/h1>/);
    assert.match(ssCalc, /<title>How to calculate Social Security benefits if you retire early — FIREcalc<\/title>/);

    const ssGuide = read('guides/social-security-early-retirement.html');
    assert.match(ssGuide, /70\.0%/);
    assert.match(ssGuide, /86\.7%/);
    assert.match(ssGuide, /93\.3%/);
    assert.match(ssGuide, /124\.0%/);
    assert.match(ssGuide, /35 highest/);
    assert.match(ssGuide, /social-security-early-retirement-calculator/);

    const at50 = read('guides/retire-at-50.html');
    assert.match(at50, /\$2,285,714/);
    assert.match(at50, /\$2,000,000/);
    assert.match(at50, /fire-number-calculator/);
    assert.match(at50, /<h1 class="display">How much do I need to retire at 50\?<\/h1>/);
    assert.match(at50, /How much should you have saved by 50\?/);
    const at45 = read('guides/retire-at-45.html');
    assert.match(at45, /\$1,750,000/);
    assert.match(at45, /\$2,000,000/);
    assert.match(at45, /spending ÷ 0\.04|spending ÷ 0.04|× 25/);

    const fatCalc = read('fat-fire-calculator.html');
    assert.match(fatCalc, /\$4,500,000/);
    assert.match(fatCalc, /\$180,000/);
    assert.match(fatCalc, /guides\/fat-fire/);
    assert.match(fatCalc, /href="\/chubby-fire-calculator"/);
    assert.match(read('lean-fire-calculator.html'), /href="\/chubby-fire-calculator"/);
});

function pageFile(path) {
    if (path === '/') return 'index.html';
    const clean = path.replace(/\/$/, '');
    const candidates = [clean.slice(1), clean.slice(1) + '.html', clean.slice(1) + '/index.html'];
    return candidates.find((file) => existsSync(file) && statSync(file).isFile()) || null;
}

test('chubby FIRE and 4% income pages keep the arithmetic and internal links', () => {
    const chubby = read('chubby-fire-calculator.html');
    assert.match(chubby, /<title>Chubby FIRE calculator — FIREcalc<\/title>/);
    assert.match(chubby, /<link rel="canonical" href="https:\/\/firecalc\.ai\/chubby-fire-calculator">/);
    assert.match(chubby, /chubby FIRE calculator/i);
    assert.match(chubby, /href="\/blog\/chubby-fire-number-calculator"/);
    assert.match(chubby, /href="\/fat-fire-calculator"/);
    assert.match(chubby, /href="\/lean-fire-calculator"/);
    for (const spending of [80000, 100000, 125000, 150000]) {
        for (const tenths of [35, 40, 45]) {
            const portfolio = portfolioForRate(spending, tenths);
            assert.ok(chubby.includes('$' + portfolio.toLocaleString('en-US')), `${spending} at ${tenths}`);
        }
    }
    assert.equal(portfolioForRate(125000, 40), 3125000);
    assert.equal(portfolioForRate(125000, 35), 3571429);
    assert.equal(portfolioForRate(80000, 45), 1777778);
    assert.match(read('blog/chubby-fire-number-calculator.html'), /href="\/chubby-fire-calculator"/);
    assert.match(read('index.html'), /href="\/chubby-fire-calculator"/);
    assert.match(read('index.html'), /href="\/4-percent-rule"/);

    const index = read('4-percent-rule.html');
    assert.match(index, /<link rel="canonical" href="https:\/\/firecalc\.ai\/4-percent-rule">/);
    assert.match(index, /id="rule-portfolio"/);
    assert.match(index, /125,000 times 0\.04 is \$5,000/);
    assert.match(index, /4,500,000 times 0\.04 is \$180,000/);
    assert.match(index, /href="\/4-percent-rule\/750k"/);
    assert.match(index, /href="\/4-percent-rule\/4-million"/);
    assert.match(index, /href="\/early-retirement-calculator"/);
    assert.match(index, /<h1 class="display">Can I retire on the 4% rule\?<\/h1>/);
    const indexTitle = index.match(/<title>([^<]+)<\/title>/)[1];
    const indexDesc = index.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(indexTitle.length >= 55 && indexTitle.length <= 65, `index title ${indexTitle.length}`);
    assert.ok(indexDesc.length >= 140 && indexDesc.length <= 155, `index description ${indexDesc.length}`);
    assert.doesNotMatch(index, /fetch\(|\/api\/compute|runRetirementTrial/);
    assert.equal(annualIncome(125000, 40), 5000);
    assert.equal(annualIncome(4500000, 40), 180000);
    assert.equal(formatMonthly(monthlyCents(5000)), '$416.67');
    assert.equal(formatMonthly(monthlyCents(40000)), '$3,333.33');
    assert.equal(formatMonthly(monthlyCents(180000)), '$15,000');

    const footer = read('guides/four-percent-rule.html');
    assert.match(footer, /aria-label="Calculators"/);
    assert.match(footer, /href="\/chubby-fire-calculator"/);
    assert.match(footer, /href="\/4-percent-rule"/);
    assert.match(read('blog/index.html'), /aria-label="Calculators"/);
    assert.match(read('guides/fire-number.html'), /aria-label="Calculators"/);

    for (const size of RULE_SIZES) {
        const html = read(`4-percent-rule/${size.slug}.html`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://firecalc.ai/4-percent-rule/${size.slug}">`));
        assert.match(html, new RegExp(`<h1 class="display">Can you retire on ${size.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\?<\\/h1>`));
        assert.match(html, /href="\/guides\/four-percent-rule"/);
        assert.match(html, /href="\/guides\/safe-withdrawal-rate"/);
        assert.match(html, /href="\/blog\/is-the-4-percent-rule-safe-for-early-retirees"/);
        assert.match(html, /href="\/guides\/sequence-of-returns"/);
        assert.match(html, /href="\/early-retirement-calculator"/);
        assert.match(html, /Can you retire on /);
        assert.match(html, /30-year retirement/);
        assert.match(html, /40-year early retirement/);
        assert.match(html, /Social Security/);
        assert.match(html, /"@type":"FAQPage"/);
        assert.match(html, new RegExp(`How long will ${size.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} last at 4%\\?`));
        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
        assert.ok(title.length >= 55 && title.length <= 65, `${size.slug} title ${title.length}`);
        assert.ok(desc.length >= 140 && desc.length <= 155, `${size.slug} description ${desc.length}`);
        for (const tenths of RULE_RATES) {
            const annual = annualIncome(size.portfolio, tenths);
            assert.ok(html.includes('$' + annual.toLocaleString('en-US')), `${size.slug} ${tenths}`);
            assert.ok(html.includes(formatMonthly(monthlyCents(annual))), `${size.slug} monthly ${tenths}`);
        }
        const four = annualIncome(size.portfolio, 40);
        assert.ok(html.includes(formatMonthly(grossUpCents(four, 15))), size.slug + ' tax');
        for (const save of SAVINGS_AMOUNTS) {
            const result = runSavings({
                currentAge: 35,
                currentSavings: 0,
                income: save,
                expenses: 0,
                targetAmount: size.portfolio,
                stockAllocationPercent: 70,
                incomeGrowthPercent: 0,
                simulationCount: 1000,
                returnMode: 'shuffled'
            });
            if (result.median == null) assert.match(html, /median path did not arrive within 50 years/);
            else assert.match(html, new RegExp(`the median path takes ${result.median} years`));
            assert.match(html, new RegExp(`${size.portfolio / save} years of contributions`));
        }
        const links = [...html.matchAll(/href="(\/[^"?#:][^"]*)"/g)].map((item) => item[1].replace(/&amp;/g, '&').split('#')[0].split('?')[0]);
        for (const link of links) {
            assert.ok(pageFile(link), `${size.slug} missing ${link}`);
        }
    }
    for (const file of ['chubby-fire-calculator.html', '4-percent-rule.html', 'guides/index.html']) {
        const html = read(file);
        const links = [...html.matchAll(/href="(\/[^"?#:][^"]*)"/g)].map((item) => item[1].replace(/&amp;/g, '&').split('#')[0].split('?')[0]);
        for (const link of links) assert.ok(pageFile(link), `${file} missing ${link}`);
    }
});

test('early-retirement Social Security factors match the SSA whole-year chart', () => {
    const pct = (age) => Math.round(claimFactor(age) * 1000) / 10;
    assert.equal(pct(62), 70);
    assert.equal(pct(63), 75);
    assert.equal(pct(64), 80);
    assert.equal(pct(65), 86.7);
    assert.equal(pct(66), 93.3);
    assert.equal(pct(67), 100);
    assert.equal(pct(68), 108);
    assert.equal(pct(69), 116);
    assert.equal(pct(70), 124);
    assert.equal(claimFactor(61), null);
    assert.equal(claimFactor(71), null);
    const early = careerAverage(25, 70000);
    assert.equal(early.zeros, 10);
    assert.equal(early.counted, 25);
    assert.equal(early.sum, 25 * 70000);
    assert.equal(early.aime, (25 * 70000) / 420);
    assert.equal(early.ratio, 25 / 35);
    const full = careerAverage(40, 80000);
    assert.equal(full.zeros, 0);
    assert.equal(full.counted, 35);
    assert.equal(full.ratio, 1);
    assert.equal(full.aime, (35 * 80000) / 420);
    const browser = read('ss-estimator.js');
    const lib = read('content/ss-estimate.mjs').replace(/^export /gm, '');
    assert.ok(browser.startsWith(lib));
    assert.doesNotMatch(browser, /fetch\(|XMLHttpRequest|WebSocket|bend point \$/);
    assert.match(browser, /Estimate, not an SSA benefit|not an SSA benefit/);
});
