// Pure transform functions: raw APD crime rows -> the aggregated shapes the
// scrollytelling visualization consumes. No I/O in this file so it's cheap
// to unit test in isolation.

/** The dataset's reporting/pull cutoff used to decide what counts as "this
 * year so far" for annualized-rate math. Matches the day data/raw was pulled. */
export const PULL_DATE = new Date('2026-09-03T00:00:00Z');

const MS_PER_DAY = 86400000;

/**
 * Normalizes one raw ArcGIS feature attributes object into a flat record
 * with a real Date and defensive fallbacks for nulls.
 * @param {Record<string, any>} raw
 */
export function normalizeRow(raw) {
	const occurred =
		typeof raw.OccurredFromDate === 'number' ? new Date(raw.OccurredFromDate) : null;
	return {
		id: raw.OBJECTID,
		incidentNumber: raw.IncidentNumber ?? null,
		occurredAt: occurred,
		dayOfWeek: raw.Day_of_the_week ?? null,
		part: raw.Part ?? null,
		crimeAgainst: raw.Crime_Against ?? 'Unspecified',
		offense: raw.NIBRS_Offense ?? 'Unspecified',
		zone: raw.Zone ?? null,
		neighborhood: raw.NhoodName ?? null,
		npu: raw.NPU ?? null,
		watch: raw.event_watch ?? null,
		lat: typeof raw.Latitude === 'number' ? raw.Latitude : null,
		lon: typeof raw.Longitude === 'number' ? raw.Longitude : null,
		firearm: raw.FireArmInvolved ?? null
	};
}

/**
 * Data-quality pass: flags rows a reporter would want to know were excluded
 * or are suspect, rather than silently dropping them.
 * @param {ReturnType<typeof normalizeRow>[]} rows
 */
export function auditDataQuality(rows) {
	const now = PULL_DATE;
	const missingDate = rows.filter((r) => !r.occurredAt).length;
	const futureDated = rows.filter((r) => r.occurredAt && r.occurredAt > now).length;
	const beforeRecordsBegan = rows.filter(
		(r) => r.occurredAt && r.occurredAt < new Date('2021-01-01T00:00:00Z')
	).length;
	const missingCategory = rows.filter((r) => r.crimeAgainst === 'Unspecified').length;
	const missingNeighborhood = rows.filter((r) => !r.neighborhood).length;
	return {
		totalRows: rows.length,
		missingDate,
		futureDated,
		beforeRecordsBegan,
		missingCategory,
		missingNeighborhood
	};
}

/**
 * Keeps only rows usable for the time-series analysis: a real occurredAt
 * date within the plausible reporting window (2021-01-01 through the pull
 * date). Excludes the handful of corrupt/placeholder dates (e.g. a record
 * timestamped in the year 2124) called out in auditDataQuality.
 * @param {ReturnType<typeof normalizeRow>[]} rows
 */
export function usableRows(rows) {
	const start = new Date('2021-01-01T00:00:00Z');
	return rows.filter((r) => r.occurredAt && r.occurredAt >= start && r.occurredAt <= PULL_DATE);
}

/** @param {Date} d */
function yearOf(d) {
	return d.getUTCFullYear();
}

