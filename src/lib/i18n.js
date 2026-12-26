const SUPPORTED_LANGS = ['he', 'en', 'ru']
const SUPPORTED_LANG_SET = new Set(SUPPORTED_LANGS)

const CATEGORIES = [
	{
		id: 'starters',
		labels: {
			he: 'חלבי',
			en: 'Starters',
			ru: 'Закуски',
		},
	},
	{
		id: 'seafood',
		labels: {
			he: 'פירות ים',
			en: 'Seafood',
			ru: 'Морепродукты',
		},
	},
	{
		id: 'fish',
		labels: {
			he: 'דגים',
			en: 'Fish',
			ru: 'Рыба',
		},
	},
	{
		id: 'meat',
		labels: {
			he: 'בשרים',
			en: 'Meat',
			ru: 'Мясо',
		},
	},
	{
		id: 'beverage',
		labels: {
			he: 'משקאות',
			en: 'Beverages',
			ru: 'Напитки',
		},
	},
	{
		id: 'cocktails',
		labels: {
			he: 'קוקטיילים',
			en: 'Cocktails',
			ru: 'Коктейли',
		},
	},
	{
		id: 'desserts',
		labels: {
			he: 'קינוחים',
			en: 'Desserts',
			ru: 'Десерты',
		},
	},
]

const CATEGORY_IDS = CATEGORIES.map((c) => c.id)
const CATEGORY_ID_SET = new Set(CATEGORY_IDS)

const SUBCATEGORIES = Object.assign(Object.create(null), {
	cocktails: [
		{
			id: 'vodka',
			labels: {
				he: 'על בסיס וודקה',
				en: 'Vodka Based',
				ru: 'На основе водки',
			},
		},
		{
			id: 'rum',
			labels: {
				he: 'על בסיס רום',
				en: 'Rum Based',
				ru: 'На основе рома',
			},
		},
		{
			id: 'gin',
			labels: {
				he: 'על בסיס ג׳ין',
				en: 'Gin Based',
				ru: 'На основе джина',
			},
		},
		{
			id: 'tequila',
			labels: {
				he: 'על בסיס טקילה',
				en: 'Tequila Based',
				ru: 'На основе текилы',
			},
		},
		{
			id: 'whiskey',
			labels: {
				he: 'על בסיס וויסקי',
				en: 'Whiskey Based',
				ru: 'На основе виски',
			},
		},
		{
			id: 'cream',
			labels: {
				he: 'על בסיס שמנת מתוקה',
				en: 'Cream Based',
				ru: 'На основе сливок',
			},
		},
		{
			id: 'campari',
			labels: {
				he: 'על בסיס קמפרי',
				en: 'Campari Based',
				ru: 'На основе Кампари',
			},
		},
		{
			id: 'non_alcoholic',
			labels: {
				he: 'ללא אלכוהול',
				en: 'Non-Alcoholic',
				ru: 'Без алкоголя',
			},
		},
		{
			id: 'signature',
			labels: {
				he: 'מיוחדים',
				en: 'Signature',
				ru: 'Фирменные',
			},
		},
	],
	desserts: [
		{
			id: 'cakes',
			labels: {
				he: 'עוגות ומאפים',
				en: 'Cakes & Pies',
				ru: 'Торты и пироги',
			},
		},
	],
})

function getSubcategoriesForCategory(category) {
	if (typeof category !== 'string' || !SUBCATEGORIES[category]) {
		return []
	}
	return SUBCATEGORIES[category]
}

function isValidSubcategory(category, subcategory) {
	if (typeof subcategory !== 'string' || !subcategory) {
		return false
	}
	const list = getSubcategoriesForCategory(category)
	return list.some((s) => s.id === subcategory)
}

function getSubcategoryLabel(category, subcategory, lang = 'en') {
	const safeLang = resolveLang(lang, 'en')
	const list = getSubcategoriesForCategory(category)
	const found = list.find((s) => s.id === subcategory)
	return found ? found.labels[safeLang] || found.labels.en : ''
}

const DEFAULT_CONTACT = Object.freeze({
	tel: '+972-8-8655719',
	telDisplay: '08-8655719',
	details: Object.freeze([]),
	directionsUrl:
		'https://showtheway.io/to/31.786268,34.64576?name=Gambrinus',
})

