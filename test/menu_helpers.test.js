const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const {
	isOutOfStock,
	formatPrice,
	cleanDescriptionLines,
	isQuotedCocktailTitle,
	getItemName,
	getItemDescriptions,
	compareItems,
	groupItemsByCategory,
	computeMenuStats,
	deriveTelShow,
} = require('../src/lib/menu_helpers')
const { UI, CATEGORY_IDS, resolveLang } = require('../src/lib/i18n')

describe('menu_helpers.isOutOfStock & formatPrice', () => {
	it('detects out-of-stock items via available: false or legacy price text', () => {
		assert.equal(isOutOfStock({ available: false, price: '85' }), true)
		assert.equal(isOutOfStock({ available: true, price: 'out of stock' }), true)
		assert.equal(isOutOfStock({ available: true, price: 'Out Of Stock' }), true)
		assert.equal(isOutOfStock({ available: true, price: 'אזל מהמלאי' }), true)
		assert.equal(isOutOfStock({ available: true, price: 'Нет в наличии' }), true)
		assert.equal(isOutOfStock({ available: true, price: '100/170' }), false)
		assert.equal(isOutOfStock(null), false)
	})

	it('formats single and dual prices, normalizes existing ₪, and never appends ₪ when out of stock', () => {
		assert.equal(formatPrice({ available: true, price: '50' }), '50₪')
		assert.equal(formatPrice({ available: true, price: '100/170' }), '100/170₪')
		assert.equal(formatPrice({ available: true, price: ' 25/30 ₪ ' }), '25/30₪')
		assert.equal(formatPrice({ available: true, price: '42₪' }), '42₪')
		assert.equal(formatPrice('65'), '65₪')

		assert.equal(formatPrice({ available: false, price: '100/170' }), '')
		assert.equal(formatPrice({ available: true, price: 'out of stock' }), '')
		assert.equal(formatPrice('out of stock'), '')
		assert.equal(formatPrice('אזל'), '')
		assert.equal(formatPrice({ available: true, price: '   ' }), '')
		assert.equal(formatPrice(null), '')
	})
})

describe('menu_helpers.cleanDescriptionLines & isQuotedCocktailTitle', () => {
	it('trims and removes empty/non-string description lines', () => {
		assert.deepEqual(
			cleanDescriptionLines(['  Line 1 ', '', '   ', null, 42, 'Line 2']),
			['Line 1', 'Line 2']
		)
		assert.deepEqual(cleanDescriptionLines(null), [])
		assert.deepEqual(cleanDescriptionLines('not-array'), [])
	})

	it('identifies quoted cocktail titles in ASCII, Hebrew gershayim, curly, and guillemet quotes', () => {
		assert.equal(isQuotedCocktailTitle('"Rhapsody"'), true)
		assert.equal(isQuotedCocktailTitle('״רפסודיה״'), true)
		assert.equal(isQuotedCocktailTitle('“Mojito”'), true)
		assert.equal(isQuotedCocktailTitle('«Негрони»'), true)

		assert.equal(isQuotedCocktailTitle('Vodka, passionfruit, lime'), false)
		assert.equal(isQuotedCocktailTitle('"Unclosed'), false)
		assert.equal(isQuotedCocktailTitle('""'), false)
		assert.equal(isQuotedCocktailTitle(null), false)
	})
})

describe('menu_helpers.getItemName & getItemDescriptions', () => {
	it('falls back target -> he -> en -> ru and safely handles invalid/prototype lang inputs', () => {
		const item = {
			translations: {
				he: { name: 'שניצל', description: ['פריך', '  '] },
				en: { name: '', description: ['Crispy'] },
				ru: { name: 'Шницель', description: [] },
			},
		}

		assert.equal(getItemName(item, 'ru'), 'Шницель')
		assert.equal(getItemName(item, 'en'), 'שניצל')
		assert.equal(getItemName(item, 'constructor'), 'שניצל')
		assert.equal(getItemName(item, '__proto__'), 'שניצל')

		const enOnly = {
			translations: {
				he: { name: '', description: [] },
				en: { name: 'Steak', description: [] },
				ru: { name: '', description: [] },
			},
		}
		assert.equal(getItemName(enOnly, 'ru'), 'Steak')
		assert.equal(getItemName(null, 'he'), '')

		assert.deepEqual(getItemDescriptions(item, 'he'), ['פריך'])
		assert.deepEqual(getItemDescriptions(item, 'en'), ['Crispy'])
		assert.deepEqual(getItemDescriptions(null, 'en'), [])
	})
})

describe('menu_helpers.deriveTelShow', () => {
	it('formats Israeli +972 landline and mobile numbers cleanly (including trunk-zero and unhyphenated variants)', () => {
		assert.equal(deriveTelShow('+97288655719'), '08-8655719')
		assert.equal(deriveTelShow('+972 (08) 865-5719'), '08-8655719')
		assert.equal(deriveTelShow('+972-8-8655719'), '08-8655719')
		assert.equal(deriveTelShow('+972 8 8655719'), '08-8655719')
		assert.equal(deriveTelShow('+972-050-123-4567'), '050-1234567')
		assert.equal(deriveTelShow('+972-50-1234567'), '050-1234567')
		assert.equal(deriveTelShow('972501234567'), '050-1234567')
		assert.equal(deriveTelShow('08-8655719'), '08-8655719')
		assert.equal(deriveTelShow('   '), '')
		assert.equal(deriveTelShow(null), '')
	})
})

