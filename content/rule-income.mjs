// Income at a withdrawal rate, and years to save that portfolio.
// Annual income is portfolio × rate, rounded to the nearest dollar.
// Monthly income is that annual amount ÷ 12, rounded to the nearest cent.
// Savings years come from runSavings. This file does not run in the browser.
import { runSavings, baseRetirement } from './scenarios.mjs';

export const RULE_RATES = [30, 35, 40, 45, 50];
export const SAVINGS_AMOUNTS = [25000, 50000, 100000];

export const RULE_SIZES = [
    { portfolio: 500000, slug: '500k', label: '$500,000' },
    { portfolio: 1000000, slug: '1-million', label: '$1 million' },
    { portfolio: 1500000, slug: '1-5-million', label: '$1.5 million' },
    { portfolio: 2000000, slug: '2-million', label: '$2 million' },
    { portfolio: 2500000, slug: '2-5-million', label: '$2.5 million' },
    { portfolio: 3000000, slug: '3-million', label: '$3 million' },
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

function plainYears(portfolio, save) {
    const years = portfolio / save;
    if (!Number.isInteger(years)) throw new Error(`non-integral contribution years for ${portfolio} / ${save}`);
    return years;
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

const SPECIFIC = {
    '500k': (four) => `Four percent of $500,000 is ${dollars(four)} a year. That is ${dollars(32000 - four)} a year less than the lean FIRE example, which spends $32,000 from an $800,000 portfolio. On a withdrawal this small, a few thousand dollars of tax is a large share of the income.`,
    '1-million': (four) => `Four percent of $1 million is ${dollars(four)} a year. This is the balance the <a href="/guides/four-percent-rule">4% rule guide</a> tests for 30 years. That guide prints the historical-window count. This page prints the income.`,
    '1-5-million': (four) => `Four percent of $1.5 million is ${dollars(four)} a year. The <a href="/early-retirement-calculator">early retirement calculator</a> opens a nearby example, $70,000 of spending from $1,750,000, which is also 4 percent.`,
    '2-million': (four) => `Four percent of $2 million is ${dollars(four)} a year. The <a href="/guides/retire-at-50">retire-at-50 guide</a> divides $80,000 by 0.04 and gets this same $2,000,000.`,
    '2-5-million': (four) => `Four percent of $2.5 million is ${dollars(four)} a year. That is the bottom of the band on the <a href="/chubby-fire-calculator">chubby FIRE calculator</a>: $100,000 divided by 0.04 is $2,500,000.`,
    '3-million': (four) => `Four percent of $3 million is ${dollars(four)} a year. The chubby worked example spends $125,000, which needs $3,125,000 at 4 percent. That portfolio is $125,000 larger than $3 million.`,
    '4-5-million': (four) => `Four percent of $4.5 million is ${dollars(four)} a year. 4,500,000 times 0.04 is 180,000, with no rounding. That is the spending on the <a href="/fat-fire-calculator">fat FIRE calculator</a>.`,
    '5-million': (four) => `Four percent of $5 million is ${dollars(four)} a year. That is $20,000 a year more than the $180,000 fat FIRE example. The extra $500,000 of portfolio, at 4 percent, is that $20,000.`
};

function sizeNote(slug, four) {
    const note = SPECIFIC[slug];
    if (!note) throw new Error('missing note for ' + slug);
    return note(four);
}

export function ruleCards() {
    const cards = {
        '4-percent-rule-income': ['/4-percent-rule', '4% rule income', 'Type a portfolio and multiply by 3% to 5%. No server.']
    };
    for (const size of RULE_SIZES) {
        const four = annualIncome(size.portfolio, 40);
        cards['rule-' + size.slug] = [
            `/4-percent-rule/${size.slug}`,
            `4% rule on ${size.label}`,
            `${dollars(four)} a year at 4%, ${formatMonthly(monthlyCents(four))} a month.`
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
    const sizeRows = RULE_SIZES.map((size) => {
        const four = annualIncome(size.portfolio, 40);
        return `<tr><td><a href="/4-percent-rule/${size.slug}">${size.label}</a></td><td>${dollars(four)}</td><td>${formatMonthly(monthlyCents(four))}</td></tr>`;
    }).join('');
    return {
        id: '4-percent-rule-income',
        kind: 'landing',
        path: '/4-percent-rule',
        file: '4-percent-rule/index.html',
        source: '4-percent-rule',
        targetQuery: '4% rule income',
        title: '4% rule income by portfolio size — FIREcalc',
        description: 'Multiply a portfolio by 3%, 3.5%, 4%, 4.5%, or 5% and read the annual and monthly income. 125,000 times 0.04 is $5,000. 4,500,000 times 0.04 is $180,000. The math runs in your browser.',
        crumb: '4% rule income',
        eyebrow: 'Calculator',
        h1: '4% rule income by portfolio size',
        lede: `Type a portfolio. The form multiplies it by 3%, 3.5%, 4%, 4.5%, and 5%, then divides the annual income by 12. 125,000 times 0.04 is ${dollars(oddAnnual)} a year. 4,500,000 times 0.04 is ${dollars(fatAnnual)} a year. Nothing on this page is sent to a server.`,
        primary,
        links: [
            { href: primary, label: 'Test $1 million at 4%' },
            { href: '/guides/four-percent-rule', label: 'Read the 4% rule guide' },
            { href: '/4-percent-rule/1-million', label: 'Income on $1 million', ghost: true }
        ],
        hint: 'The $1 million button opens a 40-year withdrawal of $40,000, 60% stocks, 0% tax, Social Security off. The form below only multiplies.',
        related: ['four-percent-rule', 'safe-withdrawal-rate', 'chubby-fire-calculator', 'fat-fire-calculator'],
        faqs: [
            { q: 'Does this calculator run on a server?', a: 'No. The form multiplies in your browser. It does not call an API, and it does not run the 1975–2024 historical test. The portfolio pages link a prefilled FIREcalc withdrawal for that balance.' },
            { q: 'What is 125,000 times 0.04?', a: `125,000 times 0.04 is ${dollars(oddAnnual)} a year. Divided by 12, that is ${formatMonthly(monthlyCents(oddAnnual))} a month. There is no separate page for a $125,000 portfolio. Type it in the form.` },
            { q: 'What is 4,500,000 times 0.04?', a: `4,500,000 times 0.04 is ${dollars(fatAnnual)} a year, ${formatMonthly(monthlyCents(fatAnnual))} a month. That balance has its own page, and it is the fat FIRE example of $180,000 from $4.5 million.` },
            { q: 'Is the multiplication the historical 4% test?', a: 'No. William Bengen’s 1994 paper and the Trinity study measured an inflation-adjusted withdrawal over historical cohorts of roughly 30 years. Multiplying a balance by 0.04 names the first-year income. It does not say how often a portfolio survived.' }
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
            <h2>Round portfolios at 4%</h2>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Portfolio</th><th>4% annual income</th><th>4% monthly income</th></tr></thead><tbody>${sizeRows}</tbody></table></div>
            <p>Each link has the same balance at 3%, 3.5%, 4.5%, and 5%, a note on sequence risk and a 15% simple tax, and years to save that balance at $25,000, $50,000, and $100,000 a year. The savings years use the same engine as the calculator, seed ${ctx.SEED}.</p>
            <p class="callout">A rate times a balance is the first-year withdrawal. It is not a survival count, and it is not advice. Open the 4% rule guide for the historical windows inside 1975–2024.</p>
            <h2>Questions people ask next</h2>`
    };
}

export function buildRulePages(ctx) {
    return RULE_SIZES.map((size, index) => {
        const four = annualIncome(size.portfolio, 40);
        const monthly = formatMonthly(monthlyCents(four));
        const gross = formatMonthly(grossUpCents(four, 15));
        const runs = SAVINGS_AMOUNTS.map((save) => ({ save, result: runSavings(savingsCfg(size.portfolio, save)) }));
        const retire = retirementCfg(size.portfolio, four);
        const primary = ctx.link('retirement', null, retire);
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
        return {
            id: 'rule-' + size.slug,
            kind: 'landing',
            path: `/4-percent-rule/${size.slug}`,
            file: `4-percent-rule/${size.slug}.html`,
            source: 'rule-' + size.slug,
            parent: { href: '/4-percent-rule', name: '4% rule income' },
            targetQuery: `4% rule on ${size.label}`,
            title: `4% rule on ${size.label}: how much income? — FIREcalc`,
            description: `4% rule on ${size.label}: ${dollars(four)} a year, ${monthly} a month. Also 3%, 3.5%, 4.5%, and 5%, plus years to save this portfolio at $25,000, $50,000, and $100,000 a year.`,
            crumb: size.label,
            eyebrow: '4% rule',
            h1: `4% rule on ${size.label}: how much income?`,
            lede: `Four percent of ${size.label} is ${dollars(four)} a year, ${monthly} a month. The table also shows 3%, 3.5%, 4.5%, and 5%. The withdrawal button opens this portfolio in FIREcalc. Tax is 0% on that link, so the draw equals the 4% income.`,
            primary,
            links: [
                { href: primary, label: `Open ${size.label} at 4%` },
                { href: saveLink, label: `Years saving ${ctx.money(middle.save)}` },
                { href: '/4-percent-rule', label: 'Try another portfolio', ghost: true }
            ],
            hint: 'The withdrawal link is age 50, 60% stocks, a 40-year horizon, 0% tax, Social Security off. The savings link starts at age 35 from $0.',
            related: ['4-percent-rule-income', 'four-percent-rule', 'safe-withdrawal-rate', 'fire-number-calculator'],
            faqs: [
                { q: `What is 4% of ${size.label}?`, a: `4% of ${size.label} is ${dollars(four)} a year. ${monthlySentence(four)} The other rows are the same balance times 3%, 3.5%, 4.5%, and 5%, rounded to the nearest dollar.` },
                { q: 'Does the monthly column round?', a: monthlySentence(four) + ' A month that divides evenly is shown in whole dollars. Any other month is shown to the cent.' },
                { q: 'What does a 15% tax do to the 4% income?', a: `The engine’s simple tax divides spending by 1 minus the tax rate and does not round before subtracting the withdrawal. ${dollars(four)} divided by 0.85 is ${gross}. The button leaves the tax rate at 0%, so the portfolio withdraws ${dollars(four)}, not ${gross}.` },
                { q: 'How long do the savings examples take?', a: runs.map(({ save, result }) => savingsSentence(ctx, size.portfolio, save, result)).join(' ') + ' Those paths are shuffled 1975–2024 returns, not a promise, and not a historical cohort.' }
            ],
            body: `
            ${facts([['Portfolio', ctx.money(size.portfolio)], ['4% income', dollars(four)], ['4% monthly', monthly], ['15% gross-up', gross], ['Horizon on the button', '40 years'], ['Tax on the button', '0%']])}
            <p>${sizeNote(size.slug, four)}</p>
            <h2>Income at five rates</h2>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Withdrawal rate</th><th>Annual income</th><th>Monthly income</th></tr></thead><tbody>${incomeRows(size.portfolio)}</tbody></table></div>
            <p>Annual income is ${size.label} times the rate, rounded to the nearest dollar. Monthly income is that annual amount divided by 12, rounded to the nearest cent. ${monthlySentence(four)} A 4% withdrawal is 25 times spending the other way around: ${dollars(four)} divided by 0.04 is ${ctx.money(size.portfolio)}.</p>
            <h2>Sequence risk and tax</h2>
            <p>A down year sells shares to pay the withdrawal, and those shares are not there if markets recover. The first-year 4% sale on this portfolio is ${dollars(four)}. The percentage is the same 4% a $1 million portfolio uses for $40,000. The dollar amount is not. This page does not print a survival count, because at 0% tax the percentage test does not change when the portfolio and the withdrawal scale together. The <a href="/guides/safe-withdrawal-rate">safe withdrawal rate guide</a> compares rates on one $1 million portfolio. The <a href="/guides/sequence-of-returns">sequence of returns guide</a> shows why the start year moves the ending balance.</p>
            <p>The income in the table is before tax. Simple mode in the calculator grosses spending up by dividing by 1 minus the rate you type. At 15%, ${dollars(four)} divided by 0.85 is ${gross}, and the engine uses that unrounded quotient. State tax, the account type, and a bracket schedule are not in that division. The <a href="/blog/is-the-4-percent-rule-safe-for-early-retirees">4% rule post</a> is why a roughly 30-year study does not settle a retirement that lasts longer. The <a href="/guides/four-percent-rule">4% rule guide</a> is the historical-window test inside 1975–2024.</p>
            <h2>Years to reach ${size.label}</h2>
            <p>Each savings path starts at age 35 with $0. Income is the annual savings, expenses are $0, stocks are 70%, and the real raise is 0%, so the contribution stays constant in today’s dollars. The goal is ${ctx.money(size.portfolio)} of purchasing power. Returns are the 1975–2024 stock and Treasury series, shuffled, seed ${ctx.SEED}, 1,000 paths. The contributions-only column ignores those returns. It is the portfolio divided by the annual savings.</p>
            <div class="guide-table-scroll"><table class="year-table"><thead><tr><th>Annual savings</th><th>Contributions only</th><th>Median shuffled path</th></tr></thead><tbody>${yearRows}</tbody></table></div>
            ${runs.map(({ save, result }) => `<p>${savingsSentence(ctx, size.portfolio, save, result)}</p>`).join('')}
            <p>Neighboring balances: ${neighbors}. Every round portfolio on this site: ${other}. The <a href="/4-percent-rule">4% rule income calculator</a> multiplies a balance that is not in this list.</p>
            <p class="callout">Open the button, then replace the withdrawal if you will actually spend a different amount. A 4% draw that also pays tax is no longer 4%. This is a sketch, not advice.</p>
            <h2>Questions people ask next</h2>`
        };
    });
}
