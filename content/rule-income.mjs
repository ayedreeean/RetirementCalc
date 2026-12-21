// Income at a withdrawal rate, years to save that portfolio, and 4% survival.
// Annual income is portfolio × rate, rounded to the nearest dollar.
// Monthly income is that annual amount ÷ 12, rounded to the nearest cent.
// Savings years come from runSavings. Survival counts come from runRetirement.
// This file does not run in the browser.
import { runSavings, runRetirement, baseRetirement } from './scenarios.mjs';

export const RULE_RATES = [30, 35, 40, 45, 50];
export const SAVINGS_AMOUNTS = [25000, 50000, 100000];

export const RULE_SIZES = [
    { portfolio: 500000, slug: '500k', label: '$500,000' },
    { portfolio: 750000, slug: '750k', label: '$750,000' },
    { portfolio: 1000000, slug: '1-million', label: '$1 million' },
    { portfolio: 1500000, slug: '1-5-million', label: '$1.5 million' },
    { portfolio: 2000000, slug: '2-million', label: '$2 million' },
    { portfolio: 2500000, slug: '2-5-million', label: '$2.5 million' },
    { portfolio: 3000000, slug: '3-million', label: '$3 million' },
    { portfolio: 4000000, slug: '4-million', label: '$4 million' },
    { portfolio: 4500000, slug: '4-5-million', label: '$4.5 million' },
    { portfolio: 5000000, slug: '5-million', label: '$5 million' }
];

export function annualIncome(portfolio, tenths) {
    return Math.round(portfolio * tenths / 1000);
}

export function portfolioForRate(spending, tenths) {
    return Math.round(spending * 1000 / tenths);
}

export function monthlyCents(annual) {
    return Math.round(annual * 100 / 12);
}

export function grossUpCents(annual, taxPercent) {
    return Math.round(annual * 10000 / (100 - taxPercent));
}

export function formatMonthly(cents) {
    const dollars = Math.floor(Math.abs(cents) / 100);
    const rem = Math.abs(cents) % 100;
    const text = '$' + dollars.toLocaleString('en-US');
    if (rem === 0) return text;
    return text + '.' + String(rem).padStart(2, '0');
}

function dollars(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
}

function rateLabel(tenths) {
    return (tenths / 10) + '%';
}

function facts(pairs) {
    return `<dl class="plan-facts">${pairs.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('')}</dl>`;
}

function incomeRows(portfolio) {
    return RULE_RATES.map((tenths) => {
        const annual = annualIncome(portfolio, tenths);
        return `<tr><td>${rateLabel(tenths)}</td><td>${dollars(annual)}</td><td>${formatMonthly(monthlyCents(annual))}</td></tr>`;
    }).join('');
}

function savingsCfg(portfolio, income) {
    return {
        currentAge: 35,
        currentSavings: 0,
        income,
        expenses: 0,
        targetAmount: portfolio,
        stockAllocationPercent: 70,
        incomeGrowthPercent: 0,
        simulationCount: 1000,
        returnMode: 'shuffled'
    };
}

function retirementCfg(portfolio, annual) {
    return {
        ...baseRetirement,
        retirementAge: 50,
        retirementSavings: portfolio,
        annualWithdrawal: annual,
        stockAllocationPercent: 60,
        horizonYears: 40,
        returnMode: 'historical'
    };
}

function survivalCfg(portfolio, annual, extra) {
    return {
        ...baseRetirement,
        retirementSavings: portfolio,
        annualWithdrawal: annual,
        stockAllocationPercent: 60,
        ...extra
    };
}

function countText(result) {
    const n = result.n.toLocaleString('en-US');
    return `${result.successes.toLocaleString('en-US')} of ${n}`;
}