describe('menu_helpers.groupItemsByCategory & computeMenuStats', () => {
	const sampleItems = [
		{
			id: '1',
			category: 'meat',
			price: '120',
			available: true,
			recommended: true,
			sortOrder: 20,
			createdAt: '2026-01-01T10:00:00.000Z',
		},
		{
			id: '2',
			category: 'meat',
			price: '95',
			available: false,
			recommended: false,
			sortOrder: 5,
			createdAt: '2026-01-02T10:00:00.000Z',
		},
		{
			id: '3',
			category: 'meat',
			price: '110',
			available: true,
			recommended: false,
			sortOrder: 5,
			createdAt: '2026-01-01T08:00:00.000Z',
		},
		{
			id: '4',
			category: 'starters',
			price: '42',
			available: true,
			recommended: true,
			sortOrder: 0,
		},
		{
			id: '5',
			category: 'uncategorized',
			price: 'out of stock',
			available: true,
			recommended: false,
			sortOrder: 0,
		},
	]

	it('groups items in canonical category order and sorts ascending by sortOrder then createdAt', () => {
		const groups = groupItemsByCategory(sampleItems)
		assert.deepEqual(
			groups.map((g) => g.id),
			CATEGORY_IDS
		)

		const meatGroup = groups.find((g) => g.id === 'meat')
		assert.deepEqual(
			meatGroup.items.map((item) => item.id),
			['3', '2', '1']
		)

		const startersGroup = groups.find((g) => g.id === 'starters')
		assert.deepEqual(
			startersGroup.items.map((item) => item.id),
			['4']
		)

		assert.ok(compareItems(sampleItems[2], sampleItems[1]) < 0)
		assert.ok(compareItems(sampleItems[1], sampleItems[0]) < 0)
	})

	it('separates sub-grouped items in canonical SUBCATEGORIES order from standaloneItems', () => {
		const mixed = [
			{
				id: 'c1',
				category: 'cocktails',
				subcategory: 'rum',
				price: '50',
				available: true,
				recommended: true,
				sortOrder: 1,
			},
			{
				id: 'c2',
				category: 'cocktails',
				subcategory: 'vodka',
				price: '50',
				available: true,
				recommended: false,
				sortOrder: 1,
			},
			{
				id: 'd1',
				category: 'desserts',
				subcategory: 'cakes',
				price: '50',
				available: true,
				recommended: false,
				sortOrder: 2,
			},
			{
				id: 'd2',
				category: 'desserts',
				subcategory: 'cakes',
				price: '50',
				available: true,
				recommended: true,
				sortOrder: 1,
			},
			{
				id: 'd3',
				category: 'desserts',
				subcategory: '',
				price: '25',
				available: true,
				recommended: false,
				sortOrder: 3,
			},
		]

		const groups = groupItemsByCategory(mixed)
		const cocktails = groups.find((g) => g.id === 'cocktails')
		assert.deepEqual(
			cocktails.subgroups.map((sg) => sg.id),
			['vodka', 'rum']
		)
		assert.equal(cocktails.standaloneItems.length, 0)

		const desserts = groups.find((g) => g.id === 'desserts')
		assert.deepEqual(
			desserts.subgroups.map((sg) => sg.id),
			['cakes']
		)
		assert.deepEqual(
			desserts.subgroups[0].items.map((it) => it.id),
			['d2', 'd1']
		)
		assert.deepEqual(
			desserts.standaloneItems.map((it) => it.id),
			['d3']
		)
	})

	it('computes accurate total, recommended, outOfStock, available, and per-category stats', () => {
		const stats = computeMenuStats(sampleItems)
		assert.equal(stats.total, 5)
		assert.equal(stats.recommended, 2)
		assert.equal(stats.outOfStock, 2)
		assert.equal(stats.available, 3)
		assert.equal(stats.byCategory.meat, 3)
		assert.equal(stats.byCategory.starters, 1)
		assert.equal(stats.byCategory.fish, 0)
		assert.equal(stats.byCategory.uncategorized, 1)

		const cleanStats = computeMenuStats(sampleItems.slice(0, 4))
		assert.equal('uncategorized' in cleanStats.byCategory, false)
	})
})

describe('i18n universal Recommended copy and prototype safety', () => {
	it('uses universal Recommended labels across HE/EN/RU with zero Chef Recommended strings', () => {
		assert.equal(UI.he.recBadge, 'מומלץ')
		assert.equal(UI.he.recFilter, 'מומלצים')
		assert.equal(UI.en.recBadge, 'Recommended')
		assert.equal(UI.en.recFilter, 'Recommended')
		assert.equal(UI.ru.recBadge, 'Рекомендуем')
		assert.equal(UI.ru.recFilter, 'Рекомендуем')

		const serialized = JSON.stringify(UI)
		assert.equal(serialized.includes('מומלץ השף'), false)
		assert.equal(/chef\s+recommended/i.test(serialized), false)
	})

	it('whitelists languages safely and uses null-prototype UI map', () => {
		assert.equal(Object.getPrototypeOf(UI), null)
		assert.equal(UI.constructor, undefined)
		assert.equal(resolveLang('he'), 'he')
		assert.equal(resolveLang('EN'), 'en')
		assert.equal(resolveLang(' ru '), 'ru')
		assert.equal(resolveLang('constructor'), 'he')
		assert.equal(resolveLang('__proto__'), 'he')
		assert.equal(resolveLang('fr', 'en'), 'en')
	})
})