/** @param {Date} d */
function yearMonthOf(d) {
	return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Incident counts per calendar year, broken out by Crime_Against category.
 * @param {ReturnType<typeof normalizeRow>[]} rows
 */
export function yearlyByCategory(rows) {
	/** @type {Map<string, Map<string, number>>} */
	const byYear = new Map();
	for (const r of rows) {
		const y = String(yearOf(r.occurredAt));
		if (!byYear.has(y)) byYear.set(y, new Map());
		const cats = byYear.get(y);
		cats.set(r.crimeAgainst, (cats.get(r.crimeAgainst) ?? 0) + 1);
	}
	return [...byYear.entries()]
		.sort(([a], [b]) => Number(a) - Number(b))
		.map(([year, cats]) => ({
			year: Number(year),
			total: [...cats.values()].reduce((a, b) => a + b, 0),
			categories: Object.fromEntries([...cats.entries()].sort())
		}));
}

/**
 * Monthly incident counts, optionally filtered to a single NIBRS offense
 * label. Used both for the overall monthly trend and to show a single
 * offense code's month-by-month history (the "step change" evidence).
 * @param {ReturnType<typeof normalizeRow>[]} rows
 * @param {{ offense?: string, crimeAgainst?: string }} [filter]
 */
export function monthlySeries(rows, filter = {}) {
	/** @type {Map<string, number>} */
	const counts = new Map();
	for (const r of rows) {
		if (filter.offense && r.offense !== filter.offense) continue;
		if (filter.crimeAgainst && r.crimeAgainst !== filter.crimeAgainst) continue;
		const key = yearMonthOf(r.occurredAt);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return [...counts.entries()]
		.sort(([a], [b]) => (a < b ? -1 : 1))
		.map(([yearMonth, count]) => ({ yearMonth, count }));
}

/**
 * Offense-level breakdown within a Crime_Against category for a given year
 * range (inclusive), sorted descending by count.
 * @param {ReturnType<typeof normalizeRow>[]} rows
 * @param {{ crimeAgainst: string, yearStart: number, yearEnd: number }} opts
 */
export function offenseBreakdown(rows, { crimeAgainst, yearStart, yearEnd }) {
	/** @type {Map<string, number>} */
	const counts = new Map();
	for (const r of rows) {
		if (r.crimeAgainst !== crimeAgainst) continue;
		const y = yearOf(r.occurredAt);
		if (y < yearStart || y > yearEnd) continue;
		counts.set(r.offense, (counts.get(r.offense) ?? 0) + 1);
	}
	return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([offense, count]) => ({ offense, count }));
}

/**
 * Incident counts per neighborhood for a given year, sorted descending.
 * @param {ReturnType<typeof normalizeRow>[]} rows
 * @param {{ year?: number, crimeAgainst?: string }} [opts]
 */
export function neighborhoodSummary(rows, { year, crimeAgainst } = {}) {
	/** @type {Map<string, number>} */
	const counts = new Map();
	for (const r of rows) {
		if (!r.neighborhood) continue;
		if (year && yearOf(r.occurredAt) !== year) continue;
		if (crimeAgainst && r.crimeAgainst !== crimeAgainst) continue;
		counts.set(r.neighborhood, (counts.get(r.neighborhood) ?? 0) + 1);
	}
	return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([neighborhood, count]) => ({ neighborhood, count }));
}

/**
 * Incident counts by police watch (shift), a rough time-of-day breakdown
 * that avoids parsing raw timestamps across an unclear timezone.
 * @param {ReturnType<typeof normalizeRow>[]} rows
 */
export function watchBreakdown(rows) {
	/** @type {Map<string, number>} */
	const counts = new Map();
	for (const r of rows) {
		const w = r.watch ?? 'Unspecified';
		counts.set(w, (counts.get(w) ?? 0) + 1);
	}
	return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([watch, count]) => ({ watch, count }));
}

/**
 * Annualizes a partial year's count using days elapsed vs. days in year,
 * for fair comparison against complete prior years.
 * @param {number} count
 * @param {number} year
 * @param {Date} asOf
 */
export function annualize(count, year, asOf = PULL_DATE) {
	const yearStart = new Date(Date.UTC(year, 0, 1));
	const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
	const daysInYear = Math.round((yearEnd.getTime() - yearStart.getTime()) / MS_PER_DAY);
	const daysElapsed = Math.min(
		daysInYear,
		Math.max(1, Math.round((asOf.getTime() - yearStart.getTime()) / MS_PER_DAY))
	);
	return Math.round((count / daysElapsed) * daysInYear);
}
