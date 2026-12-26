(() => {
	'use strict'
	const $ = (s, r = document) => r.querySelector(s)
	const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))

	function syncTabCount(list) {
		const lang = list && list.dataset.lineLang
		const wrap = lang && list.closest('[data-lang-tabs]')
		const badge = wrap && wrap.querySelector(`[data-tab-count="${lang}"]`)
		if (badge) badge.textContent = String($$('textarea', list).filter((t) => t.value.trim()).length)
	}

	function reindex(list) {
		const lbl = list.dataset.lineLabel || 'Line'
		$$('[data-line-row]', list).forEach((row, i) => {
			const n = i + 1
			const ta = $('textarea', row)
			if (ta) {
				ta.setAttribute('aria-label', `${lbl} ${n}`)
				ta.setAttribute('placeholder', `${lbl} ${n}`)
			}
			const rm = $('[data-remove-line]', row)
			if (rm) rm.setAttribute('aria-label', `Remove ${lbl} ${n}`)
		})
	}

	// Flash dismiss & dynamic plain-name lines (NO [] brackets)
	document.addEventListener('click', (e) => {
		const dismiss = e.target.closest('[data-dismiss-alert]')
		if (dismiss) {
			const box = dismiss.closest('.adm-alert')
			if (box) {
				const wrap = box.closest('.adm-flash-wrap')
				box.remove()
				if (wrap && !$('.adm-alert', wrap)) wrap.remove()
			}
			return
		}
		const addBtn = e.target.closest('[data-add-line]')
		if (addBtn) {
			const list = $('[data-lines-list]', addBtn.closest('.adm-field'))
			if (!list || !list.dataset.fieldName) return
			const first = $('textarea', list)
			const icon = $('[data-remove-line] svg', list)
			const row = document.createElement('div')
			row.className = 'adm-desc-item'
			row.dataset.lineRow = ''
			const ta = document.createElement('textarea')
			ta.className = 'adm-textarea'
			ta.rows = 2
			ta.name = list.dataset.fieldName
			ta.dir = list.dataset.lineDir || 'auto'
			ta.maxLength = Number((first && first.getAttribute('maxlength')) || 400)
			const rm = document.createElement('button')
			rm.type = 'button'
			rm.className = 'adm-remove-line-btn'
			rm.dataset.removeLine = ''
			if (icon) rm.appendChild(icon.cloneNode(true))
			else rm.textContent = '×'
			row.append(ta, rm)
			list.appendChild(row)
			reindex(list)
			syncTabCount(list)
			ta.focus()
			return
		}
		const rmBtn = e.target.closest('[data-remove-line]')
		if (rmBtn) {
			const row = rmBtn.closest('[data-line-row]')
			const list = rmBtn.closest('[data-lines-list]')
			if (!row || !list) return
			if ($$('[data-line-row]', list).length <= 1) {
				const ta = $('textarea', row)
				if (ta) {
					ta.value = ''
					ta.focus()
				}
			} else {
				row.remove()
				reindex(list)
			}
			syncTabCount(list)
		}
	})

	document.addEventListener('input', (e) => {
		const ta = e.target.closest('[data-lines-list] textarea')
		if (ta) syncTabCount(ta.closest('[data-lines-list]'))
	})

	// Double-submit lock
	document.addEventListener('submit', (e) => {
		const form = e.target
		if (!form || !form.matches('form[data-submit-lock]')) return
		if (form.dataset.submitting === 'true') return e.preventDefault()
		form.dataset.submitting = 'true'
		const btn = $('button[type="submit"]', form)
		if (btn) {
			btn.disabled = true
			btn.setAttribute('aria-busy', 'true')
			if (btn.dataset.loadingText) btn.textContent = btn.dataset.loadingText
		}
	})

	// Live toggle descriptions
	$$('[data-toggle-desc-for]').forEach((el) => {
		const input = document.getElementById(el.dataset.toggleDescFor)
		if (input) input.addEventListener('change', () => {
			el.textContent = input.checked ? el.dataset.onText : el.dataset.offText
		})
	})

	// Mounted HE / EN / RU language tabs
	$$('[data-lang-tabs]').forEach((group) => {
		const tabs = $$('[data-lang-tab]', group)
		const panels = $$('[data-lang-panel]', group)
		const activate = (lang) => {
			tabs.forEach((b) => {
				const on = b.dataset.langTab === lang
				b.classList.toggle('is-active', on)
				b.setAttribute('aria-selected', String(on))
			})
			panels.forEach((p) => { p.hidden = p.dataset.langPanel !== lang })
		}
		tabs.forEach((b, i) => {
			b.addEventListener('click', () => activate(b.dataset.langTab))
			b.addEventListener('keydown', (e) => {
				if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
				e.preventDefault()
				const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
				activate(next.dataset.langTab)
				next.focus()
			})
		})
	})

	// Contextual Sub-group select (/add_product, /edit_products/:id)
	const catSelect = $('#dish-category')
	const subWrap = $('#dish-subcategory-wrap')
	const subSelect = $('#dish-subcategory')
	if (catSelect && subWrap && subSelect) {
		const syncSubcategories = () => {
			const catVal = catSelect.value
			const opts = $$('option[data-sub-cat]', subSelect)
			let visibleCount = 0
			let selectedStillValid = false
			opts.forEach((opt) => {
				const match = opt.dataset.subCat === catVal
				opt.hidden = !match
				opt.disabled = !match
				if (match) {
					visibleCount += 1
					if (opt.value === subSelect.value) selectedStillValid = true
				}
			})
			if (!selectedStillValid) subSelect.value = ''
			subWrap.hidden = visibleCount === 0
		}
		catSelect.addEventListener('change', syncSubcategories)
		syncSubcategories()
	}

	// Instant search + category filter pills + stacked groups (/edit_products)
	const search = $('#admin-search-input')
	const list = $('#admin-product-list')
	if (search && list) {
		const rows = $$('[data-product-row]', list)
		const groups = $$('[data-subgroup-group]', list)
		const pills = $$('[data-cat-filter]')
		const empty = $('#admin-empty-filter')
		const emptyMsg = $('#admin-empty-filter-text')
		const reset = $('#admin-reset-filters')
		const statRec = $('[data-stat-rec]')
		const statOos = $('[data-stat-oos]')
		let cat = 'all'

		const syncStatsAndGroupBadges = () => {
			let recTotal = 0
			let oosTotal = 0
			rows.forEach((r) => {
				if (r.dataset.recommended === '1') recTotal += 1
				if (r.dataset.available === '0') oosTotal += 1
			})
			if (statRec) statRec.textContent = String(recTotal)
			if (statOos) statOos.textContent = String(oosTotal)
			groups.forEach((g) => {
				const gRows = $$('[data-product-row]', g)
				const recCount = gRows.filter((r) => r.dataset.recommended === '1').length
				const recBadge = $('[data-group-rec-badge]', g)
				const recCountEl = $('[data-group-rec-count]', g)
				if (recCountEl) recCountEl.textContent = String(recCount)
				if (recBadge) recBadge.hidden = recCount === 0
			})
		}

		const apply = () => {
			const q = search.value.trim().toLowerCase()
			let shown = 0
			rows.forEach((r) => {
				const ok = (cat === 'all' || r.dataset.category === cat) && (!q || (r.dataset.search || '').includes(q))
				r.hidden = !ok
				if (ok) shown += 1
			})
			groups.forEach((g) => {
				const gRows = $$('[data-product-row]', g)
				const visibleInGroup = gRows.filter((r) => !r.hidden).length
				g.hidden = visibleInGroup === 0
				const cnt = $('[data-group-count]', g)
				if (cnt) cnt.textContent = String(visibleInGroup)
				if (q) {
					if (visibleInGroup > 0) g.open = true
				} else if (cat !== 'all' && g.dataset.category === cat) {
					g.open = true
				} else {
					g.open = g.dataset.defaultOpen === '1'
				}
			})
			list.hidden = shown === 0
			if (empty) empty.hidden = shown > 0
			if (emptyMsg && !shown) emptyMsg.textContent = q ? `No dishes match "${search.value.trim()}".` : 'No dishes in this category.'
		}
		const setCat = (next) => {
			cat = next
			pills.forEach((p) => {
				const on = p.dataset.catFilter === cat
				p.classList.toggle('is-active', on)
				p.setAttribute('aria-pressed', String(on))
			})
			apply()
		}
		pills.forEach((p) => p.addEventListener('click', () => setCat(p.dataset.catFilter || 'all')))
		search.addEventListener('input', apply)
		if (reset) reset.addEventListener('click', () => { search.value = ''; setCat('all'); search.focus() })
		const initCat = new URLSearchParams(window.location.search).get('cat')
		if (initCat && pills.some((p) => p.dataset.catFilter === initCat)) setCat(initCat)

		// Zero-reload 1-tap Recommended / Stock toggles (progressive enhancement)
		list.addEventListener('submit', async (e) => {
			const form = e.target.closest('form[data-toggle-form]')
			if (!form) return
			e.preventDefault()
			const btn = $('button[type="submit"]', form)
			const row = form.closest('[data-product-row]')
			if (!btn || !row || btn.disabled) return
			btn.disabled = true
			btn.setAttribute('aria-busy', 'true')
			try {
				const body = new URLSearchParams(new FormData(form))
				const res = await fetch(form.action, {
					method: 'POST',
					headers: {
						Accept: 'application/json',
						'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
						'X-Requested-With': 'XMLHttpRequest',
					},
					body: body.toString(),
				})
				if (!res.ok) {
					form.submit()
					return
				}
				const data = await res.json()
				if (!data || !data.ok) {
					form.submit()
					return
				}
				if (data.field === 'recommended') {
					const isRec = Boolean(data.recommended)
					row.dataset.recommended = isRec ? '1' : '0'
					btn.classList.toggle('is-on', isRec)
					btn.setAttribute('aria-pressed', String(isRec))
					const labelSpan = $('span', btn)
					if (labelSpan) labelSpan.textContent = isRec ? 'Rec' : 'Star'
					const recTag = $('[data-row-rec-tag]', row)
					if (recTag) recTag.hidden = !isRec
				} else if (data.field === 'available') {
					const isAvail = Boolean(data.available)
					row.dataset.available = isAvail ? '1' : '0'
					row.classList.toggle('is-oos', !isAvail)
					btn.classList.toggle('is-on', isAvail)
					btn.classList.toggle('is-off', !isAvail)
					btn.setAttribute('aria-pressed', String(isAvail))
					const labelSpan = $('span', btn)
					if (labelSpan) labelSpan.textContent = isAvail ? 'In Stock' : 'Out'
					const priceEl = $('[data-row-price]', row)
					const oosTag = $('[data-row-oos-tag]', row)
					if (priceEl) {
						priceEl.textContent = data.priceText || ''
						priceEl.hidden = !isAvail || !data.priceText
					}
					if (oosTag) oosTag.hidden = isAvail
				}
				syncStatsAndGroupBadges()
			} catch (_err) {
				form.submit()
			} finally {
				btn.disabled = false
				btn.removeAttribute('aria-busy')
			}
		})
	}

	// Native <dialog> delete confirmation modal
	const dialog = $('#delete-dialog')
	if (dialog) {
		const title = $('#delete-dialog-title')
		const form = $('#delete-dialog-form')
		const idInput = $('#delete-dialog-id')
		const cancel = $('#delete-dialog-cancel')
		const confirmBtn = $('#delete-dialog-confirm')
		const defaultConfirmText = confirmBtn ? confirmBtn.textContent : ''
		let lastBtn = null
		document.addEventListener('click', (e) => {
			const btn = e.target.closest('[data-delete-trigger]')
			if (!btn || !btn.dataset.dishId) return
			const id = btn.dataset.dishId
			lastBtn = btn
			if (title) title.textContent = `Delete "${btn.dataset.dishName || 'this dish'}"?`
			if (idInput) idInput.value = id
			if (form) {
				form.action = `/edit_products/${encodeURIComponent(id)}/delete`
				delete form.dataset.submitting
			}
			if (confirmBtn) {
				confirmBtn.disabled = false
				confirmBtn.removeAttribute('aria-busy')
				if (defaultConfirmText) confirmBtn.textContent = defaultConfirmText
			}
			if (dialog.showModal) dialog.showModal()
			else dialog.setAttribute('open', '')
			if (cancel) cancel.focus()
		})
		if (cancel) cancel.addEventListener('click', () => dialog.close())
		dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() })
		dialog.addEventListener('close', () => { if (lastBtn) lastBtn.focus(); lastBtn = null })
	}

	// Live phone preview (/edit_homepage)
	const telShow = $('#home-tel-show')
	const telDial = $('#home-tel')
	const telLink = $('#home-tel-preview')
	if (telShow && telDial && telLink) {
		const disp = $('#home-tel-preview-display')
		const uri = $('#home-tel-preview-uri')
		const sync = () => {
			const cleaned = telDial.value.trim().replace(/[^0-9+-]/g, '')
			const safe = cleaned.replace(/\D/g, '').length >= 5 && cleaned.length <= 25 ? cleaned : '+972-8-8655719'
			telLink.setAttribute('href', `tel:${safe}`)
			if (disp) disp.textContent = telShow.value.trim() || safe
			if (uri) uri.textContent = `(tel:${safe})`
		}
		telShow.addEventListener('input', sync)
		telDial.addEventListener('input', sync)
	}
})()
