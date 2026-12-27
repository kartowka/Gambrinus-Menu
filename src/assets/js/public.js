;(function () {
	'use strict'

	const A11Y_STORAGE_KEY = 'gambrinus_a11y_v1'
	const FONT_STEPS = [100, 115, 130, 145]
	const A11Y_CLASS_MAP = {
		highContrast: 'a11y-contrast-high',
		lightMode: 'a11y-contrast-light',
		grayscale: 'a11y-grayscale',
		highlightLinks: 'a11y-links',
		readableFont: 'a11y-readable-font',
		stopAnimations: 'a11y-no-motion',
		bigCursor: 'a11y-big-cursor',
	}

	function createDefaultA11yState() {
		return {
			fontStep: 0,
			highContrast: false,
			lightMode: false,
			grayscale: false,
			highlightLinks: false,
			readableFont: false,
			stopAnimations: false,
			bigCursor: false,
		}
	}

	function loadA11yState() {
		const fallback = createDefaultA11yState()
		try {
			const raw = window.localStorage.getItem(A11Y_STORAGE_KEY)
			if (!raw) return fallback
			const parsed = JSON.parse(raw)
			if (!parsed || typeof parsed !== 'object') return fallback
			const step = Number(parsed.fontStep)
			if (Number.isInteger(step) && step >= 0 && step < FONT_STEPS.length) {
				fallback.fontStep = step
			}
			for (const key of Object.keys(A11Y_CLASS_MAP)) {
				fallback[key] = Boolean(parsed[key])
			}
			if (fallback.highContrast && fallback.lightMode) {
				fallback.lightMode = false
			}
			return fallback
		} catch (_e) {
			return fallback
		}
	}

	function saveA11yState(state) {
		try {
			const active = isAnyA11yActive(state)
			if (!active) {
				window.localStorage.removeItem(A11Y_STORAGE_KEY)
			} else {
				window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(state))
			}
		} catch (_e) {
			// Ignore storage errors (private browsing / restricted storage)
		}
	}

	function isAnyA11yActive(state) {
		if (state.fontStep > 0) return true
		return Object.keys(A11Y_CLASS_MAP).some((k) => Boolean(state[k]))
	}

	function applyA11yClasses(state) {
		const html = document.documentElement
		for (const pct of FONT_STEPS) {
			if (pct !== 100) {
				html.classList.remove('a11y-font-' + pct)
			}
		}
		const targetPct = FONT_STEPS[state.fontStep] || 100
		if (targetPct !== 100) {
			html.classList.add('a11y-font-' + targetPct)
		}
		for (const [key, className] of Object.entries(A11Y_CLASS_MAP)) {
			html.classList.toggle(className, Boolean(state[key]))
		}
	}

	function initAccessibility() {
		let state = loadA11yState()
		applyA11yClasses(state)

		const trigger = document.querySelector('[data-a11y-toggle]')
		const panel = document.querySelector('[data-a11y-panel]')
		const backdrop = document.querySelector('[data-a11y-backdrop]')
		if (!trigger || !panel || !backdrop) return

		const closeBtn = panel.querySelector('[data-a11y-close]')
		const titleEl = panel.querySelector('#a11y-dialog-title')
		const fontDownBtn = panel.querySelector('[data-a11y-font="down"]')
		const fontUpBtn = panel.querySelector('[data-a11y-font="up"]')
		const fontValueEl = panel.querySelector('[data-a11y-font-value]')
		const resetBtn = panel.querySelector('[data-a11y-reset]')
		const statusEl = panel.querySelector('[data-a11y-status]')
		const activeDot = trigger.querySelector('[data-a11y-active-dot]')
		const optionBtns = [...panel.querySelectorAll('[data-a11y-option]')]

		function announce(msg) {
			if (!statusEl || !msg) return
			statusEl.textContent = ''
			window.setTimeout(() => {
				statusEl.textContent = msg
			}, 20)
		}

		function syncUI() {
			applyA11yClasses(state)
			saveA11yState(state)
			const pct = FONT_STEPS[state.fontStep] || 100
			if (fontValueEl) fontValueEl.textContent = pct + '%'
			if (fontDownBtn) fontDownBtn.disabled = state.fontStep <= 0
			if (fontUpBtn) fontUpBtn.disabled = state.fontStep >= FONT_STEPS.length - 1
			for (const btn of optionBtns) {
				const key = btn.dataset.a11yOption
				if (key && Object.prototype.hasOwnProperty.call(A11Y_CLASS_MAP, key)) {
					btn.setAttribute('aria-pressed', String(Boolean(state[key])))
				}
			}
			if (activeDot) {
				activeDot.hidden = !isAnyA11yActive(state)
			}
		}

		function getFocusable() {
			return [
				...panel.querySelectorAll(
					'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
				),
			].filter((el) => !el.hidden)
		}

		function openDrawer() {
			panel.hidden = false
			backdrop.hidden = false
			trigger.setAttribute('aria-expanded', 'true')
			if (titleEl && typeof titleEl.focus === 'function') {
				titleEl.focus()
			} else if (closeBtn) {
				closeBtn.focus()
			}
		}

		function closeDrawer(restoreFocus) {
			if (panel.hidden) return
			panel.hidden = true
			backdrop.hidden = true
			trigger.setAttribute('aria-expanded', 'false')
			if (restoreFocus && typeof trigger.focus === 'function') {
				trigger.focus()
			}
		}

		trigger.addEventListener('click', () => {
			if (panel.hidden) {
				openDrawer()
			} else {
				closeDrawer(true)
			}
		})

		if (closeBtn) {
			closeBtn.addEventListener('click', () => closeDrawer(true))
		}

		backdrop.addEventListener('click', () => closeDrawer(true))

		if (fontDownBtn) {
			fontDownBtn.addEventListener('click', () => {
				if (state.fontStep > 0) {
					state.fontStep -= 1
					syncUI()
				}
			})
		}

		if (fontUpBtn) {
			fontUpBtn.addEventListener('click', () => {
				if (state.fontStep < FONT_STEPS.length - 1) {
					state.fontStep += 1
					syncUI()
				}
			})
		}

		for (const btn of optionBtns) {
			btn.addEventListener('click', () => {
				const key = btn.dataset.a11yOption
				if (!key || !Object.prototype.hasOwnProperty.call(A11Y_CLASS_MAP, key)) {
					return
				}
				state[key] = !state[key]
				if (key === 'highContrast' && state.highContrast) {
					state.lightMode = false
				} else if (key === 'lightMode' && state.lightMode) {
					state.highContrast = false
				}
				syncUI()
			})
		}

		if (resetBtn) {
			resetBtn.addEventListener('click', () => {
				state = createDefaultA11yState()
				syncUI()
				announce(panel.dataset.resetMsg || '')
			})
		}

		document.addEventListener('keydown', (e) => {
			if (e.altKey && (e.key === 'a' || e.key === 'A')) {
				e.preventDefault()
				if (panel.hidden) {
					openDrawer()
				} else {
					closeDrawer(true)
				}
				return
			}
			if (panel.hidden) return
			if (e.key === 'Escape') {
				e.preventDefault()
				closeDrawer(true)
				return
			}
			if (e.key === 'Tab') {
				const focusable = getFocusable()
				if (focusable.length === 0) return
				const first = focusable[0]
				const last = focusable[focusable.length - 1]
				if (e.shiftKey && (document.activeElement === first || document.activeElement === titleEl)) {
					e.preventDefault()
					last.focus()
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault()
					first.focus()
				}
			}
		})

		syncUI()
	}

	function initMenu() {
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
					if (sb.scrollIntoView) {
						sb.scrollIntoView({
							behavior: reduced ? 'auto' : 'smooth',
							block: 'nearest',
							inline: 'center',
						})
					}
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

	function init() {
		initAccessibility()
		initMenu()
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init)
	} else {
		init()
	}
})()
