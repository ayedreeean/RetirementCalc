// Social Security retired-worker factors for a full retirement age of 67.
// Early claim: 5/9 of 1% per month for the first 36 months, then 5/12 of 1%
// per month. Delayed credits: 8% per year from 67 through 70.
// Whole-year percentages match SSA's published chart (86.7% at 65, 93.3% at 66).
// https://www.ssa.gov/benefits/retirement/planner/1960.html
// https://www.ssa.gov/benefits/retirement/planner/1960-delay.html

const CLAIM_AGES = [62, 63, 64, 65, 66, 67, 68, 69, 70];

function claimFactor(age) {
    const whole = Number(age);
    if (!Number.isInteger(whole) || whole < 62 || whole > 70) return null;
    if (whole >= 67) return 1 + (whole - 67) * 0.08;
    const months = (67 - whole) * 12;
    const first = Math.min(months, 36);
    const extra = months - first;
    const reductionPct = first * (5 / 9) + extra * (5 / 12);
    return 1 - reductionPct / 100;
}

function oneDecimal(value) {
    return (Math.round(value * 10) / 10).toFixed(1);
}

function percentOfPia(age) {
    return oneDecimal(claimFactor(age) * 100);
}

function changeLabel(age) {
    const factor = claimFactor(age);
    if (age < 67) return `${oneDecimal((1 - factor) * 100)}% reduction`;
    if (age > 67) return `${oneDecimal((factor - 1) * 100)}% delayed credit`;
    return 'No change';
}

// Equal indexed earnings in every working year. Missing years of the 35 are zeros.
// AIME = sum of the 35 years / 420. This does not wage-index and does not apply bend points.
function careerAverage(yearsWorked, annualEarnings) {
    const yearsRaw = Number(yearsWorked);
    const years = Number.isFinite(yearsRaw) ? Math.max(0, Math.min(50, Math.round(yearsRaw))) : 0;
    const annualRaw = Number(annualEarnings);
    const annual = Number.isFinite(annualRaw) && annualRaw > 0 ? annualRaw : 0;
    const counted = Math.min(years, 35);
    const zeros = 35 - counted;
    const sum = counted * annual;
    return {
        years,
        counted,
        zeros,
        sum,
        aime: sum / 420,
        fullAime: annual / 12,
        ratio: counted / 35
    };
}

function money(n) {
    return '$' + Math.round(n).toLocaleString('en-US');
}

function parseMoney(value) {
    const n = Number(String(value).replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(n, 999999999);
}

function drawEstimate() {
    const yearsEl = document.getElementById('ss-years');
    const wageEl = document.getElementById('ss-wage');
    const piaEl = document.getElementById('ss-pia');
    const ageEl = document.getElementById('ss-age');
    const out = document.getElementById('ss-result');
    const link = document.getElementById('ss-open');
    if (!yearsEl || !out || !link) return;

    const age = Number(ageEl.value);
    const factor = claimFactor(age);
    if (factor == null) return;
    const career = careerAverage(yearsEl.value, parseMoney(wageEl.value));
    const pia = parseMoney(piaEl.value);
    const check = Math.round(pia * factor);
    const illustratedFra = Math.round(pia * career.ratio);
    const illustratedCheck = Math.round(pia * career.ratio * factor);
    const pct = oneDecimal(factor * 100);
    const change = age < 67
        ? `a ${oneDecimal((1 - factor) * 100)}% reduction`
        : age > 67
            ? `a ${oneDecimal((factor - 1) * 100)}% delayed credit`
            : 'no reduction and no delayed credit';
    const zeroLine = career.zeros === 0
        ? 'None of the 35 years are zeros. With one wage for every year, years past 35 do not raise this average. SSA still keeps only the 35 highest years, which can differ when wages are not flat.'
        : `${career.zeros} of the 35 years are zeros, so this average is ${career.counted} ÷ 35 of a career at the same wage (${oneDecimal(career.ratio * 100)}%).`;

    out.innerHTML = `
        <dl class="plan-facts">
            <div><dt>Years that count</dt><dd>${career.counted} of 35</dd></div>
            <div><dt>Zero years</dt><dd>${career.zeros}</dd></div>
            <div><dt>Share of a full 35</dt><dd>${oneDecimal(career.ratio * 100)}%</dd></div>
            <div><dt>AIME, this wage</dt><dd>${money(career.aime)}</dd></div>
            <div><dt>Age ${age}</dt><dd>${pct}% of PIA</dd></div>
            <div><dt>From the amount you typed</dt><dd>${money(check)}/mo</dd></div>
        </dl>
        <p>${zeroLine} Average indexed monthly earnings here are the 35-year total divided by 420, then rounded to the nearest dollar. A full 35 years at this wage would be ${money(career.fullAime)} a month. SSA wage-indexes each year and applies the taxable maximum. This estimate does neither.</p>
        <p>Claiming at ${age} is ${pct}% of the primary insurance amount: ${change}. ${money(pia)} a month at full retirement age becomes ${money(check)}. That line uses only the amount you typed. It does not also shrink the amount for zero years. If your Social Security statement already assumes you stop working, do not shrink it again.</p>
        <p class="callout">If the primary insurance amount fell in proportion to the 35-year average, ${money(pia)} would become ${money(illustratedFra)} at full retirement age and ${money(illustratedCheck)} at ${age}. SSA does not do that. The real formula pays 90% of the first slice of average indexed monthly earnings, 32% of the next slice, and 15% above that, so a shorter record usually cuts the benefit by less than it cuts the average. This line illustrates the two effects. It is not an SSA benefit.</p>`;

    const base = link.getAttribute('data-base');
    const q = base.indexOf('?');
    const params = new URLSearchParams(base.slice(q + 1));
    params.set('includeSS', 'true');
    params.set('ssMonthlyBenefit', String(Math.round(pia)));
    params.set('ssClaimingAge', String(age));
    link.setAttribute('href', `${base.slice(0, q)}?${params.toString()}`);
}

function applyQueryPrefill() {
    const params = new URLSearchParams(window.location.search);
    const piaEl = document.getElementById('ss-pia');
    const yearsEl = document.getElementById('ss-years');
    const wageEl = document.getElementById('ss-wage');
    const ageEl = document.getElementById('ss-age');
    const pia = params.get('pia') || params.get('ssMonthlyBenefit');
    const years = params.get('years');
    const wage = params.get('wage');
    const age = params.get('age') || params.get('ssClaimingAge');
    if (pia && piaEl) {
        const n = parseMoney(pia);
        if (n > 0) piaEl.value = Math.round(n).toLocaleString('en-US');
    }
    if (years && yearsEl) {
        const n = Number(years);
        if (Number.isFinite(n)) yearsEl.value = String(Math.max(0, Math.min(50, Math.round(n))));
    }
    if (wage && wageEl) {
        const n = parseMoney(wage);
        if (n > 0) wageEl.value = Math.round(n).toLocaleString('en-US');
    }
    if (age && ageEl && claimFactor(Number(age)) != null) ageEl.value = String(Number(age));
}

function bootSsEstimate() {
    const form = document.getElementById('ss-estimate');
    const link = document.getElementById('ss-open');
    if (!form || !link) return;
    if (!link.getAttribute('data-base')) link.setAttribute('data-base', link.getAttribute('href'));
    applyQueryPrefill();
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        drawEstimate();
    });
    form.addEventListener('input', drawEstimate);
    drawEstimate();
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootSsEstimate);
    else bootSsEstimate();
}