function runSurvival(portfolio, annual) {
    const y30 = { retirementAge: 65, horizonYears: 30 };
    const y40 = { retirementAge: 50, horizonYears: 40 };
    const ss = { includeSS: true, ssMonthlyBenefit: 2000, ssClaimingAge: 67 };
    return {
        y30h: runRetirement(survivalCfg(portfolio, annual, { ...y30, returnMode: 'historical' })),
        y30s: runRetirement(survivalCfg(portfolio, annual, { ...y30, returnMode: 'shuffled' })),
        y40h: runRetirement(survivalCfg(portfolio, annual, { ...y40, returnMode: 'historical' })),
        y40s: runRetirement(survivalCfg(portfolio, annual, { ...y40, returnMode: 'shuffled' })),
        y40taxH: runRetirement(survivalCfg(portfolio, annual, { ...y40, returnMode: 'historical', taxRatePercent: 15 })),
        y40taxS: runRetirement(survivalCfg(portfolio, annual, { ...y40, returnMode: 'shuffled', taxRatePercent: 15 })),
        y40ssH: runRetirement(survivalCfg(portfolio, annual, { ...y40, returnMode: 'historical', ...ss })),
        y40ssS: runRetirement(survivalCfg(portfolio, annual, { ...y40, returnMode: 'shuffled', ...ss })),
        link30: survivalCfg(portfolio, annual, { ...y30, returnMode: 'historical' }),
        link40: survivalCfg(portfolio, annual, { ...y40, returnMode: 'historical' }),
        linkSS: survivalCfg(portfolio, annual, { ...y40, returnMode: 'shuffled', ...ss })
    };
}

function plainYears(portfolio, save) {
    const years = portfolio / save;
    if (Number.isInteger(years)) return years;
    const tenths = Math.round(years * 10) / 10;
    if (Math.abs(years - tenths) < 1e-9) return tenths;
    throw new Error(`non-integral contribution years for ${portfolio} / ${save}`);
}

function savingsSentence(ctx, portfolio, save, result) {
    const plain = plainYears(portfolio, save);
    let engine;
    if (result.median == null) {
        engine = `On seed ${ctx.SEED}, the median path did not arrive within 50 years.`;
    } else {
        const fast = result.p10 == null ? '' : ` The faster 10% are there by ${result.p10} years.`;
        const slow = result.p90 == null
            ? ' The slower 10% did not arrive within 50 years.'
            : ` The slower 10% take at least ${result.p90} years.`;
        engine = `On seed ${ctx.SEED}, the median path takes ${result.median} years.${fast}${slow}`;
    }
    return `Saving ${ctx.money(save)} a year from $0, with no investment return, takes ${plain} years of contributions to reach ${ctx.money(portfolio)}. ${engine} ${result.reached.toLocaleString('en-US')} of ${result.n.toLocaleString('en-US')} shuffled paths reached the goal inside 50 years.`;
}

function monthlySentence(annual) {
    const shown = formatMonthly(monthlyCents(annual));
    if (annual % 12 === 0) return `${dollars(annual)} divided by 12 is ${shown} exactly.`;
    return `${dollars(annual)} divided by 12 is not a whole number of dollars. Rounded to the nearest cent, the monthly income is ${shown}.`;
}

function afterTaxMonthly(annual) {
    return formatMonthly(monthlyCents(Math.round(annual * 85 / 100)));
}

const SPECIFIC = {
    '500k': (four) => `Four percent of $500,000 is ${dollars(four)} a year. That is ${dollars(32000 - four)} a year less than the lean FIRE example, which spends $32,000 from an $800,000 portfolio. On a withdrawal this small, a few thousand dollars of tax is a large share of the income.`,
    '750k': (four) => `Four percent of $750,000 is ${dollars(four)} a year. That sits between the $20,000 lean-side draw on $500,000 and the $32,000 lean FIRE example. A $2,000 monthly Social Security check is a large share of this budget once it starts.`,
    '1-million': (four) => `Four percent of $1 million is ${dollars(four)} a year. This is the balance the <a href="/guides/four-percent-rule">4% rule guide</a> tests for 30 years. That guide prints the historical-window count. This page prints the income and the 30-year versus 40-year survival odds.`,
    '1-5-million': (four) => `Four percent of $1.5 million is ${dollars(four)} a year. The <a href="/early-retirement-calculator">early retirement calculator</a> opens a nearby example, $70,000 of spending from $1,750,000, which is also 4 percent.`,
    '2-million': (four) => `Four percent of $2 million is ${dollars(four)} a year. The <a href="/guides/retire-at-50">retire-at-50 guide</a> divides $80,000 by 0.04 and gets this same $2,000,000.`,
    '2-5-million': (four) => `Four percent of $2.5 million is ${dollars(four)} a year. That is the bottom of the band on the <a href="/chubby-fire-calculator">chubby FIRE calculator</a>: $100,000 divided by 0.04 is $2,500,000.`,
    '3-million': (four) => `Four percent of $3 million is ${dollars(four)} a year. The chubby worked example spends $125,000, which needs $3,125,000 at 4 percent. That portfolio is $125,000 larger than $3 million.`,
    '4-million': (four) => `Four percent of $4 million is ${dollars(four)} a year. That is $35,000 a year more than the chubby $125,000 example, and $20,000 a year less than the $180,000 fat FIRE example on $4.5 million.`,
    '4-5-million': (four) => `Four percent of $4.5 million is ${dollars(four)} a year. 4,500,000 times 0.04 is 180,000, with no rounding. That is the spending on the <a href="/fat-fire-calculator">fat FIRE calculator</a>.`,
    '5-million': (four) => `Four percent of $5 million is ${dollars(four)} a year. That is $20,000 a year more than the $180,000 fat FIRE example. The extra $500,000 of portfolio, at 4 percent, is that $20,000.`
};

