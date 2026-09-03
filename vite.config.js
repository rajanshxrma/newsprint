import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// GitHub Pages serves this project at https://rajanshxrma.github.io/newsprint/
// so every built asset/route needs that base path baked in. Locally (dev/preview)
// we want base "" so relative links work without the prefix.
// (SvelteKit's own build output is relative-path based regardless, but this
// keeps $app/paths' `base` correct if it's ever used directly.)
const envBasePath = process.env.BASE_PATH;
/** @type {"" | `/${string}`} */
const base = envBasePath && envBasePath.startsWith('/') ? /** @type {`/${string}`} */ (envBasePath) : '';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({
				pages: 'build',
				assets: 'build',
				fallback: undefined,
				precompress: false,
				strict: true
			}),
			paths: {
				base
			},
			prerender: {
				handleHttpError: 'warn'
			}
		})
	],
	resolve: {
		alias: {
			$data: new URL('./data', import.meta.url).pathname
		}
	}
});
