const fs = require('fs')
const path = require('path')
const asyncHandler = require('../lib/async_handler')
const {
	CATEGORIES,
	CATEGORY_ID_SET,
	DEFAULT_CONTACT,
	ICONS,
	UI,
	resolveLang,
} = require('../lib/i18n')
const {
	formatPrice,
	getItemDescriptions,
	getItemName,
	groupItemsByCategory,
	isOutOfStock,
	isQuotedCocktailTitle,
} = require('../lib/menu_helpers')
const { sanitizeTelHref } = require('../lib/validation')

const VIEWS_DIR = path.join(__dirname, '..', 'views')

function attachLegacyHomepageShim(homepage) {
	// shortcut: temporary shim for pre-Slice-02 homepage.ejs; removed when Slice 02 rewrites public_controller.js and homepage.ejs
	const legacyRow = {
		he_description: homepage.announcements.he,
		en_description: homepage.announcements.en,
		ru_description: homepage.announcements.ru,
		contact_details: homepage.contact.details,
		tel: sanitizeTelHref(homepage.contact.tel),
		tel_show: homepage.contact.telDisplay,
	}
	return Object.defineProperty({ ...homepage }, '0', {
		value: legacyRow,
		enumerable: false,
	})
}

function toLegacyMenuItems(items) {
	return items.map((item) => ({
		_id: item.id,
		price: isOutOfStock(item) ? 'out of stock' : item.price,
		he_name: item.translations.he.name,
		en_name: item.translations.en.name,
		ru_name: item.translations.ru.name,
		he_description: item.translations.he.description,
		en_description: item.translations.en.description,
		ru_description: item.translations.ru.description,
		tag: item.category,
		recommended: item.recommended ? 'true' : 'false',
	}))
}

function resolveCategoryQuery(raw) {
	if (typeof raw === 'string') {
		const trimmed = raw.trim().toLowerCase()
		if (CATEGORY_ID_SET.has(trimmed)) {
			return trimmed
		}
	}
	return 'all'
}

function createPublicController({ repo }) {
	const renderHomepage = asyncHandler(async (req, res) => {
		const lang = resolveLang(req.query && req.query.lang, 'he')
		const ui = UI[lang]
		const homepage = await repo.getHomepage()
		const safeTelHref = sanitizeTelHref(
			homepage.contact.tel,
			DEFAULT_CONTACT.tel
		)

		res.render('homepage', {
			lang,
			dir: ui.dir,
			ui,
			icons: ICONS,
			homepage: attachLegacyHomepageShim(homepage),
			announcements: homepage.announcements[lang] || [],
			contact: homepage.contact,
			safeTelHref,
			directionsUrl: DEFAULT_CONTACT.directionsUrl,
			currentYear: new Date().getFullYear(),
			isHomepage: true,
		})
	})

	function renderMenu(forcedLang) {
		const lang = resolveLang(forcedLang, 'he')
		const ui = UI[lang]
		const legacyViewMap = {
			he: 'menus/menu-hebrew',
			en: 'menus/menu-english',
			ru: 'menus/menu-russian',
		}

		return asyncHandler(async (req, res) => {
			const [items, homepage] = await Promise.all([
				repo.listPrices(),
				repo.getHomepage(),
			])
			const groupedCategories = groupItemsByCategory(items)
			const safeTelHref = sanitizeTelHref(
				homepage.contact.tel,
				DEFAULT_CONTACT.tel
			)
			const initialCat = resolveCategoryQuery(req.query && req.query.cat)
			const initialRec = Boolean(req.query && req.query.rec === '1')

			const unifiedMenuExists = fs.existsSync(
				path.join(VIEWS_DIR, 'menus', 'menu.ejs')
			)
			const viewName = unifiedMenuExists ? 'menus/menu' : legacyViewMap[lang]

			res.render(viewName, {
				lang,
				dir: ui.dir,
				ui,
				icons: ICONS,
				categories: CATEGORIES,
				groupedCategories,
				items,
				pr: unifiedMenuExists ? items : toLegacyMenuItems(items),
				homepage,
				contact: homepage.contact,
				safeTelHref,
				directionsUrl: DEFAULT_CONTACT.directionsUrl,
				initialCat,
				initialRec,
				currentYear: new Date().getFullYear(),
				isHomepage: false,
				helpers: {
					isOutOfStock,
					formatPrice,
					getItemName,
					getItemDescriptions,
					isQuotedCocktailTitle,
				},
			})
		})
	}

	return {
		renderHomepage,
		renderMenu,
	}
}

module.exports = {
	createPublicController,
}
