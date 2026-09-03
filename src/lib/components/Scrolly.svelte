<script>
	// Minimal sticky-graphic scrollytelling primitive: a sticky panel (the
	// `graphic` snippet) stays pinned in the viewport while `steps` text
	// blocks scroll past beside it. An IntersectionObserver on each step
	// element tracks which one is centered and reports its index via
	// `onstep`, so the caller can swap what the graphic shows.
	let { steps, onstep, graphic, children } = $props();

	let stepEls = $state([]);
	let activeIndex = $state(0);

	function registerStep(node, index) {
		stepEls[index] = node;
		return {
			destroy() {
				stepEls[index] = undefined;
			}
		};
	}

	$effect(() => {
		if (typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						const idx = Number(/** @type {HTMLElement} */ (entry.target).dataset.stepIndex);
						activeIndex = idx;
						onstep?.(idx);
					}
				}
			},
			{ rootMargin: '-45% 0px -45% 0px', threshold: 0 }
		);
		for (const el of stepEls) {
			if (el) observer.observe(el);
		}
		return () => observer.disconnect();
	});
</script>

<div class="scrolly">
	<div class="scrolly-graphic">
		<div class="scrolly-graphic-inner">
			{@render graphic(activeIndex)}
		</div>
	</div>
	<div class="scrolly-steps">
		{#each steps as step, i (i)}
			<div
				class="scrolly-step"
				class:active={activeIndex === i}
				data-step-index={i}
				use:registerStep={i}
			>
				{@render children(step, i)}
			</div>
		{/each}
	</div>
</div>

<style>
	.scrolly {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 2rem;
		align-items: start;
	}
	.scrolly-graphic {
		position: sticky;
		top: 4rem;
		align-self: start;
		order: 2;
	}
	.scrolly-graphic-inner {
		background: var(--card-bg);
		border: 1px solid var(--border-hairline);
		border-radius: 8px;
		padding: 1.25rem;
	}
	.scrolly-steps {
		order: 1;
		display: flex;
		flex-direction: column;
		gap: 55vh;
		padding-top: 8vh;
		padding-bottom: 8vh;
	}
	.scrolly-step {
		opacity: 0.35;
		transition: opacity 200ms ease;
		max-width: 42ch;
	}
	.scrolly-step.active {
		opacity: 1;
	}

	@media (max-width: 780px) {
		.scrolly {
			grid-template-columns: 1fr;
		}
		.scrolly-graphic {
			position: sticky;
			top: 0.75rem;
			order: 1;
		}
		.scrolly-steps {
			order: 2;
			gap: 3rem;
			padding-top: 1rem;
		}
		.scrolly-step {
			max-width: none;
		}
	}
</style>
