// Sanity smoke test: run AFTER `npm run build`. Reads the actual built,
// static HTML output (what GitHub Pages serves) and checks it contains the
// real chart containers and headline content — not a blank page, not a
// client-side-only shell, not leftover template placeholders.
//
// Usage: npm run build && node tests/sanity/smoke-test.mjs

import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '../..');
const INDEX_PATH = join(ROOT, 'build/index.html');

const checks = [
	{
		name: 'attributes the overall share to all incidents and the category share to Society',
		test: (html) => {
			const text = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
			return text.includes('63.7% of the overall increase') &&
				text.includes('70.6% of the increase in Society offenses');
		}
	},
	{
		name: 'built index.html exists and is non-trivial',
		test: (html) => html.length > 20000
	},
	{
		name: 'contains the story headline',
		test: (html) => html.includes("Doesn't Mean What It Looks Like")
	},
	{
		name: 'renders at least 4 real SVG charts server-side',
		test: (html) => (html.match(/<svg/g) ?? []).length >= 4
	},
	{
		name: 'contains the headline stat traceable to report.json',
		test: (html) => html.includes('184.2%') || html.includes('+184.2%')
	},
	{
		name: 'contains the property-crime decline stat',
		test: (html) => html.includes('-10.2%')
	},
	{
		name: 'contains the Limitations section',
		test: (html) => html.includes('Limitations') && html.includes('corrupted future-dated timestamp')
	},
	{
		name: 'has no leaked undefined/NaN/[object Object] in rendered markup',
		test: (html) => !/undefined|NaN|\[object Object\]/.test(html)
	},
	{
		name: 'declares a real page title',
		test: (html) => /<title>[^<]*Crime Spike[^<]*<\/title>/.test(html)
	}
];

async function main() {
	let html;
	try {
		html = await readFile(INDEX_PATH, 'utf8');
	} catch (err) {
		console.error(`[sanity] could not read ${INDEX_PATH} — did you run "npm run build" first?`);
		console.error(err.message);
		process.exit(1);
	}

	let failed = 0;
	for (const check of checks) {
		const ok = check.test(html);
		console.log(`[sanity] ${ok ? 'PASS' : 'FAIL'} — ${check.name}`);
		if (!ok) failed++;
	}

	if (failed > 0) {
		console.error(`[sanity] ${failed} check(s) failed`);
		process.exit(1);
	}
	console.log('[sanity] all checks passed');
}

main();
