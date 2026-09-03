// CLI wrapper: read raw (or fixture) NDJSON -> run the pipeline in
// scripts/lib/pipeline.mjs -> write the small JSON files the SvelteKit site
// imports at build time (no runtime fetch dependency; the deployed site is
// fully static).
//
// Usage:
//   node scripts/process-data.mjs                 # uses data/raw/crime_raw.ndjson
//   node scripts/process-data.mjs <path-to-ndjson> # e.g. the committed fixture

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProcessedData, parseNdjson } from './lib/pipeline.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const inputPath = process.argv[2] ?? join(ROOT, 'data/raw/crime_raw.ndjson');
const outDir = join(ROOT, 'data/processed');

async function main() {
	console.log(`[process] reading ${inputPath}`);
	const text = await readFile(inputPath, 'utf8');
	const raw = parseNdjson(text, {
		onProgress: (n) => console.log(`[process] parsed ${n} lines`)
	});
	console.log(`[process] parsed ${raw.length} raw rows`);

	const result = buildProcessedData(raw, {
		pulledAt: '2026-09-03',
		sourceRowCount: raw.length
	});

	console.log(`[process] data quality: ${JSON.stringify(result.report.dataQuality)}`);
	console.log(`[process] ${result.report.usableRowCount} usable rows after quality filter`);

	await mkdir(outDir, { recursive: true });
	await writeJson('yearly_by_category.json', result.yearly);
	await writeJson('monthly_total.json', result.monthlyTotal);
	await writeJson('monthly_by_category.json', result.monthlyByCategory);
	await writeJson('monthly_all_other_offenses.json', result.monthlyAllOtherOffenses);
	await writeJson('society_offenses_2021_2024.json', result.societyOffenses2021_2024);
	await writeJson('society_offenses_2025.json', result.societyOffenses2025);
	await writeJson('neighborhood_all_other_top.json', result.neighborhoodAllOtherTop);
	await writeJson('watch_breakdown.json', result.watch);
	await writeJson('neighborhood_2025.json', result.neighborhood2025);
	await writeJson('map_points.json', result.map);
	await writeJson('report.json', result.report);

	console.log('[process] done. wrote data/processed/*.json');
	console.log(`[process] headline: ${JSON.stringify(result.report.headline, null, 2)}`);

	async function writeJson(name, data) {
		await writeFile(join(outDir, name), JSON.stringify(data, null, 2) + '\n');
	}
}

main().catch((err) => {
	console.error('[process] failed:', err);
	process.exit(1);
});
