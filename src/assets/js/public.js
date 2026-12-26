;(function () {
	'use strict'

	function init() {
		const root = document.querySelector('[data-menu-root]')
		if (!root) return

		const catBtns = [...document.querySelectorAll('[data-filter-cat]')]
		const recBtn = document.querySelector('[data-filter-rec]')
		const resetBtn = document.querySelector('[data-filter-reset]')
		const sections = [...root.querySelectorAll('[data-category-section]')]
		const emptyCard = root.querySelector('[data-menu-empty]')
		const langLinks = [...document.querySelectorAll('a[data-lang-link][data-base-href]')]
		const validCats = new Set(catBtns.map((b) => b.dataset.filterCat))
		const itemsLabel = root.dataset.itemsLabel || ''
		const reduced =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches

		let cat = validCats.has(root.dataset.initialCat) ? root.dataset.initialCat : 'all'
		let rec = root.dataset.initialRec === '1'

		function sync() {
			const params = new URLSearchParams()
			if (cat !== 'all') params.set('cat', cat)
			if (rec) params.set('rec', '1')
			const q = params.toString() ? '?' + params.toString() : ''
			try {
				history.replaceState(null, '', location.pathname + q)
			} catch (_e) {
				// Ignore history restrictions
			}
			for (const a of langLinks) a.setAttribute('href', a.dataset.baseHref + q)
		}

		function apply() {
			for (const b of catBtns) {
				const on = b.dataset.filterCat === cat
				b.classList.toggle('is-active', on)
				b.setAttribute('aria-pressed', String(on))
			}
			if (recBtn) {
				recBtn.classList.toggle('is-active', rec)
				recBtn.setAttribute('aria-pressed', String(rec))
			}
			let total = 0
			for (const sec of sections) {
				const match = cat === 'all' || sec.dataset.categorySection === cat
				let shown = 0
				for (const card of sec.querySelectorAll('[data-dish-card]')) {
					const show = match && (!rec || card.dataset.recommended === '1')
					card.hidden = !show
					if (show) shown += 1
				}
				sec.hidden = shown === 0
				const badge = sec.querySelector('[data-section-count]')
				if (badge) badge.textContent = itemsLabel ? shown + ' ' + itemsLabel : String(shown)
				total += shown
			}
			if (emptyCard) emptyCard.hidden = total > 0
			sync()
		}

		for (const b of catBtns) {
			b.addEventListener('click', () => {
				if (!validCats.has(b.dataset.filterCat)) return
				cat = b.dataset.filterCat
				apply()
				if (b.scrollIntoView) {
					b.scrollIntoView({
						behavior: reduced ? 'auto' : 'smooth',
						block: 'nearest',
						inline: 'center',
					})
				}
			})
		}

		if (recBtn) {
			recBtn.addEventListener('click', () => {
				rec = !rec
				apply()
			})
		}

		if (resetBtn) {
			resetBtn.addEventListener('click', () => {
				cat = 'all'
				rec = false
				apply()
				const allBtn = catBtns.find((b) => b.dataset.filterCat === 'all')
				if (allBtn) allBtn.focus()
			})
		}

		apply()
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init)
	} else {
		init()
	}
})()
