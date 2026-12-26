const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const {
	LEGACY_PRICE_FIELDS,
	LEGACY_HOMEPAGE_FIELDS,
	isLegacyOutOfStockPrice,
	normalizeCategoryTag,
	normalizePriceDoc,
	normalizeHomepageDoc,
	buildPriceMigrationOp,
	buildHomepageMigrationOp,
} = require('../src/lib/schema_normalizer')
const { DEFAULT_CONTACT } = require('../src/lib/i18n')

function applyMongoUpdateOp(doc, op) {
	const next = { ...doc, ...(op.$set || {}) }
	if (op.$unset) {
		for (const key of Object.keys(op.$unset)) {
			delete next[key]
		}
	}
	return next
}

describe('schema_normalizer.normalizeCategoryTag', () => {
	it('accepts canonical categories, maps legacy typo "bevarage", and flags unknown tags', () => {
		assert.deepEqual(normalizeCategoryTag('starters'), {
			category: 'starters',
			isLegacyCategory: false,
		})
		assert.deepEqual(normalizeCategoryTag('  SEAFOOD  '), {
			category: 'seafood',
			isLegacyCategory: false,
		})
		assert.deepEqual(normalizeCategoryTag('bevarage'), {
			category: 'beverage',
			isLegacyCategory: true,
		})
		assert.deepEqual(normalizeCategoryTag('BEVARAGE'), {
			category: 'beverage',
			isLegacyCategory: true,
		})
		assert.deepEqual(normalizeCategoryTag('mystery'), {
			category: 'uncategorized',
			isLegacyCategory: true,
		})
		assert.deepEqual(normalizeCategoryTag(null), {
			category: 'uncategorized',
			isLegacyCategory: true,
		})
	})
})

describe('schema_normalizer.normalizePriceDoc', () => {
	it('normalizes a legacy v1 document including bevarage typo and string recommended', () => {
		const rawV1 = {
			_id: '507f1f77bcf86cd799439011',
			product: 'goldstar',
			he_name: '  גולדסטאר מהחבית  ',
			en_name: '  Goldstar Draft ',
			ru_name: ' Голдстар ',
			he_description: ['  חצי ליטר  ', '   ', ''],
			en_description: ['Half liter', null, '  '],
			ru_description: ['0.5 л'],
			price: '36',
			tag: 'bevarage',
			recommended: 'true',
		}

		const normalized = normalizePriceDoc(rawV1)
		assert.equal(normalized.id, '507f1f77bcf86cd799439011')
		assert.equal(normalized._id, '507f1f77bcf86cd799439011')
		assert.equal(normalized.category, 'beverage')
		assert.equal(normalized.isLegacyCategory, true)
		assert.equal(normalized.price, '36')
		assert.equal(normalized.available, true)
		assert.equal(normalized.recommended, true)
		assert.equal(normalized.sortOrder, 0)
		assert.equal(normalized.schemaVersion, 1)
		assert.deepEqual(normalized.translations, {
			he: { name: 'גולדסטאר מהחבית', description: ['חצי ליטר'] },
			en: { name: 'Goldstar Draft', description: ['Half liter'] },
			ru: { name: 'Голдстар', description: ['0.5 л'] },
		})
	})

	it('maps legacy out-of-stock price strings to available: false and empty price', () => {
		for (const oosText of ['out of stock', 'Out Of Stock', 'אזל מהמלאי', 'Нет в наличии']) {
			assert.equal(isLegacyOutOfStockPrice(oosText), true)
			const normalized = normalizePriceDoc({
				_id: '507f1f77bcf86cd799439012',
				he_name: 'מנה',
				tag: 'fish',
				price: oosText,
				recommended: 'false',
			})
			assert.equal(normalized.available, false)
			assert.equal(normalized.price, '')
			assert.equal(normalized.recommended, false)
		}
	})

	it('passes through already-v2 unavailable docs while preserving numeric/dual price', () => {
		const rawV2 = {
			_id: '507f1f77bcf86cd799439013',
			category: 'meat',
			price: '100/170',
			available: false,
			recommended: true,
			sortOrder: 4,
			translations: {
				he: { name: 'אנטריקוט', description: ['300/500 גרם'] },
				en: { name: 'Entrecote', description: ['300/500g'] },
				ru: { name: 'Антрекот', description: ['300/500г'] },
			},
			schemaVersion: 2,
		}

		const normalized = normalizePriceDoc(rawV2)
		assert.equal(normalized.category, 'meat')
		assert.equal(normalized.isLegacyCategory, false)
		assert.equal(normalized.available, false)
		assert.equal(normalized.price, '100/170')
		assert.equal(normalized.recommended, true)
		assert.equal(normalized.sortOrder, 4)
		assert.equal(normalized.schemaVersion, 2)
		assert.deepEqual(normalized.translations, rawV2.translations)
	})

	it('handles null, empty, and corrupt v1 docs gracefully without throwing', () => {
		const fromNull = normalizePriceDoc(null)
		assert.equal(fromNull.category, 'uncategorized')
		assert.equal(fromNull.available, false)
		assert.equal(fromNull.isLegacyCategory, true)

		const corrupt = normalizePriceDoc({
			_id: '507f1f77bcf86cd799439014',
			tag: 42,
			price: NaN,
			recommended: { weird: true },
			sortOrder: 'not-a-number',
			he_name: 12345,
			he_description: 'not-an-array',
		})
		assert.equal(corrupt.category, 'uncategorized')
		assert.equal(corrupt.isLegacyCategory, true)
		assert.equal(corrupt.price, '')
		assert.equal(corrupt.available, true)
		assert.equal(corrupt.recommended, false)
		assert.equal(corrupt.sortOrder, 0)
		assert.deepEqual(corrupt.translations.he, { name: '', description: [] })
	})
})

