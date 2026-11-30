// Social Security retired-worker factors for a full retirement age of 67.
// Early claim: 5/9 of 1% per month for the first 36 months, then 5/12 of 1%
// per month. Delayed credits: 8% per year from 67 through 70.
// Whole-year percentages match SSA's published chart (86.7% at 65, 93.3% at 66).
// https://www.ssa.gov/benefits/retirement/planner/1960.html
// https://www.ssa.gov/benefits/retirement/planner/1960-delay.html

export const CLAIM_AGES = [62, 63, 64, 65, 66, 67, 68, 69, 70];

export function claimFactor(age) {
    const whole = Number(age);
    if (!Number.isInteger(whole) || whole < 62 || whole > 70) return null;
    if (whole >= 67) return 1 + (whole - 67) * 0.08;
    const months = (67 - whole) * 12;
    const first = Math.min(months, 36);
    const extra = months - first;
    const reductionPct = first * (5 / 9) + extra * (5 / 12);
    return 1 - reductionPct / 100;
}

export function oneDecimal(value) {
    return (Math.round(value * 10) / 10).toFixed(1);
}

export function percentOfPia(age) {
    return oneDecimal(claimFactor(age) * 100);
}

export function changeLabel(age) {
    const factor = claimFactor(age);
    if (age < 67) return `${oneDecimal((1 - factor) * 100)}% reduction`;
    if (age > 67) return `${oneDecimal((factor - 1) * 100)}% delayed credit`;
    return 'No change';
}

// Equal indexed earnings in every working year. Missing years of the 35 are zeros.
// AIME = sum of the 35 years / 420. This does not wage-index and does not apply bend points.
export function careerAverage(yearsWorked, annualEarnings) {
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
