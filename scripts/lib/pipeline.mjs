// Orchestrates the transform functions into the full set of aggregates the
// site consumes. Pulled out of process-data.mjs (the CLI script) so the
// integration test can run the exact same code path against the committed
// fixture without spawning a subprocess or touching the filesystem.

import {
	normalizeRow,
	auditDataQuality,
	usableRows,
	yearlyByCategory,
	monthlySeries,
	offenseBreakdown,
	neighborhoodSummary,
	watchBreakdown,
	annualize
} from './transform.mjs';

function round1(n) {
	return Math.round(n * 10) / 10;
}

/**
 * @param {Record<string, any>[]} rawFeatures raw ArcGIS attribute objects
 * @param {{ pulledAt?: string, sourceRowCount?: number }} [meta]
 */
export function buildProcessedData(rawFeatures, meta = {}) {
	const normalized = rawFeatures.map(normalizeRow);
	const quality = auditDataQuality(normalized);
	const rows = usableRows(normalized);

	const yearly = yearlyByCategory(rows);
	const monthlyTotal = monthlySeries(rows);
	const monthlyByCategory = {
		Person: monthlySeries(rows, { crimeAgainst: 'Person' }),
		Property: monthlySeries(rows, { crimeAgainst: 'Property' }),
		Society: monthlySeries(rows, { crimeAgainst: 'Society' })
	};
	const monthlyAllOtherOffenses = monthlySeries(rows, { offense: 'All Other Offenses' });
	const societyOffenses2021_2024 = offenseBreakdown(rows, {
		crimeAgainst: 'Society',
		yearStart: 2021,
		yearEnd: 2024
	});
	const societyOffenses2025 = offenseBreakdown(rows, {
		crimeAgainst: 'Society',
		yearStart: 2025,
		yearEnd: 2025
	});
	const neighborhoodBuckets = rows
		.filter((r) => r.offense === 'All Other Offenses' && r.occurredAt.getUTCFullYear() === 2025)
		.reduce((map, r) => {
			const key = r.neighborhood ?? 'Unspecified';
			map.set(key, (map.get(key) ?? 0) + 1);
			return map;
		}, new Map());
	const neighborhoodAllOtherTop = [...neighborhoodBuckets.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 12)
		.map(([neighborhood, count]) => ({ neighborhood, count }));

	const watch = watchBreakdown(rows);
	const neighborhood2025 = neighborhoodSummary(rows, { year: 2025 }).slice(0, 15);

	// A light real-coordinate sample for the point map: every "All Other
	// Offenses" incident in 2025 with usable lat/lon, plus a background
	// sample of all other 2025 incidents for geographic context. Capped so
	// the committed JSON stays small; sampling is deterministic (every Nth
	// row) rather than random, so re-running produces the same file.
	const allOther2025Points = rows.filter(
		(r) =>
			r.offense === 'All Other Offenses' &&
			r.occurredAt.getUTCFullYear() === 2025 &&
			r.lat &&
			r.lon
	);
	const context2025Points = rows.filter(
		(r) =>
			r.offense !== 'All Other Offenses' &&
			r.occurredAt.getUTCFullYear() === 2025 &&
			r.lat &&
			r.lon
	);
	const map = {
		allOtherOffenses: sampleEvery(allOther2025Points, 2000).map((r) => [
			round4(r.lat),
			round4(r.lon)
		]),
		context: sampleEvery(context2025Points, 3000).map((r) => [round4(r.lat), round4(r.lon)]),
		allOtherOffensesTotal: allOther2025Points.length,
		contextTotal: context2025Points.length
	};

	const yearMap = Object.fromEntries(yearly.map((y) => [y.year, y]));
	const baselineYears = [2021, 2022, 2023, 2024];
	const societyBaselineAvg =
		baselineYears.reduce((sum, y) => sum + (yearMap[y]?.categories.Society ?? 0), 0) /
		baselineYears.length;
	const society2025 = yearMap[2025]?.categories.Society ?? 0;
	const society2026Raw = yearMap[2026]?.categories.Society ?? 0;
	const society2026Annualized = annualize(society2026Raw, 2026);

	const allOtherBaselineTotal2021_2024 =
		societyOffenses2021_2024.find((o) => o.offense === 'All Other Offenses')?.count ?? 0;
	const allOtherBaselineAvgPerYear = allOtherBaselineTotal2021_2024 / 4;
	const allOther2025 =
		societyOffenses2025.find((o) => o.offense === 'All Other Offenses')?.count ?? 0;

	const totalBaselineAvg =
		baselineYears.reduce((sum, y) => sum + (yearMap[y]?.total ?? 0), 0) / baselineYears.length;
	const total2025 = yearMap[2025]?.total ?? 0;

	const propertyBaselineAvg =
		baselineYears.reduce((sum, y) => sum + (yearMap[y]?.categories.Property ?? 0), 0) /
		baselineYears.length;
	const property2025 = yearMap[2025]?.categories.Property ?? 0;

	const totalIncrease = total2025 - totalBaselineAvg;
	const societyIncrease = society2025 - societyBaselineAvg;
	const allOtherIncrease = allOther2025 - allOtherBaselineAvgPerYear;

	const report = {
		generatedAt: new Date().toISOString(),
		source: {
			name: 'Atlanta Police Department crime incident data',
			portal: 'https://opendata.atlantapd.org',
			endpoint:
				'https://services3.arcgis.com/Et5Qfajgiyosiw4d/ArcGIS/rest/services/OpenDataWebsite_Crime_view/FeatureServer/0',
			pulledAt: meta.pulledAt ?? null,
			rowsFetched: meta.sourceRowCount ?? rawFeatures.length
		},
		dataQuality: quality,
		usableRowCount: rows.length,
		headline: {
			societyBaselineAvg2021_2024: Math.round(societyBaselineAvg),
			society2025,
			societyPctChangeVsBaseline: round1((society2025 / societyBaselineAvg - 1) * 100),
			society2026RowsSoFar: society2026Raw,
			society2026Annualized,
			allOtherOffensesBaselineAvgPerYear2021_2024: Math.round(allOtherBaselineAvgPerYear),
			allOtherOffenses2025: allOther2025,
			allOtherOffensesPctChangeVsBaseline: round1(
				(allOther2025 / allOtherBaselineAvgPerYear - 1) * 100
			),
			allOtherOffensesShareOfTotalIncrease:
				totalIncrease !== 0 ? round1((allOtherIncrease / totalIncrease) * 100) : null,
			allOtherOffensesShareOfSocietyIncrease:
				societyIncrease !== 0 ? round1((allOtherIncrease / societyIncrease) * 100) : null,
			totalBaselineAvg2021_2024: Math.round(totalBaselineAvg),
			total2025,
			totalPctChangeVsBaseline: round1((total2025 / totalBaselineAvg - 1) * 100),
			propertyBaselineAvg2021_2024: Math.round(propertyBaselineAvg),
			property2025,
			propertyPctChangeVsBaseline: round1((property2025 / propertyBaselineAvg - 1) * 100)
		}
	};

	return {
		yearly,
		monthlyTotal,
		monthlyByCategory,
		monthlyAllOtherOffenses,
		societyOffenses2021_2024,
		societyOffenses2025,
		neighborhoodAllOtherTop,
		watch,
		neighborhood2025,
		map,
		report
	};
}

function round4(n) {
	return Math.round(n * 10000) / 10000;
}

/** Deterministic every-Nth-row sample, capped at `max` points. */
function sampleEvery(rows, max) {
	if (rows.length <= max) return rows;
	const step = rows.length / max;
	const out = [];
	for (let i = 0; i < max; i++) {
		out.push(rows[Math.floor(i * step)]);
	}
	return out;
}

/**
 * @param {string} text
 * @param {{ onProgress?: (n: number) => void }} [opts]
 */
export function parseNdjson(text, { onProgress } = {}) {
	const rows = [];
	const lines = text.split('\n');
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i].trim();
		if (!line) continue;
		rows.push(JSON.parse(line));
		if (onProgress && (i + 1) % 50000 === 0) onProgress(i + 1);
	}
	return rows;
}
