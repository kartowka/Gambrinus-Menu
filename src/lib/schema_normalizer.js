const {
	CATEGORY_ID_SET,
	DEFAULT_CONTACT,
	isValidSubcategory,
} = require('./i18n')

const LEGACY_PRICE_FIELDS = Object.freeze([
	'product',
	'he_name',
	'ru_name',
	'en_name',
	'he_description',
	'ru_description',
	'en_description',
	'tag',
])

const LEGACY_HOMEPAGE_FIELDS = Object.freeze([
	'he_description',
	'ru_description',
	'en_description',
	'contact_details',
	'tel',
	'tel_show',
])

const OUT_OF_STOCK_PATTERN = /out\s*of\s*stock|אזל|нет\s*в\s*наличии/i

const LEGACY_CATEGORY_TYPOS = new Map([['bevarage', 'beverage']])

function cleanStringLines(value) {
	if (!Array.isArray(value)) {
		return []
	}
	return value
		.filter((item) => typeof item === 'string')
		.map((item) => item.trim())
		.filter(Boolean)
}

function isLegacyOutOfStockPrice(rawPrice) {
	return typeof rawPrice === 'string' && OUT_OF_STOCK_PATTERN.test(rawPrice)
}

function normalizeCategoryTag(rawTag) {
	if (typeof rawTag !== 'string') {
		return { category: 'uncategorized', isLegacyCategory: true }
	}
	const trimmed = rawTag.trim().toLowerCase()
	if (CATEGORY_ID_SET.has(trimmed)) {
		return { category: trimmed, isLegacyCategory: false }
	}
	const mapped = LEGACY_CATEGORY_TYPOS.get(trimmed)
	if (mapped) {
		return { category: mapped, isLegacyCategory: true }
	}
	return { category: 'uncategorized', isLegacyCategory: true }
}

function parseRecommended(value) {
	if (typeof value === 'boolean') {
		return value
	}
	if (typeof value === 'string') {
		return value.trim().toLowerCase() === 'true'
	}
	return false
}

function extractTranslation(raw, lang) {
	const v2Block =
		raw &&
		raw.translations &&
		typeof raw.translations === 'object' &&
		raw.translations[lang] &&
		typeof raw.translations[lang] === 'object'
			? raw.translations[lang]
			: null

	const rawName =
		v2Block && typeof v2Block.name === 'string'
			? v2Block.name
			: typeof raw[`${lang}_name`] === 'string'
				? raw[`${lang}_name`]
				: ''

	const rawDesc =
		v2Block && Array.isArray(v2Block.description)
			? v2Block.description
			: Array.isArray(raw[`${lang}_description`])
				? raw[`${lang}_description`]
				: []

	return {
		name: rawName.trim(),
		description: cleanStringLines(rawDesc),
	}
}

function normalizePriceDoc(raw) {
	if (!raw || typeof raw !== 'object') {
		return {
			id: '',
			_id: '',
			category: 'uncategorized',
			subcategory: '',
			isLegacyCategory: true,
			price: '',
			available: false,
			recommended: false,
			sortOrder: 0,
			translations: {
				he: { name: '', description: [] },
				en: { name: '', description: [] },
				ru: { name: '', description: [] },
			},
			schemaVersion: 1,
			createdAt: null,
			updatedAt: null,
		}
	}

	const id = raw._id ? String(raw._id) : raw.id ? String(raw.id) : ''
	const rawTag =
		typeof raw.category === 'string' && raw.category.trim()
			? raw.category
			: raw.tag
	const { category, isLegacyCategory } = normalizeCategoryTag(rawTag)
	const rawSub =
		typeof raw.subcategory === 'string'
			? raw.subcategory.trim().toLowerCase()
			: ''
	const subcategory = isValidSubcategory(category, rawSub) ? rawSub : ''

	const rawPrice =
		typeof raw.price === 'string'
			? raw.price.trim()
			: typeof raw.price === 'number' && Number.isFinite(raw.price)
				? String(raw.price)
				: ''

	const legacyOos = isLegacyOutOfStockPrice(rawPrice)
	const available =
		typeof raw.available === 'boolean' ? raw.available && !legacyOos : !legacyOos
	const price = legacyOos ? '' : rawPrice
	const recommended = parseRecommended(raw.recommended)

	const numericSort = Number(raw.sortOrder)
	const sortOrder = Number.isFinite(numericSort) ? Math.trunc(numericSort) : 0

	const translations = {
		he: extractTranslation(raw, 'he'),
		en: extractTranslation(raw, 'en'),
		ru: extractTranslation(raw, 'ru'),
	}

	return {
		id,
		_id: id,
		category,
		subcategory,
		isLegacyCategory,
		price,
		available,
		recommended,
		sortOrder,
		translations,
		schemaVersion: raw.schemaVersion === 2 ? 2 : 1,
		createdAt: raw.createdAt || null,
		updatedAt: raw.updatedAt || null,
	}
}