describe('schema_normalizer.normalizeHomepageDoc', () => {
	it('normalizes a legacy v1 homepage document to v2 announcements and contact', () => {
		const rawV1 = {
			_id: '507f1f77bcf86cd799439021',
			he_description: [' פתוחים בחג ', ''],
			en_description: ['Open for the holiday'],
			ru_description: ['Открыты в праздник'],
			contact_details: [' שדרות בני ברית ', '   '],
			tel: ' +972-8-8655719 ',
			tel_show: ' 08-8655719 ',
		}

		const normalized = normalizeHomepageDoc(rawV1)
		assert.equal(normalized.id, '507f1f77bcf86cd799439021')
		assert.equal(normalized.schemaVersion, 1)
		assert.deepEqual(normalized.announcements, {
			he: ['פתוחים בחג'],
			en: ['Open for the holiday'],
			ru: ['Открыты в праздник'],
		})
		assert.deepEqual(normalized.contact, {
			tel: '+972-8-8655719',
			telDisplay: '08-8655719',
			hours: [],
			details: ['שדרות בני ברית'],
		})
	})

	it('returns safe Ashdod defaults when homepage document is null or empty', () => {
		const fromNull = normalizeHomepageDoc(null)
		assert.deepEqual(fromNull.announcements, { he: [], en: [], ru: [] })
		assert.equal(fromNull.contact.tel, DEFAULT_CONTACT.tel)
		assert.equal(fromNull.contact.telDisplay, DEFAULT_CONTACT.telDisplay)
		assert.deepEqual(fromNull.contact.hours, [])
		assert.deepEqual(fromNull.contact.details, [])

		const fromEmpty = normalizeHomepageDoc({})
		assert.equal(fromEmpty.contact.tel, DEFAULT_CONTACT.tel)
		assert.equal(fromEmpty.contact.telDisplay, DEFAULT_CONTACT.telDisplay)
	})

	it('preserves already-v2 homepage documents', () => {
		const rawV2 = {
			_id: '507f1f77bcf86cd799439022',
			announcements: {
				he: ['חדש בתפריט'],
				en: ['New on menu'],
				ru: ['Новинка в меню'],
			},
			contact: {
				tel: '+972-8-8655719',
				telDisplay: '08-8655719',
				hours: ['שני – חמישי: 17:15 – 23:00'],
				details: ['Ashdod'],
			},
			schemaVersion: 2,
		}

		const normalized = normalizeHomepageDoc(rawV2)
		assert.equal(normalized.schemaVersion, 2)
		assert.deepEqual(normalized.announcements, rawV2.announcements)
		assert.deepEqual(normalized.contact, rawV2.contact)
	})
})

