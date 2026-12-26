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
		const activeSubBySection = new Map()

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
				const secId = sec.dataset.categorySection
				const match = cat === 'all' || secId === cat
				const activeSub = activeSubBySection.get(secId) || 'all'
				const subBtns = [...sec.querySelectorAll('[data-sub-filter]')]
				for (const sb of subBtns) {
					const sid = sb.dataset.subFilter
					if (sid && sid !== 'all') {
						const hasAny = [...sec.querySelectorAll('[data-dish-card]')].some(
							(c) =>
								c.dataset.subgroup === sid &&
								(!rec || c.dataset.recommended === '1')
						)
						sb.hidden = !hasAny
					} else {
						sb.hidden = false
					}
					const on = sid === activeSub
					sb.classList.toggle('is-active', on)
					sb.setAttribute('aria-pressed', String(on))
				}

				let shown = 0
				for (const card of sec.querySelectorAll('[data-dish-card]')) {
					const cardSub = card.dataset.subgroup || ''
					const subMatch = activeSub === 'all' || cardSub === activeSub
					const show = match && subMatch && (!rec || card.dataset.recommended === '1')
					card.hidden = !show
					if (show) shown += 1
				}

				for (const sgCard of sec.querySelectorAll('[data-subgroup-card]')) {
					const visibleRows = sgCard.querySelectorAll('[data-dish-card]:not([hidden])').length
					sgCard.hidden = visibleRows === 0
					const sgBadge = sgCard.querySelector('[data-subgroup-count]')
					if (sgBadge) sgBadge.textContent = String(visibleRows)
				}

				sec.hidden = shown === 0
				const badge = sec.querySelector('[data-section-count]')
				if (badge) badge.textContent = itemsLabel ? shown + ' ' + itemsLabel : String(shown)
				total += shown
			}
			if (emptyCard) emptyCard.hidden = total > 0
			sync()
		}

		for (const sec of sections) {
			const secId = sec.dataset.categorySection
			for (const sb of sec.querySelectorAll('[data-sub-filter]')) {
				sb.addEventListener('click', () => {
					activeSubBySection.set(secId, sb.dataset.subFilter || 'all')
					apply()
				})
			}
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
				activeSubBySection.clear()
				apply()
			})
		}

		if (resetBtn) {
			resetBtn.addEventListener('click', () => {
				cat = 'all'
				rec = false
				activeSubBySection.clear()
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
