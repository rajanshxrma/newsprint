// Fetches Atlanta Police Department crime incident data from the department's
// public ArcGIS Hub feature service (opendata.atlantapd.org -> "Crime Data
// Download" experience -> OpenDataWebsite_Crime_view / AxonCrimeData_XYTable
// layer). No API key or account is required; this is a public read-only
// REST endpoint.
//
// Usage: node scripts/fetch-data.mjs
//
// Writes:
//   data/raw/crime_raw.ndjson       - full raw pull (gitignored, ~300k rows)
//   data/fixtures/crime_sample.ndjson - first page (2000 real rows), committed
//                                       so the pipeline is testable/reproducible
//                                       without depending on the live endpoint.

import { writeFile, appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const SERVICE =
	'https://services3.arcgis.com/Et5Qfajgiyosiw4d/ArcGIS/rest/services/OpenDataWebsite_Crime_view/FeatureServer/0/query';

const FIELDS = [
	'OBJECTID',
	'IncidentNumber',
	'OccurredFromDate',
	'ReportDate',
	'Day_of_the_week',
	'Part',
	'Crime_Against',
	'NIBRS_Offense',
	'Zone',
	'NhoodName',
	'NPU',
	'event_watch',
	'Latitude',
	'Longitude',
	'FireArmInvolved'
].join(',');

const PAGE_SIZE = 2000;
const RAW_PATH = join(ROOT, 'data/raw/crime_raw.ndjson');
const FIXTURE_PATH = join(ROOT, 'data/fixtures/crime_sample.ndjson');

async function fetchPage(offset) {
	const url = new URL(SERVICE);
	url.searchParams.set('where', '1=1');
	url.searchParams.set('outFields', FIELDS);
	url.searchParams.set('orderByFields', 'OBJECTID ASC');
	url.searchParams.set('resultOffset', String(offset));
	url.searchParams.set('resultRecordCount', String(PAGE_SIZE));
	url.searchParams.set('f', 'json');

	const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
	if (!res.ok) {
		throw new Error(`HTTP ${res.status} at offset ${offset}`);
	}
	const body = await res.json();
	if (body.error) {
		throw new Error(`ArcGIS error at offset ${offset}: ${JSON.stringify(body.error)}`);
	}
	return body;
}

async function main() {
	await mkdir(dirname(RAW_PATH), { recursive: true });
	await mkdir(dirname(FIXTURE_PATH), { recursive: true });
	await writeFile(RAW_PATH, '');
	await writeFile(FIXTURE_PATH, '');

	let offset = 0;
	let total = 0;
	let page = 0;
	const started = Date.now();

	while (true) {
		const body = await fetchPage(offset);
		const features = body.features ?? [];
		if (features.length === 0) break;

		const lines = features.map((f) => JSON.stringify(f.attributes)).join('\n') + '\n';
		await appendFile(RAW_PATH, lines);
		if (page === 0) {
			await appendFile(FIXTURE_PATH, lines);
		}

		total += features.length;
		page += 1;
		const secs = ((Date.now() - started) / 1000).toFixed(1);
		console.log(`[fetch] page ${page} offset ${offset} rows ${features.length} total ${total} (${secs}s)`);

		if (!body.exceededTransferLimit && features.length < PAGE_SIZE) break;
		offset += PAGE_SIZE;
	}

	console.log(`[fetch] done. ${total} rows written to ${RAW_PATH}`);
	console.log(`[fetch] fixture (${PAGE_SIZE} rows) written to ${FIXTURE_PATH}`);
}

main().catch((err) => {
	console.error('[fetch] failed:', err);
	process.exit(1);
});