const UI = Object.assign(Object.create(null), {
	he: {
		lang: 'he',
		dir: 'rtl',
		siteName: 'Gambrinus',
		homeTitle: 'גמברינוס — מסעדה ובר באשדוד',
		menuTitle: 'תפריט גמברינוס',
		tagline: 'בירה, בשרים, דגים ופירות ים באשדוד',
		skipToContent: 'דלג לתוכן',
		allFilter: 'הכל',
		recBadge: 'מומלץ',
		recFilter: 'מומלצים',
		outOfStock: 'אזל מהמלאי',
		currency: '₪',
		itemsCountLabel: 'מנות',
		emptyTitle: 'אין מנות תואמות לסינון',
		emptyHint: 'נסו לבחור קטגוריה אחרת או להציג את כל התפריט.',
		emptyReset: 'הצג את כל התפריט',
		updatesHeading: 'עדכונים',
		visitHeading: 'ביקור ויצירת קשר',
		locationHeading: 'מיקום',
		addressLines: ['שדרות בני ברית פינת מנחם בגין', 'אשדוד'],
		hoursHeading: 'שעות פעילות',
		hoursLines: [
			'שני – חמישי: 17:15 – 23:00',
			'שישי: 14:30 – 23:00',
			'שבת: 12:30 – 23:00',
		],
		phoneHeading: 'טלפון',
		callCta: 'התקשרו',
		directionsCta: 'ניווט למסעדה',
		menuCtas: {
			he: 'תפריט בעברית',
			en: 'English Menu',
			ru: 'Меню на русском',
		},
		langShort: {
			he: 'עב',
			en: 'EN',
			ru: 'RU',
		},
		categories: {
			starters: 'חלבי',
			seafood: 'פירות ים',
			fish: 'דגים',
			meat: 'בשרים',
			beverage: 'משקאות',
			cocktails: 'קוקטיילים',
			desserts: 'קינוחים',
		},
	},
	en: {
		lang: 'en',
		dir: 'ltr',
		siteName: 'Gambrinus',
		homeTitle: 'Gambrinus — Restaurant & Bar, Ashdod',
		menuTitle: 'Gambrinus Menu',
		tagline: 'Beer, steaks, seafood & cocktails in Ashdod',
		skipToContent: 'Skip to content',
		allFilter: 'All',
		recBadge: 'Recommended',
		recFilter: 'Recommended',
		outOfStock: 'Out of stock',
		currency: '₪',
		itemsCountLabel: 'items',
		emptyTitle: 'No dishes match this filter',
		emptyHint: 'Try choosing another category or showing the full menu.',
		emptyReset: 'Show all dishes',
		updatesHeading: 'Updates',
		visitHeading: 'Visit & Contact',
		locationHeading: 'Location',
		addressLines: ['Bnei Brit Blvd & Menachem Begin', 'Ashdod'],
		hoursHeading: 'Opening Hours',
		hoursLines: [
			'Mon – Thu: 17:15 – 23:00',
			'Fri: 14:30 – 23:00',
			'Sat: 12:30 – 23:00',
		],
		phoneHeading: 'Phone',
		callCta: 'Call',
		directionsCta: 'Directions',
		menuCtas: {
			he: 'תפריט בעברית',
			en: 'English Menu',
			ru: 'Меню на русском',
		},
		langShort: {
			he: 'עב',
			en: 'EN',
			ru: 'RU',
		},
		categories: {
			starters: 'Starters',
			seafood: 'Seafood',
			fish: 'Fish',
			meat: 'Meat',
			beverage: 'Beverages',
			cocktails: 'Cocktails',
			desserts: 'Desserts',
		},
	},
	ru: {
		lang: 'ru',
		dir: 'ltr',
		siteName: 'Gambrinus',
		homeTitle: 'Гамбринус — Ресторан и бар в Ашдоде',
		menuTitle: 'Меню Гамбринус',
		tagline: 'Пиво, стейки, морепродукты и коктейли в Ашдоде',
		skipToContent: 'Перейти к содержанию',
		allFilter: 'Все',
		recBadge: 'Рекомендуем',
		recFilter: 'Рекомендуем',
		outOfStock: 'Нет в наличии',
		currency: '₪',
		itemsCountLabel: 'позиций',
		emptyTitle: 'Нет блюд по выбранному фильтру',
		emptyHint: 'Выберите другую категорию или покажите всё меню.',
		emptyReset: 'Показать всё меню',
		updatesHeading: 'Новости',
		visitHeading: 'Как нас найти',
		locationHeading: 'Адрес',
		addressLines: ['Бульвар Бней Брит / Менахем Бегин', 'Ашдод'],
		hoursHeading: 'Часы работы',
		hoursLines: [
			'Пн – Чт: 17:15 – 23:00',
			'Пт: 14:30 – 23:00',
			'Сб: 12:30 – 23:00',
		],
		phoneHeading: 'Телефон',
		callCta: 'Позвонить',
		directionsCta: 'Маршрут',
		menuCtas: {
			he: 'תפריט בעברית',
			en: 'English Menu',
			ru: 'Меню на русском',
		},
		langShort: {
			he: 'עב',
			en: 'EN',
			ru: 'RU',
		},
		categories: {
			starters: 'Закуски',
			seafood: 'Морепродукты',
			fish: 'Рыба',
			meat: 'Мясо',
			beverage: 'Напитки',
			cocktails: 'Коктейли',
			desserts: 'Десерты',
		},
	},
})

const ICONS = Object.freeze({
	star: '<svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.5.94-4.7 4.58 1.11 6.47L12 17.32l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.94L12 2.5z"/></svg>',
	phone: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
	mapPin: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
	clock: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
	externalLink: '<svg class="icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
	search: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
	plus: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
	edit: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
	trash: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
	alert: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
	check: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
	logout: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
	arrowLeft: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
})

function resolveLang(raw, fallback = 'he') {
	if (typeof raw === 'string') {
		const trimmed = raw.trim().toLowerCase()
		if (SUPPORTED_LANG_SET.has(trimmed)) {
			return trimmed
		}
	}
	return fallback
}

module.exports = {
	SUPPORTED_LANGS,
	SUPPORTED_LANG_SET,
	CATEGORIES,
	CATEGORY_IDS,
	CATEGORY_ID_SET,
	SUBCATEGORIES,
	getSubcategoriesForCategory,
	isValidSubcategory,
	getSubcategoryLabel,
	DEFAULT_CONTACT,
	UI,
	ICONS,
	resolveLang,
}