function normalizeHomepageDoc(raw) {
	if (!raw || typeof raw !== 'object') {
		return {
			id: '',
			_id: '',
			announcements: { he: [], en: [], ru: [] },
			contact: {
				tel: DEFAULT_CONTACT.tel,
				telDisplay: DEFAULT_CONTACT.telDisplay,
				hours: [],
				details: [],
			},
			schemaVersion: 2,
			createdAt: null,
			updatedAt: null,
		}
	}

	const id = raw._id ? String(raw._id) : raw.id ? String(raw.id) : ''
	const ann =
		raw.announcements && typeof raw.announcements === 'object'
			? raw.announcements
			: null
	const contactRaw =
		raw.contact && typeof raw.contact === 'object' ? raw.contact : null

	const announcements = {
		he: cleanStringLines(ann && Array.isArray(ann.he) ? ann.he : raw.he_description),
		en: cleanStringLines(ann && Array.isArray(ann.en) ? ann.en : raw.en_description),
		ru: cleanStringLines(ann && Array.isArray(ann.ru) ? ann.ru : raw.ru_description),
	}

	const rawTel =
		contactRaw && typeof contactRaw.tel === 'string'
			? contactRaw.tel.trim()
			: typeof raw.tel === 'string'
				? raw.tel.trim()
				: ''

	const rawTelDisplay =
		contactRaw && typeof contactRaw.telDisplay === 'string'
			? contactRaw.telDisplay.trim()
			: typeof raw.tel_show === 'string'
				? raw.tel_show.trim()
				: ''

	const hours = cleanStringLines(
		contactRaw && Array.isArray(contactRaw.hours)
			? contactRaw.hours
			: raw.contact_hours
	)

	const details = cleanStringLines(
		contactRaw && Array.isArray(contactRaw.details)
			? contactRaw.details
			: raw.contact_details
	)

	return {
		id,
		_id: id,
		announcements,
		contact: {
			tel: rawTel || DEFAULT_CONTACT.tel,
			telDisplay: rawTelDisplay || rawTel || DEFAULT_CONTACT.telDisplay,
			hours,
			details,
		},
		schemaVersion: raw.schemaVersion === 2 ? 2 : 1,
		createdAt: raw.createdAt || null,
		updatedAt: raw.updatedAt || null,
	}
}

function collectLegacyUnset(raw, allowlist) {
	const unset = {}
	for (const key of allowlist) {
		if (Object.prototype.hasOwnProperty.call(raw, key)) {
			unset[key] = ''
		}
	}
	return unset
}

function buildPriceMigrationOp(raw) {
	if (!raw || typeof raw !== 'object') {
		return null
	}
	const unset = collectLegacyUnset(raw, LEGACY_PRICE_FIELDS)
	const hasLegacyFields = Object.keys(unset).length > 0
	const normalized = normalizePriceDoc(raw)

	const isAlreadyCleanV2 =
		raw.schemaVersion === 2 &&
		!hasLegacyFields &&
		CATEGORY_ID_SET.has(raw.category) &&
		typeof raw.available === 'boolean' &&
		typeof raw.recommended === 'boolean' &&
		typeof raw.sortOrder === 'number' &&
		raw.translations &&
		typeof raw.translations === 'object' &&
		raw.translations.he &&
		typeof raw.translations.he.name === 'string' &&
		!isLegacyOutOfStockPrice(raw.price)

	if (isAlreadyCleanV2) {
		return null
	}

	const op = {
		$set: {
			category: normalized.category,
			subcategory: normalized.subcategory,
			price: normalized.price,
			available: normalized.available,
			recommended: normalized.recommended,
			sortOrder: normalized.sortOrder,
			translations: normalized.translations,
			schemaVersion: 2,
		},
	}

	if (hasLegacyFields) {
		op.$unset = unset
	}

	return op
}

function buildHomepageMigrationOp(raw) {
	if (!raw || typeof raw !== 'object') {
		return null
	}
	const unset = collectLegacyUnset(raw, LEGACY_HOMEPAGE_FIELDS)
	const hasLegacyFields = Object.keys(unset).length > 0
	const normalized = normalizeHomepageDoc(raw)

	const isAlreadyCleanV2 =
		raw.schemaVersion === 2 &&
		!hasLegacyFields &&
		raw.announcements &&
		typeof raw.announcements === 'object' &&
		raw.contact &&
		typeof raw.contact === 'object'

	if (isAlreadyCleanV2) {
		return null
	}

	const op = {
		$set: {
			announcements: normalized.announcements,
			contact: normalized.contact,
			schemaVersion: 2,
		},
	}

	if (hasLegacyFields) {
		op.$unset = unset
	}

	return op
}

module.exports = {
	LEGACY_PRICE_FIELDS,
	LEGACY_HOMEPAGE_FIELDS,
	OUT_OF_STOCK_PATTERN,
	isLegacyOutOfStockPrice,
	normalizeCategoryTag,
	normalizePriceDoc,
	normalizeHomepageDoc,
	buildPriceMigrationOp,
	buildHomepageMigrationOp,
}