function sizeNote(slug, four) {
    const note = SPECIFIC[slug];
    if (!note) throw new Error('missing note for ' + slug);
    return note(four);
}

function pageTitle(label) {
    return `Can I retire on ${label}? 4% rule survival odds — FIREcalc`;
}

function pageDescription(label, four, monthly) {
    return `Can I retire on ${label}? 4% pays ${dollars(four)} a year, ${monthly} a month. See 30-year vs 40-year survival odds, taxes, inflation, and Social Security.`;
}

export function ruleCards() {
    const cards = {
        '4-percent-rule-income': ['/4-percent-rule', '4% rule: can I retire?', '4% income plus 30-year vs 40-year survival odds. No server.']
    };
    for (const size of RULE_SIZES) {
        const four = annualIncome(size.portfolio, 40);
        cards['rule-' + size.slug] = [
            `/4-percent-rule/${size.slug}`,
            `Can I retire on ${size.label}?`,
            `${dollars(four)} a year at 4%. 30-year vs 40-year survival, taxes, and Social Security.`
        ];
    }
    return cards;
}

export function ruleCalcScript() {
    const pages = JSON.stringify(Object.fromEntries(RULE_SIZES.map((size) => [size.portfolio, `/4-percent-rule/${size.slug}`])));
    return `<script>
(function () {
    var input = document.getElementById('rule-portfolio');
    var out = document.getElementById('rule-result');
    var openLink = document.getElementById('rule-open');
    var pages = ${pages};
    var rates = [30, 35, 40, 45, 50];
    function parseDollars(value) {
        var cleaned = String(value).replace(/,/g, '').trim();
        if (!/^\\d+(\\.\\d{1,2})?$/.test(cleaned)) return null;
        var n = Number(cleaned);
        if (!isFinite(n) || n <= 0 || n > 1000000000000) return null;
        return n;
    }
    function annualOf(portfolio, tenths) {
        return Math.round(portfolio * tenths / 1000);
    }
    function money(n) {
        return '$' + Math.round(n).toLocaleString('en-US');
    }
    function monthlyOf(annual) {
        var cents = Math.round(annual * 100 / 12);
        var dollars = Math.floor(cents / 100);
        var rem = cents % 100;
        var text = '$' + dollars.toLocaleString('en-US');
        if (rem) text += '.' + (rem < 10 ? '0' : '') + rem;
        return text;
    }
    function render() {
        var portfolio = parseDollars(input.value);
        out.replaceChildren();
        if (portfolio == null) {
            var msg = document.createElement('p');
            msg.textContent = 'Enter a portfolio greater than zero, up to $1,000,000,000,000.';
            out.appendChild(msg);
            openLink.hidden = true;
            return;
        }
        var table = document.createElement('table');
        table.className = 'year-table';
        var thead = document.createElement('thead');
        var head = document.createElement('tr');
        ['Rate', 'Annual income', 'Monthly income'].forEach(function (label) {
            var th = document.createElement('th');
            th.textContent = label;
            head.appendChild(th);
        });
        thead.appendChild(head);
        table.appendChild(thead);
        var tbody = document.createElement('tbody');
        rates.forEach(function (tenths) {
            var annual = annualOf(portfolio, tenths);
            var tr = document.createElement('tr');
            [(tenths / 10) + '%', money(annual), monthlyOf(annual)].forEach(function (cell) {
                var td = document.createElement('td');
                td.textContent = cell;
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        out.appendChild(table);
        var note = document.createElement('p');
        note.textContent = 'Annual income is the portfolio times the rate, rounded to the nearest dollar. Monthly income is that annual amount divided by 12, rounded to the nearest cent. This multiplication does not run the 1975–2024 test.';
        out.appendChild(note);
        var key = String(Math.round(portfolio));
        if (pages[key] && Math.round(portfolio) === portfolio) {
            openLink.hidden = false;
            openLink.setAttribute('href', pages[key]);
        } else {
            openLink.hidden = true;
        }
    }
    input.addEventListener('input', render);
    render();
})();
</script>`;
}

