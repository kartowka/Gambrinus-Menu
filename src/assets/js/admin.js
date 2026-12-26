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

	// Instant search + category filter pills (/edit_products)
	const search = $('#admin-search-input')
	const list = $('#admin-product-list')
	if (search && list) {
		const rows = $$('[data-product-row]', list)
		const pills = $$('[data-cat-filter]')
		const empty = $('#admin-empty-filter')
		const emptyMsg = $('#admin-empty-filter-text')
		const reset = $('#admin-reset-filters')
		let cat = 'all'
		const apply = () => {
			const q = search.value.trim().toLowerCase()
			let shown = 0
			rows.forEach((r) => {
				const ok = (cat === 'all' || r.dataset.category === cat) && (!q || (r.dataset.search || '').includes(q))
				r.hidden = !ok
				if (ok) shown += 1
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
