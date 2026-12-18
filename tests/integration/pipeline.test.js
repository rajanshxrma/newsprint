import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProcessedData, parseNdjson } from '../../scripts/lib/pipeline.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = join(__dirname, '../../data/fixtures/crime_sample.ndjson');

// Runs the exact same pipeline the build uses (scripts/process-data.mjs),
// end to end, against the committed real-data fixture (2000 actual APD
// incident rows) so this is reproducible without the live endpoint or the
// full ~300k-row pull.
describe('full pipeline on the real fixture', () => {
	const text = readFileSync(FIXTURE_PATH, 'utf8');
	const raw = parseNdjson(text);
	const result = buildProcessedData(raw, { sourceRowCount: raw.length });

	it('reads a non-trivial number of real fixture rows', () => {
		expect(raw.length).toBeGreaterThan(1000);
	});

	it('produces a data quality audit that accounts for every row', () => {
		expect(result.report.dataQuality.totalRows).toBe(raw.length);
		expect(result.report.usableRowCount).toBeLessThanOrEqual(raw.length);
		expect(result.report.usableRowCount).toBeGreaterThan(0);
	});

	it('produces at least one year bucket with a total matching its category sum', () => {
		expect(result.yearly.length).toBeGreaterThan(0);
		for (const y of result.yearly) {
			const catSum = Object.values(y.categories).reduce((a, b) => a + b, 0);
			expect(catSum).toBe(y.total);
		}
	});

	it('produces a monthly total series with no negative or NaN counts', () => {
		expect(result.monthlyTotal.length).toBeGreaterThan(0);
		for (const m of result.monthlyTotal) {
			expect(Number.isInteger(m.count)).toBe(true);
			expect(m.count).toBeGreaterThan(0);
			expect(m.yearMonth).toMatch(/^\d{4}-\d{2}$/);
		}
	});

	it('sums monthly totals to the same count as the yearly totals', () => {
		const monthlySum = result.monthlyTotal.reduce((a, m) => a + m.count, 0);
		const yearlySum = result.yearly.reduce((a, y) => a + y.total, 0);
		expect(monthlySum).toBe(yearlySum);
		expect(monthlySum).toBe(result.report.usableRowCount);
	});

	it('produces a report.json with the headline fields the narrative cites', () => {
		const h = result.report.headline;
		expect(typeof h.societyBaselineAvg2021_2024).toBe('number');
		expect(typeof h.society2025).toBe('number');
		expect(typeof h.societyPctChangeVsBaseline).toBe('number');
		expect(Number.isFinite(h.societyPctChangeVsBaseline)).toBe(true);
	});

	it('excludes corrupt future-dated rows from usable rows while still counting them in the audit', () => {
		expect(result.report.dataQuality.futureDated).toBeGreaterThanOrEqual(0);
		if (result.report.dataQuality.futureDated > 0) {
			const maxYear = Math.max(...result.yearly.map((y) => y.year));
			expect(maxYear).toBeLessThan(2100);
		}
	});
});

describe('share of the increase attributed to All Other Offenses', () => {
	function rows(year, other, society, property) {
		const records = (n, category, offense) =>
			Array.from({ length: n }, () => ({
				OccurredFromDate: Date.UTC(year, 0, 1),
				Crime_Against: category,
				NIBRS_Offense: offense
			}));
		return [
			...records(other, 'Society', 'All Other Offenses'),
			...records(society, 'Society', 'Other category'),
			...records(property, 'Property', 'Theft')
		];
	}

	const baseline = [2021, 2022, 2023, 2024].flatMap((year) => rows(year, 1, 1, 3));

	it('uses separate denominators for Society and all records', () => {
		const { headline } = buildProcessedData([...baseline, ...rows(2025, 3, 3, 7)]).report;
		expect(headline.allOtherOffensesShareOfSocietyIncrease).toBe(50);
		expect(headline.allOtherOffensesShareOfTotalIncrease).toBe(25);
	});

	it('leaves the overall share undefined when the total is unchanged', () => {
		const { headline } = buildProcessedData([...baseline, ...rows(2025, 2, 1, 2)]).report;
		expect(headline.allOtherOffensesShareOfSocietyIncrease).toBe(100);
		expect(headline.allOtherOffensesShareOfTotalIncrease).toBeNull();
	});
});