export function buildRuleIndex(ctx) {
    const example = retirementCfg(1000000, annualIncome(1000000, 40));
    const primary = ctx.link('retirement', null, example);
    const oddAnnual = annualIncome(125000, 40);
    const fatAnnual = annualIncome(4500000, 40);
    const million = runSurvival(1000000, 40000);
    const sizeRows = RULE_SIZES.map((size) => {
        const four = annualIncome(size.portfolio, 40);
        return `<tr><td><a href="/4-percent-rule/${size.slug}">${size.label}</a></td><td>${dollars(four)}</td><td>${formatMonthly(monthlyCents(four))}</td></tr>`;
    }).join('');
    return {
        id: '4-percent-rule-income',
        kind: 'landing',
        path: '/4-percent-rule',
        file: '4-percent-rule.html',
        source: '4-percent-rule',
        targetQuery: 'can I retire on the 4% rule',
        title: 'Can I retire on the 4% rule? Income and survival — FIREcalc',
        description: 'Can I retire on 4% of $500k to $5 million? See first-year income plus 30-year vs 40-year survival odds, taxes, inflation, and Social Security.',
        crumb: '4% rule income',
        eyebrow: 'Calculator',
        h1: 'Can I retire on the 4% rule?',
        lede: `The 4% rule names a first-year income: the portfolio times 0.04. Can you retire on that income is a longer question. On $1 million, 4% is $40,000 a year. In this 1975–2024 sample, ${countText(million.y30h)} complete 30-year windows and ${countText(million.y40h)} complete 40-year windows kept a balance above zero, with 60% stocks, 0% tax, and Social Security off. Type a portfolio below. The form multiplies. The portfolio pages open the survival test.`,
        primary,
        links: [
            { href: primary, label: 'Test $1 million at 4%' },
            { href: '/early-retirement-calculator', label: 'Can I retire early?' },
            { href: '/4-percent-rule/1-million', label: 'Can I retire on $1 million?', ghost: true }
        ],
        hint: 'The $1 million button opens a 40-year withdrawal of $40,000, 60% stocks, 0% tax, Social Security off. The form below only multiplies. Survival counts are on the portfolio pages.',
        related: ['early-retirement-calculator', 'four-percent-rule', 'safe-withdrawal-rate', 'chubby-fire-calculator'],
        faqs: [
            { q: 'Can I retire on the 4% rule?', a: `The rule names the first-year withdrawal. It does not answer whether that withdrawal lasts. On $1 million, 4% is $40,000. In this sample, ${countText(million.y30h)} complete 30-year windows and ${countText(million.y40h)} complete 40-year windows stayed above zero at 0% tax with Social Security off. The sample starts in 1975, so it is not a full-history Trinity study.` },
            { q: 'Does this calculator run on a server?', a: 'No. The form multiplies in your browser. It does not call an API. The portfolio pages print survival counts from the same engine the calculator uses, and they link a prefilled FIREcalc withdrawal for that balance.' },
            { q: 'What is 125,000 times 0.04?', a: `125,000 times 0.04 is ${dollars(oddAnnual)} a year. Divided by 12, that is ${formatMonthly(monthlyCents(oddAnnual))} a month. There is no separate page for a $125,000 portfolio. Type it in the form.` },
            { q: 'Is the multiplication the historical 4% test?', a: 'No. William Bengen’s 1994 paper and the Trinity study measured an inflation-adjusted withdrawal over historical cohorts of roughly 30 years. Multiplying a balance by 0.04 names the first-year income. The survival counts on the portfolio pages are the 1975–2024 test of that income.' }
        ],
        body: `
            <form id="rule-calc" class="ss-estimate" action="#rule-result" onsubmit="return false">
                <h2>Portfolio times the rate</h2>
                <div class="field">
                    <div class="field-label"><label for="rule-portfolio">Portfolio</label></div>
                    <div class="input-wrap" data-prefix="$"><input id="rule-portfolio" type="text" inputmode="decimal" value="1,000,000" autocomplete="off"></div>
                </div>
                <p class="field-note">The default is $1,000,000. Commas are optional. The five rates are fixed. Change the portfolio and the table updates on this page.</p>
                <div id="rule-result" aria-live="polite"></div>
                <p><a id="rule-open" href="/4-percent-rule/1-million" hidden>Open the page for this portfolio</a></p>
            </form>
            ${ruleCalcScript()}
            <h2>Two products people type into a search box</h2>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Portfolio</th><th>Rate</th><th>Annual income</th><th>Monthly income</th></tr></thead><tbody>
            <tr><td>$125,000</td><td>4%</td><td>${dollars(oddAnnual)}</td><td>${formatMonthly(monthlyCents(oddAnnual))}</td></tr>
            <tr><td><a href="/4-percent-rule/4-5-million">$4,500,000</a></td><td>4%</td><td>${dollars(fatAnnual)}</td><td>${formatMonthly(monthlyCents(fatAnnual))}</td></tr>
            </tbody></table></div>
            <p>125,000 times 0.04 is ${dollars(oddAnnual)}. ${monthlySentence(oddAnnual)} 4,500,000 times 0.04 is ${dollars(fatAnnual)}. ${monthlySentence(fatAnnual)} The $4,500,000 row is the fat FIRE portfolio. The $125,000 row is small for a retirement balance. Both products are the same multiplication.</p>
            <h2>Can you retire on these round portfolios?</h2>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Portfolio</th><th>4% annual income</th><th>4% monthly income</th></tr></thead><tbody>${sizeRows}</tbody></table></div>
            <p>Each link has the same balance at 3%, 3.5%, 4.5%, and 5%, a 30-year versus 40-year survival breakdown, a 15% simple tax, Social Security at $2,000 a month from 67, and years to save that balance at $25,000, $50,000, and $100,000 a year. At 0% tax and Social Security off, the 4% survival count does not change when the portfolio and the withdrawal scale together. Social Security is a fixed dollar check, so it moves the odds more on a smaller portfolio. The savings years use the same engine as the calculator, seed ${ctx.SEED}.</p>
            <p>A longer early retirement is a different horizon from the classic 30-year study. The <a href="/early-retirement-calculator">early retirement calculator</a> opens retire-at-40, 45, 50, and 55 examples on this same engine.</p>
            <p class="callout">A rate times a balance is the first-year withdrawal. It is not a survival count, and it is not advice. Open a portfolio page for the 30-year and 40-year counts inside 1975–2024.</p>
            <h2>Questions people ask next</h2>`
    };
}

