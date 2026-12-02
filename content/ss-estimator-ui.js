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
