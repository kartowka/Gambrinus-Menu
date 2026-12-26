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
	cleanDescriptionLines,
	formatPrice,
	getItemDescriptions,
	getItemName,
	groupItemsByCategory,
	isOutOfStock,
	isQuotedCocktailTitle,
} = require('../lib/menu_helpers')
const { sanitizeTelHref } = require('../lib/validation')

function resolveCategoryQuery(raw) {
	if (typeof raw === 'string') {
		const trimmed = raw.trim().toLowerCase()
		if (CATEGORY_ID_SET.has(trimmed)) {
			return trimmed
		}
	}
	return 'all'
}

function buildFilterQuerySuffix(cat, rec) {
	const params = new URLSearchParams()
	if (cat && cat !== 'all') {
		params.set('cat', cat)
	}
	if (rec) {
		params.set('rec', '1')
	}
	const str = params.toString()
	return str ? `?${str}` : ''
}

function buildAccessibilityHref(lang) {
	return lang === 'he' ? '/accessibility' : `/accessibility?lang=${lang}`
}

function buildHomeHref(lang) {
	return lang === 'he' ? '/' : `/?lang=${lang}`
}

function buildMenuHref(lang) {
	if (lang === 'en') return '/menu-english'
	if (lang === 'ru') return '/menu-russian'
	return '/menu-hebrew'
}

function createPublicController({ repo }) {
	const renderHomepage = asyncHandler(async (req, res) => {
		const lang = resolveLang(req.query && req.query.lang, 'he')
		const ui = UI[lang]
		const homepage = await repo.getHomepage()
		const contact = homepage.contact || DEFAULT_CONTACT
		const safeTelHref = sanitizeTelHref(contact.tel, DEFAULT_CONTACT.tel)
		const telDisplay =
			(typeof contact.telDisplay === 'string' && contact.telDisplay.trim()) ||
			DEFAULT_CONTACT.telDisplay
		const announcements = cleanDescriptionLines(
			homepage.announcements && homepage.announcements[lang]
		)
		const contactDetails = cleanDescriptionLines(contact.details)
		const customHours = cleanDescriptionLines(contact.hours)
		const hoursLines = customHours.length > 0 ? customHours : ui.hoursLines
		const hasLegacyHoursInDetails =
			customHours.length === 0 &&
			contactDetails.some((line) => /\d{1,2}:\d{2}/.test(line))
		const showHoursColumn = !hasLegacyHoursInDetails

		res.render('homepage', {
			lang,
			dir: ui.dir,
			ui,
			pageTitle: ui.homeTitle,
			icons: ICONS,
			homepage,
			announcements,
			contact,
			contactDetails,
			hoursLines,
			showHoursColumn,
			telDisplay,
			safeTelHref,
			directionsUrl: DEFAULT_CONTACT.directionsUrl,
			accessibilityHref: buildAccessibilityHref(lang),
			currentYear: new Date().getFullYear(),
			isHomepage: true,
			langLinks: {
				he: '/',
				en: '/?lang=en',
				ru: '/?lang=ru',
			},
			langBaseLinks: {
				he: '/',
				en: '/?lang=en',
				ru: '/?lang=ru',
			},
		})
	})

	const renderAccessibility = asyncHandler(async (req, res) => {
		const lang = resolveLang(req.query && req.query.lang, 'he')
		const ui = UI[lang]
		const homepage = await repo.getHomepage()
		const contact = homepage.contact || DEFAULT_CONTACT
		const safeTelHref = sanitizeTelHref(contact.tel, DEFAULT_CONTACT.tel)
		const telDisplay =
			(typeof contact.telDisplay === 'string' && contact.telDisplay.trim()) ||
			DEFAULT_CONTACT.telDisplay
		const customHours = cleanDescriptionLines(contact.hours)
		const hoursLines = customHours.length > 0 ? customHours : ui.hoursLines

		res.render('accessibility', {
			lang,
			dir: ui.dir,
			ui,
			pageTitle: ui.a11y.statementPageTitle,
			icons: ICONS,
			homepage,
			contact,
			contactDetails: [],
			hoursLines,
			showHoursColumn: true,
			telDisplay,
			safeTelHref,
			directionsUrl: DEFAULT_CONTACT.directionsUrl,
			accessibilityHref: buildAccessibilityHref(lang),
			homeHref: buildHomeHref(lang),
			menuHref: buildMenuHref(lang),
			currentYear: new Date().getFullYear(),
			isHomepage: false,
			langLinks: {
				he: '/accessibility',
				en: '/accessibility?lang=en',
				ru: '/accessibility?lang=ru',
			},
			langBaseLinks: {
				he: '/accessibility',
				en: '/accessibility?lang=en',
				ru: '/accessibility?lang=ru',
			},
		})
	})

	function renderMenu(forcedLang) {
		const lang = resolveLang(forcedLang, 'he')
		const ui = UI[lang]

		return asyncHandler(async (req, res) => {
			const [items, homepage] = await Promise.all([
				repo.listPrices(),
				repo.getHomepage(),
			])
			const groupedCategories = groupItemsByCategory(items)
			const contact = homepage.contact || DEFAULT_CONTACT
			const safeTelHref = sanitizeTelHref(contact.tel, DEFAULT_CONTACT.tel)
			const telDisplay =
				(typeof contact.telDisplay === 'string' && contact.telDisplay.trim()) ||
				DEFAULT_CONTACT.telDisplay
			const initialCat = resolveCategoryQuery(req.query && req.query.cat)
			const initialRec = Boolean(req.query && req.query.rec === '1')
			const querySuffix = buildFilterQuerySuffix(initialCat, initialRec)
			const customHours = cleanDescriptionLines(contact.hours)
			const hoursLines = customHours.length > 0 ? customHours : ui.hoursLines

			res.render('menus/menu', {
				lang,
				dir: ui.dir,
				ui,
				pageTitle: ui.menuTitle,
				icons: ICONS,
				categories: CATEGORIES,
				groupedCategories,
				items,
				homepage,
				contact,
				contactDetails: [],
				hoursLines,
				showHoursColumn: true,
				telDisplay,
				safeTelHref,
				directionsUrl: DEFAULT_CONTACT.directionsUrl,
				accessibilityHref: buildAccessibilityHref(lang),
				initialCat,
				initialRec,
				currentYear: new Date().getFullYear(),
				isHomepage: false,
				langLinks: {
					he: `/menu-hebrew${querySuffix}`,
					en: `/menu-english${querySuffix}`,
					ru: `/menu-russian${querySuffix}`,
				},
				langBaseLinks: {
					he: '/menu-hebrew',
					en: '/menu-english',
					ru: '/menu-russian',
				},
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
		renderAccessibility,
		renderMenu,
	}
}

module.exports = {
	createPublicController,
}