describe('schema_normalizer migration op builders', () => {
	it('buildPriceMigrationOp produces allowlisted $set/$unset and is idempotent after applying', () => {
		const rawV1 = {
			_id: '507f1f77bcf86cd799439031',
			product: 'legacy-key',
			he_name: 'בירה',
			en_name: 'Beer',
			ru_name: 'Пиво',
			he_description: ['קרה'],
			en_description: ['Cold'],
			ru_description: ['Холодное'],
			price: '35',
			tag: 'bevarage',
			recommended: 'true',
			untouchedExtraField: 'preserve-me',
		}

		const op = buildPriceMigrationOp(rawV1)
		assert.ok(op)
		assert.equal(op.$set.schemaVersion, 2)
		assert.equal(op.$set.category, 'beverage')
		assert.equal(op.$set.recommended, true)
		assert.equal(op.$set.available, true)
		assert.ok(op.$unset)

		for (const unsetKey of Object.keys(op.$unset)) {
			assert.ok(
				LEGACY_PRICE_FIELDS.includes(unsetKey),
				`Unexpected non-allowlisted $unset key: ${unsetKey}`
			)
		}
		assert.equal('untouchedExtraField' in op.$unset, false)

		const migrated = applyMongoUpdateOp(rawV1, op)
		assert.equal(migrated.untouchedExtraField, 'preserve-me')
		assert.equal(buildPriceMigrationOp(migrated), null)
	})

	it('buildPriceMigrationOp returns null for clean v2 docs and strips only allowlisted leftover keys on hybrid docs', () => {
		const cleanV2 = {
			_id: '507f1f77bcf86cd799439032',
			category: 'starters',
			price: '48',
			available: true,
			recommended: false,
			sortOrder: 0,
			translations: {
				he: { name: 'פוקאצ׳ה', description: [] },
				en: { name: 'Focaccia', description: [] },
				ru: { name: 'Фокачча', description: [] },
			},
			schemaVersion: 2,
		}
		assert.equal(buildPriceMigrationOp(cleanV2), null)
		assert.equal(buildPriceMigrationOp(null), null)

		const hybrid = {
			...cleanV2,
			tag: 'starters',
			he_name: 'stale',
			customMeta: 'keep',
		}
		const op = buildPriceMigrationOp(hybrid)
		assert.ok(op)
		assert.deepEqual(Object.keys(op.$unset).sort(), ['he_name', 'tag'])
		assert.equal('customMeta' in op.$unset, false)
		assert.equal(buildPriceMigrationOp(applyMongoUpdateOp(hybrid, op)), null)
	})

	it('buildHomepageMigrationOp produces allowlisted $set/$unset, handles hybrid docs, and is idempotent', () => {
		const rawV1 = {
			_id: '507f1f77bcf86cd799439041',
			he_description: ['שורה 1'],
			en_description: ['Line 1'],
			ru_description: ['Строка 1'],
			contact_details: ['Ashdod'],
			tel: '+972-8-8655719',
			tel_show: '08-8655719',
			extraFlag: true,
		}

		const op = buildHomepageMigrationOp(rawV1)
		assert.ok(op)
		assert.equal(op.$set.schemaVersion, 2)
		assert.ok(op.$unset)
		for (const unsetKey of Object.keys(op.$unset)) {
			assert.ok(
				LEGACY_HOMEPAGE_FIELDS.includes(unsetKey),
				`Unexpected non-allowlisted homepage $unset key: ${unsetKey}`
			)
		}
		assert.equal('extraFlag' in op.$unset, false)

		const migrated = applyMongoUpdateOp(rawV1, op)
		assert.equal(migrated.extraFlag, true)
		assert.equal(buildHomepageMigrationOp(migrated), null)
		assert.equal(buildHomepageMigrationOp(null), null)

		const hybrid = {
			...migrated,
			tel_show: 'stale-display',
		}
		const hybridOp = buildHomepageMigrationOp(hybrid)
		assert.ok(hybridOp)
		assert.deepEqual(Object.keys(hybridOp.$unset), ['tel_show'])
		assert.equal(buildHomepageMigrationOp(applyMongoUpdateOp(hybrid, hybridOp)), null)
	})
})