export function buildRulePages(ctx) {
    return RULE_SIZES.map((size, index) => {
        const four = annualIncome(size.portfolio, 40);
        const monthly = formatMonthly(monthlyCents(four));
        const afterTax = afterTaxMonthly(four);
        const gross = formatMonthly(grossUpCents(four, 15));
        const runs = SAVINGS_AMOUNTS.map((save) => ({ save, result: runSavings(savingsCfg(size.portfolio, save)) }));
        const survive = runSurvival(size.portfolio, four);
        const retire = retirementCfg(size.portfolio, four);
        const primary = ctx.link('retirement', null, retire);
        const link30 = ctx.link('retirement', null, survive.link30);
        const link40 = ctx.link('retirement', null, survive.link40);
        const linkSS = ctx.link('retirement', null, survive.linkSS);
        const middle = runs[1];
        const saveLink = ctx.link('accumulation', null, savingsCfg(size.portfolio, middle.save));
        const prev = RULE_SIZES[index - 1];
        const next = RULE_SIZES[index + 1];
        const neighbors = [
            prev ? `<a href="/4-percent-rule/${prev.slug}">${prev.label}</a>` : '',
            next ? `<a href="/4-percent-rule/${next.slug}">${next.label}</a>` : ''
        ].filter(Boolean).join(' and ');
        const yearRows = runs.map(({ save, result }) => {
            const median = result.median == null ? 'Not within 50 years' : `${result.median} years`;
            return `<tr><td>${ctx.money(save)}</td><td>${plainYears(size.portfolio, save)} years</td><td>${median}</td></tr>`;
        }).join('');
        const other = RULE_SIZES.filter((item) => item.slug !== size.slug)
            .map((item) => `<a href="/4-percent-rule/${item.slug}">${item.label}</a>`)
            .join(', ');
        const fail40 = survive.y40s.earliest == null
            ? 'No shuffled 40-year path ran out of money.'
            : `The earliest shuffled 40-year failure ran out in year ${survive.y40s.earliest}.`;
        const description = pageDescription(size.label, four, monthly);
        return {
            id: 'rule-' + size.slug,
            kind: 'landing',
            path: `/4-percent-rule/${size.slug}`,
            file: `4-percent-rule/${size.slug}.html`,
            source: 'rule-' + size.slug,
            parent: { href: '/4-percent-rule', name: '4% rule income' },
            targetQuery: `can I retire on ${size.label}`,
            title: pageTitle(size.label),
            description,
            crumb: size.label,
            eyebrow: '4% rule',
            h1: `Can you retire on ${size.label}?`,
            lede: `Four percent of ${size.label} is ${dollars(four)} a year, ${monthly} a month. That is the first-year income, not a yes. On a 30-year retirement at age 65, ${countText(survive.y30h)} complete historical windows lasted. On a 40-year early retirement at age 50, ${countText(survive.y40h)} did. Both runs use 60% stocks, 0% tax, inflation on, and Social Security off. The buttons open those tests in FIREcalc.`,
            primary,
            links: [
                { href: link40, label: `40-year test on ${size.label}` },
                { href: link30, label: '30-year retirement' },
                { href: linkSS, label: '40 years with Social Security', ghost: true }
            ],
            hint: 'The 40-year link is age 50. The 30-year link is age 65. Both use 60% stocks, 0% tax, and Social Security off. The Social Security link claims $2,000 a month at 67, then runs shuffled years.',
            related: ['early-retirement-calculator', '4-percent-rule-income', 'four-percent-rule', 'safe-withdrawal-rate'],
            faqs: [
                { q: `Can I retire on ${size.label}?`, a: `Four percent of ${size.label} is ${dollars(four)} a year. In this 1975–2024 sample, ${countText(survive.y30h)} complete 30-year windows and ${countText(survive.y40h)} complete 40-year windows kept a balance above zero at 0% tax with Social Security off. Shuffled years lasted on ${countText(survive.y30s)} of the 30-year paths and ${countText(survive.y40s)} of the 40-year paths. That is a sample result, not a promise, and the file does not include 1966 or 1973–74.` },
                { q: `How long will ${size.label} last at 4%?`, a: `At 0% tax and Social Security off, every complete historical window in this sample lasted the full horizon: ${countText(survive.y30h)} for 30 years and ${countText(survive.y40h)} for 40 years. ${fail40} A longer retirement is a thinner historical sample: 21 complete 30-year windows, 11 complete 40-year windows.` },
                { q: `How much is 4% of ${size.label} per month after taxes?`, a: `4% of ${size.label} is ${dollars(four)} a year, ${monthly} a month before tax. If a 15% simple tax is paid from that withdrawal, 85% remains: ${afterTax} a month. If you need ${dollars(four)} after tax, the engine grosses the annual draw up: ${dollars(four)} divided by 0.85 is ${gross}. The survival buttons leave tax at 0% unless you change it.` },
                { q: `What does Social Security do to a 4% plan on ${size.label}?`, a: `The Social Security link claims $2,000 a month at 67, which is $24,000 a year once it starts. On the 40-year shuffled test, ${countText(survive.y40ssS)} paths lasted with that benefit on, against ${countText(survive.y40s)} with it off. The $2,000 figure is an example input, not an SSA benefit. A smaller portfolio feels a fixed check more than a larger one.` }
            ],
            body: `
            ${facts([['Portfolio', ctx.money(size.portfolio)], ['4% income', dollars(four)], ['4% monthly', monthly], ['After 15% tax', afterTax], ['30-year windows', countText(survive.y30h)], ['40-year windows', countText(survive.y40h)]])}
            <p>${sizeNote(size.slug, four)}</p>
            <h2>Can you retire on ${size.label}?</h2>
            <p>The 4% rule answers how much you can withdraw in year one. It does not answer how long ${size.label} lasts. These counts use the same engine as the calculator, seed ${ctx.SEED}, 60% stocks, spending raised with inflation. Historical cycles replay 1975–2024 in order. Shuffled years redraw those same rows. Neither sample includes 1966 or 1973–74.</p>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Test</th><th>Historical windows</th><th>Shuffled paths</th></tr></thead><tbody>
            <tr><td>30-year retirement, age 65, 0% tax, Social Security off</td><td>${countText(survive.y30h)}</td><td>${countText(survive.y30s)}</td></tr>
            <tr><td>40-year early retirement, age 50, 0% tax, Social Security off</td><td>${countText(survive.y40h)}</td><td>${countText(survive.y40s)}</td></tr>
            <tr><td>40-year, 15% simple tax, Social Security off</td><td>${countText(survive.y40taxH)}</td><td>${countText(survive.y40taxS)}</td></tr>
            <tr><td>40-year, 0% tax, $2,000 Social Security at 67</td><td>${countText(survive.y40ssH)}</td><td>${countText(survive.y40ssS)}</td></tr>
            </tbody></table></div>
            <p>At 0% tax and Social Security off, the 4% survival count is the same at every portfolio on this site, because the withdrawal scales with the balance. A 15% tax grosses the draw up, so the portfolio pays more than 4%. Social Security is a fixed $24,000 a year after 67, so it changes the odds more on ${size.label} than a percentage test does. ${fail40}</p>
            <p>Open the matching plan: <a href="${link30}">30-year retirement on ${size.label}</a>, <a href="${link40}">40-year early retirement</a>, or <a href="${linkSS}">40 years with Social Security</a>. Change the tax rate, the mix, or the benefit after the calculator opens. The <a href="/early-retirement-calculator">early retirement calculator</a> is the same engine with retire-at-40, 45, 50, and 55 examples.</p>
            <h2>Income at five rates</h2>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Withdrawal rate</th><th>Annual income</th><th>Monthly income</th></tr></thead><tbody>${incomeRows(size.portfolio)}</tbody></table></div>
            <p>Annual income is ${size.label} times the rate, rounded to the nearest dollar. Monthly income is that annual amount divided by 12, rounded to the nearest cent. ${monthlySentence(four)} A 4% withdrawal is 25 times spending the other way around: ${dollars(four)} divided by 0.04 is ${ctx.money(size.portfolio)}.</p>
            <h2>Sequence risk and tax</h2>
            <p>A down year sells shares to pay the withdrawal, and those shares are not there if markets recover. The first-year 4% sale on this portfolio is ${dollars(four)}. The percentage is the same 4% a $1 million portfolio uses for $40,000. The dollar amount is not. The <a href="/guides/safe-withdrawal-rate">safe withdrawal rate guide</a> compares rates on one $1 million portfolio. The <a href="/guides/sequence-of-returns">sequence of returns guide</a> shows why the start year moves the ending balance.</p>
            <p>The income in the table is before tax. Simple mode in the calculator grosses spending up by dividing by 1 minus the rate you type. At 15%, ${dollars(four)} divided by 0.85 is ${gross}, and the engine uses that unrounded quotient. After a 15% tax on the 4% withdrawal itself, the monthly amount left is ${afterTax}. State tax, the account type, and a bracket schedule are not in that division. The <a href="/blog/is-the-4-percent-rule-safe-for-early-retirees">4% rule post</a> is why a roughly 30-year study does not settle a retirement that lasts longer. The <a href="/guides/four-percent-rule">4% rule guide</a> is the historical-window test inside 1975–2024.</p>
            <h2>Years to reach ${size.label}</h2>
            <p>Each savings path starts at age 35 with $0. Income is the annual savings, expenses are $0, stocks are 70%, and the real raise is 0%, so the contribution stays constant in today’s dollars. The goal is ${ctx.money(size.portfolio)} of purchasing power. Returns are the 1975–2024 stock and Treasury series, shuffled, seed ${ctx.SEED}, 1,000 paths. The contributions-only column ignores those returns. It is the portfolio divided by the annual savings.</p>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Annual savings</th><th>Contributions only</th><th>Median shuffled path</th></tr></thead><tbody>${yearRows}</tbody></table></div>
            ${runs.map(({ save, result }) => `<p>${savingsSentence(ctx, size.portfolio, save, result)}</p>`).join('')}
            <p>Neighboring balances: ${neighbors}. Every round portfolio on this site: ${other}. The <a href="/4-percent-rule">4% rule income calculator</a> multiplies a balance that is not in this list. The years-saving button is <a href="${saveLink}">saving ${ctx.money(middle.save)} a year toward ${size.label}</a>.</p>
            <p class="callout">Open the button, then replace the withdrawal if you will actually spend a different amount. A 4% draw that also pays tax is no longer 4%. This is a sketch, not advice.</p>
            <h2>Questions people ask next</h2>`
        };
    });
}
