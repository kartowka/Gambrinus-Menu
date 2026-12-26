const { CATEGORIES, CATEGORY_IDS, resolveLang } = require('./i18n')
const {
	OUT_OF_STOCK_PATTERN,
	normalizeCategoryTag,
} = require('./schema_normalizer')

function isOutOfStock(item) {
	if (!item || typeof item !== 'object') {
		return false
	}
	if (item.available === false) {
		return true
	}
	if (typeof item.price === 'string' && OUT_OF_STOCK_PATTERN.test(item.price)) {
		return true
	}
	return false
}

function formatPrice(item) {
	if (!item) {
		return ''
	}
	if (typeof item === 'object' && isOutOfStock(item)) {
		return ''
	}
	const raw =
		typeof item === 'string'
			? item
			: typeof item.price === 'string'
				? item.price
				: ''
	if (OUT_OF_STOCK_PATTERN.test(raw)) {
		return ''
	}
	const cleaned = raw.replace(/₪/g, '').trim()
	if (!cleaned) {
		return ''
	}
	return `${cleaned}₪`
}

function cleanDescriptionLines(lines) {
	if (!Array.isArray(lines)) {
		return []
	}
	return lines
		.filter((line) => typeof line === 'string')
		.map((line) => line.trim())
		.filter(Boolean)
}

function isQuotedCocktailTitle(line) {
	if (typeof line !== 'string') {
		return false
	}
	const trimmed = line.trim()
	if (trimmed.length < 3) {
		return false
	}
	const pairs = [
		['"', '"'],
		['״', '״'],
		['“', '”'],
		['«', '»'],
	]
	return pairs.some(
		([open, close]) => trimmed.startsWith(open) && trimmed.endsWith(close)
	)
}

function getItemName(item, lang = 'he') {
	if (!item || typeof item !== 'object') {
		return ''
	}
	const safeLang = resolveLang(lang, 'he')
	const translations = item.translations || {}
	const candidates = [
		translations[safeLang] && translations[safeLang].name,
		translations.he && translations.he.name,
		translations.en && translations.en.name,
		translations.ru && translations.ru.name,
	]
	for (const candidate of candidates) {
		if (typeof candidate === 'string' && candidate.trim()) {
			return candidate.trim()
		}
	}
	return ''
}

function getItemDescriptions(item, lang = 'he') {
	if (!item || typeof item !== 'object') {
		return []
	}
	const safeLang = resolveLang(lang, 'he')
	const translations = item.translations || {}
	const block = translations[safeLang]
	if (!block || !Array.isArray(block.description)) {
		return []
	}
	return cleanDescriptionLines(block.description)
}

function compareItems(a, b) {
	const sortA = Number.isFinite(Number(a.sortOrder)) ? Number(a.sortOrder) : 0
	const sortB = Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : 0
	if (sortA !== sortB) {
		return sortA - sortB
	}
	const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
	const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
	if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
		return timeA - timeB
	}
	return 0
}

function groupItemsByCategory(items = []) {
	const buckets = new Map(CATEGORY_IDS.map((id) => [id, []]))
	for (const item of items) {
		if (!item || typeof item !== 'object') {
			continue
		}
		const bucket = buckets.get(item.category)
		if (bucket) {
			bucket.push(item)
		}
	}

	return CATEGORIES.map((cat) => {
		const list = buckets.get(cat.id) || []
		list.sort(compareItems)
		return {
			id: cat.id,
			labels: cat.labels,
			items: list,
		}
	})
}

function computeMenuStats(items = []) {
	const byCategory = {}
	for (const id of CATEGORY_IDS) {
		byCategory[id] = 0
	}

	let total = 0
	let recommended = 0
	let outOfStock = 0
	let uncategorized = 0

	for (const item of items) {
		if (!item || typeof item !== 'object') {
			continue
		}
		total += 1
		if (item.recommended === true) {
			recommended += 1
		}
		if (isOutOfStock(item)) {
			outOfStock += 1
		}
		if (Object.prototype.hasOwnProperty.call(byCategory, item.category)) {
			byCategory[item.category] += 1
		} else {
			uncategorized += 1
		}
	}

	if (uncategorized > 0) {
		byCategory.uncategorized = uncategorized
	}

	return {
		total,
		recommended,
		outOfStock,
		available: total - outOfStock,
		byCategory,
	}
}

function deriveTelShow(tel) {
	if (typeof tel !== 'string') {
		return ''
	}
	const trimmed = tel.trim()
	if (!trimmed) {
		return ''
	}
	const normalized = trimmed.replace(/[\s()]+/g, '-')
	const ilMatch = normalized.match(/^(?:\+?972)-?0?(\d{1,2})-?(\d{6,8})$/)
	if (ilMatch) {
		return `0${ilMatch[1]}-${ilMatch[2]}`
	}
	const digitsOnly = trimmed.replace(/\D/g, '')
	if (digitsOnly.startsWith('972') && digitsOnly.length >= 11 && digitsOnly.length <= 12) {
		const local = digitsOnly.slice(3)
		if (local.length === 8) {
			return `0${local[0]}-${local.slice(1)}`
		}
		if (local.length === 9) {
			return `0${local.slice(0, 2)}-${local.slice(2)}`
		}
		return `0${local}`
	}
	return trimmed
}

module.exports = {
	isOutOfStock,
	formatPrice,
	normalizeCategoryTag,
	cleanDescriptionLines,
	isQuotedCocktailTitle,
	getItemName,
	getItemDescriptions,
	groupItemsByCategory,
	computeMenuStats,
	deriveTelShow,
}
