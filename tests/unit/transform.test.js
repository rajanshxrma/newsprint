import { describe, it, expect } from 'vitest';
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
} from '../../scripts/lib/transform.mjs';

// Small synthetic fixture standing in for raw ArcGIS feature attributes, so
// these tests don't depend on the live endpoint or the large data pull.
const raw = [
	{
		OBJECTID: 1,
		OccurredFromDate: Date.UTC(2021, 5, 1),
		Day_of_the_week: 'Tuesday',
		Part: 'Part I',
		Crime_Against: 'Property',
		NIBRS_Offense: 'Theft From Motor Vehicle',
		Zone: 'Zone 1',
		NhoodName: 'Downtown',
		NPU: 'M',
		event_watch: 'Day Watch',
		Latitude: 33.75,
		Longitude: -84.39,
		FireArmInvolved: 'no'
	},
	{
		OBJECTID: 2,
		OccurredFromDate: Date.UTC(2025, 2, 15),
		Day_of_the_week: 'Saturday',
		Part: 'Part II',
		Crime_Against: 'Society',
		NIBRS_Offense: 'All Other Offenses',
		Zone: 'Zone 3',
		NhoodName: 'Midtown',
		NPU: 'E',
		event_watch: 'Evening Watch',
		Latitude: 33.78,
		Longitude: -84.38,
		FireArmInvolved: 'no'
	},
	{
		OBJECTID: 3,
		OccurredFromDate: Date.UTC(2025, 2, 20),
		Day_of_the_week: 'Thursday',
		Part: 'Part II',
		Crime_Against: 'Society',
		NIBRS_Offense: 'All Other Offenses',
		Zone: 'Zone 3',
		NhoodName: 'Midtown',
		NPU: 'E',
		event_watch: 'Morning Watch',
		Latitude: 33.78,
		Longitude: -84.38,
		FireArmInvolved: 'no'
	},
	{
		// Missing category and neighborhood, as real rows sometimes are.
		OBJECTID: 4,
		OccurredFromDate: Date.UTC(2025, 2, 22),
		Day_of_the_week: 'Saturday',
		Part: null,
		Crime_Against: null,
		NIBRS_Offense: null,
		Zone: null,
		NhoodName: null,
		NPU: null,
		event_watch: 'Evening Watch',
		Latitude: null,
		Longitude: null,
		FireArmInvolved: null
	},
	{
		// A corrupt future-dated row like the ones seen in the real feed.
		OBJECTID: 5,
		OccurredFromDate: Date.UTC(2124, 0, 1),
		Day_of_the_week: 'Monday',
		Part: 'Part I',
		Crime_Against: 'Property',
		NIBRS_Offense: 'Larceny',
		Zone: 'Zone 2',
		NhoodName: 'Buckhead',
		NPU: 'B',
		event_watch: 'Day Watch',
		Latitude: 33.84,
		Longitude: -84.38,
		FireArmInvolved: 'no'
	}
];

const normalized = raw.map(normalizeRow);

describe('normalizeRow', () => {
	it('parses a valid epoch-ms date into a real Date', () => {
		expect(normalized[0].occurredAt).toBeInstanceOf(Date);
		expect(normalized[0].occurredAt.getUTCFullYear()).toBe(2021);
	});

	it('falls back nulls to Unspecified rather than throwing', () => {
		expect(normalized[3].crimeAgainst).toBe('Unspecified');
		expect(normalized[3].offense).toBe('Unspecified');
		expect(normalized[3].neighborhood).toBeNull();
	});
});

describe('auditDataQuality', () => {
	const q = auditDataQuality(normalized);

	it('counts total rows', () => {
		expect(q.totalRows).toBe(5);
	});

	it('flags the future-dated row', () => {
		expect(q.futureDated).toBe(1);
	});

	it('flags rows missing a category', () => {
		expect(q.missingCategory).toBe(1);
	});

	it('flags rows missing a neighborhood', () => {
		expect(q.missingNeighborhood).toBe(1);
	});
});

describe('usableRows', () => {
	it('excludes the future-dated row but keeps the rest', () => {
		const usable = usableRows(normalized);
		expect(usable.map((r) => r.id)).toEqual([1, 2, 3, 4]);
	});
});

describe('yearlyByCategory', () => {
	const usable = usableRows(normalized);
	const yearly = yearlyByCategory(usable);

	it('groups by year and sorts ascending', () => {
		expect(yearly.map((y) => y.year)).toEqual([2021, 2025]);
	});

	it('sums category counts to the yearly total', () => {
		const y2025 = yearly.find((y) => y.year === 2025);
		const catSum = Object.values(y2025.categories).reduce((a, b) => a + b, 0);
		expect(catSum).toBe(y2025.total);
		expect(y2025.total).toBe(3);
	});

	it('labels missing categories as Unspecified rather than dropping them', () => {
		const y2025 = yearly.find((y) => y.year === 2025);
		expect(y2025.categories.Unspecified).toBe(1);
		expect(y2025.categories.Society).toBe(2);
	});
});

describe('monthlySeries', () => {
	const usable = usableRows(normalized);

	it('buckets by year-month', () => {
		const series = monthlySeries(usable);
		expect(series).toEqual(
			expect.arrayContaining([
				{ yearMonth: '2021-06', count: 1 },
				{ yearMonth: '2025-03', count: 3 }
			])
		);
	});

	it('filters by a single NIBRS offense', () => {
		const series = monthlySeries(usable, { offense: 'All Other Offenses' });
		expect(series).toEqual([{ yearMonth: '2025-03', count: 2 }]);
	});

	it('filters by Crime_Against category', () => {
		const series = monthlySeries(usable, { crimeAgainst: 'Property' });
		expect(series).toEqual([{ yearMonth: '2021-06', count: 1 }]);
	});
});

describe('offenseBreakdown', () => {
	it('counts offenses within a category and year range, sorted descending', () => {
		const usable = usableRows(normalized);
		const breakdown = offenseBreakdown(usable, {
			crimeAgainst: 'Society',
			yearStart: 2025,
			yearEnd: 2025
		});
		expect(breakdown).toEqual([{ offense: 'All Other Offenses', count: 2 }]);
	});
});

describe('neighborhoodSummary', () => {
	it('counts by neighborhood for a given year, dropping rows with no neighborhood', () => {
		const usable = usableRows(normalized);
		const summary = neighborhoodSummary(usable, { year: 2025 });
		expect(summary).toEqual([{ neighborhood: 'Midtown', count: 2 }]);
	});
});

describe('watchBreakdown', () => {
	it('counts by police watch including an Unspecified bucket', () => {
		const usable = usableRows(normalized);
		const breakdown = watchBreakdown(usable);
		const asMap = Object.fromEntries(breakdown.map((b) => [b.watch, b.count]));
		expect(asMap['Day Watch']).toBe(1);
		expect(asMap['Evening Watch']).toBe(2);
		expect(asMap['Morning Watch']).toBe(1);
	});
});

describe('annualize', () => {
	it('scales a partial-year count up to a full-year estimate', () => {
		// 90 days into a 365-day year, 900 incidents so far -> ~3650/yr
		const asOf = new Date(Date.UTC(2025, 2, 31)); // day 90 of 2025 (UTC)
		const result = annualize(900, 2025, asOf);
		expect(result).toBeGreaterThan(3500);
		expect(result).toBeLessThan(3800);
	});

	it('returns the count unchanged when the year is already complete', () => {
		const asOf = new Date(Date.UTC(2026, 0, 1));
		expect(annualize(1000, 2025, asOf)).toBe(1000);
	});
});
