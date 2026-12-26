const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const {
	LIMITS,
	isValidObjectId,
	sanitizeTelHref,
	toStringArray,
	parseBooleanField,
	validateLoginInput,
	validateDishInput,
	validateHomepageInput,
} = require('../src/lib/validation')
const { DEFAULT_CONTACT } = require('../src/lib/i18n')

describe('validation.isValidObjectId', () => {
	it('accepts strictly 24-character hex strings and rejects everything else', () => {
		assert.equal(isValidObjectId('507f1f77bcf86cd799439011'), true)
		assert.equal(isValidObjectId('ABCDEF0123456789abcdef01'), true)

		for (const bad of [
			'',
			'507f1f77bcf86cd79943901',
			'507f1f77bcf86cd7994390111',
			'507f1f77bcf86cd79943901g',
			' 507f1f77bcf86cd799439011 ',
			{ $ne: '' },
			123456789012345678901234,
			null,
			undefined,
		]) {
			assert.equal(isValidObjectId(bad), false)
		}
	})
})

describe('validation.sanitizeTelHref', () => {
	it('accepts valid phone numbers and strips formatting characters safely', () => {
		assert.equal(sanitizeTelHref('+972-8-8655719'), '+972-8-8655719')
		assert.equal(sanitizeTelHref('08-8655719'), '08-8655719')
		assert.equal(sanitizeTelHref(' +972 (08) 865-5719 '), '+97208865-5719')
	})

	it('blocks javascript:, data:, CRLF, quotes, empty, short, and oversized inputs', () => {
		for (const malicious of [
			'javascript:alert(1)',
			'data:text/html,<script>alert(1)</script>',
			'08-8655719\r\nX-Injected: 1',
			'08-8655719\nalert(1)',
			'08-8655719" onclick="alert(1)',
			'',
			'   ',
			'1234',
			`+${'1'.repeat(30)}`,
			null,
			{ $ne: '' },
		]) {
			assert.equal(
				sanitizeTelHref(malicious),
				DEFAULT_CONTACT.tel,
				`Expected "${String(malicious)}" to fall back to DEFAULT_CONTACT.tel`
			)
			assert.equal(sanitizeTelHref(malicious, ''), '')
		}
	})
})

describe('validation.validateLoginInput', () => {
	it('accepts valid string credentials', () => {
		const res = validateLoginInput({
			username: '  admin  ',
			password: 'correct-horse-battery',
		})
		assert.equal(res.ok, true)
		assert.deepEqual(res.value, {
			username: 'admin',
			password: 'correct-horse-battery',
		})
	})

	it('rejects NoSQL object/array injection payloads and oversized passwords (>128 chars or >72 UTF-8 bytes)', () => {
		const badBodies = [
			null,
			{},
			{ username: { $ne: '' }, password: 'secret' },
			{ username: 'admin', password: { $gt: '' } },
			{ username: ['admin'], password: 'secret' },
			{ username: 'admin', password: ['secret'] },
			{ username: '   ', password: 'secret' },
			{ username: 'a'.repeat(LIMITS.USERNAME_MAX + 1), password: 'secret' },
			{ username: 'admin', password: '' },
			{ username: 'admin', password: 'a'.repeat(LIMITS.PASSWORD_MAX_CHARS + 1) },
			{ username: 'admin', password: 'a'.repeat(LIMITS.PASSWORD_MAX_BYTES + 1) },
			// 37 Hebrew chars = 74 UTF-8 bytes (> 72 byte cap despite < 128 chars)
			{ username: 'admin', password: 'א'.repeat(37) },
		]

		for (const body of badBodies) {
			const res = validateLoginInput(body)
			assert.equal(res.ok, false)
			assert.equal(res.error, 'Invalid username or password. Please try again.')
		}

		// 36 Hebrew chars = exactly 72 UTF-8 bytes -> allowed
		const exact72Bytes = validateLoginInput({
			username: 'admin',
			password: 'א'.repeat(36),
		})
		assert.equal(exact72Bytes.ok, true)
	})
})

describe('validation.validateDishInput', () => {
	it('supports extended:false single-string and repeated-array descriptions and preserves price when unavailable', () => {
		const singleRes = validateDishInput({
			category: 'meat',
			price: '100/170',
			available: 'false',
			recommended: ['false', 'true'],
			sortOrder: '12',
			he_name: 'אנטריקוט',
			en_name: 'Entrecote',
			ru_name: 'Антрекот',
			he_description: '  300/500 גרם  ',
			en_description: ['300/500g', '  ', 'Grilled'],
			ru_description: 'На гриле',
		})

		assert.equal(singleRes.ok, true)
		assert.equal(singleRes.value.category, 'meat')
		assert.equal(singleRes.value.price, '100/170')
		assert.equal(singleRes.value.available, false)
		assert.equal(singleRes.value.recommended, true)
		assert.equal(singleRes.value.sortOrder, 12)
		assert.deepEqual(singleRes.value.translations, {
			he: { name: 'אנטריקוט', description: ['300/500 גרם'] },
			en: { name: 'Entrecote', description: ['300/500g', 'Grilled'] },
			ru: { name: 'Антрекот', description: ['На гриле'] },
		})
	})

	it('strips mass-assignment keys and never pollutes Object.prototype', () => {
		const payload = JSON.parse(
			JSON.stringify({
				category: 'starters',
				price: '45',
				he_name: 'פוקאצ׳ה',
				role: 'superadmin',
				tokenVersion: 999,
				schemaVersion: 1,
				_id: '507f1f77bcf86cd799439011',
				product_id: '507f1f77bcf86cd799439099',
			})
		)
		const withProto = JSON.parse(
			'{"category":"starters","price":"45","he_name":"פוקאצ׳ה","__proto__":{"polluted":true}}'
		)

		const res1 = validateDishInput(payload)
		assert.equal(res1.ok, true)
		assert.deepEqual(Object.keys(res1.value).sort(), [
			'available',
			'category',
			'price',
			'recommended',
			'schemaVersion',
			'sortOrder',
			'subcategory',
			'translations',
		])
		assert.equal(res1.value.schemaVersion, 2)
		assert.equal('role' in res1.value, false)
		assert.equal('tokenVersion' in res1.value, false)
		assert.equal('_id' in res1.value, false)

		const res2 = validateDishInput(withProto)
		assert.equal(res2.ok, true)
		assert.equal(({}).polluted, undefined)
	})

	it('validates subcategory against the selected category and clears it on flat categories', () => {
		const validCocktail = validateDishInput({
			category: 'cocktails',
			subcategory: 'vodka',
			price: '50',
			he_name: 'רפסודיה',
		})
		assert.equal(validCocktail.ok, true)
		assert.equal(validCocktail.value.subcategory, 'vodka')

		const validCake = validateDishInput({
			category: 'desserts',
			subcategory: 'cakes',
			price: '50',
			he_name: 'פאי קרם אגוזים',
		})
		assert.equal(validCake.ok, true)
		assert.equal(validCake.value.subcategory, 'cakes')

		const standaloneDessert = validateDishInput({
			category: 'desserts',
			subcategory: '',
			price: '25',
			he_name: 'גלידה בן & גריס',
		})
		assert.equal(standaloneDessert.ok, true)
		assert.equal(standaloneDessert.value.subcategory, '')

		const invalidSubForCocktails = validateDishInput({
			category: 'cocktails',
			subcategory: 'cakes',
			price: '50',
			he_name: 'רפסודיה',
		})
		assert.equal(invalidSubForCocktails.ok, false)

		const nonStringSub = validateDishInput({
			category: 'cocktails',
			subcategory: { $ne: '' },
			price: '50',
			he_name: 'רפסודיה',
		})
		assert.equal(nonStringSub.ok, false)

		const flatCategoryClearsSub = validateDishInput({
			category: 'meat',
			subcategory: 'vodka',
			price: '120',
			he_name: 'אנטריקוט',
		})
		assert.equal(flatCategoryClearsSub.ok, true)
		assert.equal(flatCategoryClearsSub.value.subcategory, '')
	})

	it('enforces field length/line caps, clamps sortOrder, and rejects NoSQL objects', () => {
		const clampedHigh = validateDishInput({
			category: 'fish',
			price: '95',
			he_name: 'דניס',
			sortOrder: '50000',
		})
		assert.equal(clampedHigh.ok, true)
		assert.equal(clampedHigh.value.sortOrder, LIMITS.SORT_ORDER_MAX)

		const clampedLow = validateDishInput({
			category: 'fish',
			price: '95',
			he_name: 'דניס',
			sortOrder: '-50000',
		})
		assert.equal(clampedLow.ok, true)
		assert.equal(clampedLow.value.sortOrder, LIMITS.SORT_ORDER_MIN)

		const tooLong = validateDishInput({
			category: 'bevarage',
			price: '1'.repeat(LIMITS.PRICE_MAX + 1),
			he_name: 'א'.repeat(LIMITS.NAME_MAX + 1),
			en_name: 'a'.repeat(LIMITS.NAME_MAX + 1),
			ru_name: 'я'.repeat(LIMITS.NAME_MAX + 1),
			he_description: Array.from(
				{ length: LIMITS.DISH_DESC_MAX_LINES + 1 },
				(_, i) => `line ${i}`
			),
			en_description: ['x'.repeat(LIMITS.DISH_DESC_MAX_LINE_LEN + 1)],
			sortOrder: 'not-a-number',
		})
		assert.equal(tooLong.ok, false)
		assert.ok(tooLong.errors.length >= 6)

		const injected = validateDishInput({
			category: { $ne: '' },
			price: { $gt: '' },
			he_name: { $ne: '' },
			he_description: [{ $ne: '' }],
		})
		assert.equal(injected.ok, false)
		assert.ok(injected.errors.length >= 4)
	})

	it('requires a valid non-OOS price when available, and allows blank price when out of stock', () => {
		const emptyInStock = validateDishInput({
			category: 'starters',
			price: '   ',
			available: 'true',
			he_name: 'סלט ירוק',
		})
		assert.equal(emptyInStock.ok, false)
		assert.ok(
			emptyInStock.errors.includes(
				'Please enter a valid price or mark the dish out of stock.'
			)
		)

		const missingPriceDefaultInStock = validateDishInput({
			category: 'starters',
			he_name: 'סלט ירוק',
		})
		assert.equal(missingPriceDefaultInStock.ok, false)
		assert.ok(
			missingPriceDefaultInStock.errors.includes(
				'Please enter a valid price or mark the dish out of stock.'
			)
		)

		for (const legacyOos of ['out of stock', 'אזל', 'אזל מהמלאי', 'Нет в наличии']) {
			const oosWhileAvailable = validateDishInput({
				category: 'meat',
				price: legacyOos,
				available: 'true',
				he_name: 'אנטריקוט',
			})
			assert.equal(oosWhileAvailable.ok, false)
			assert.ok(
				oosWhileAvailable.errors.some((msg) => /Available \(In Stock\) toggle/i.test(msg)),
				`Expected toggle guidance error for legacy OOS price "${legacyOos}"`
			)
		}

		const emptyOutOfStock = validateDishInput({
			category: 'starters',
			price: '',
			available: 'false',
			he_name: 'סלט ירוק',
		})
		assert.equal(emptyOutOfStock.ok, true)
		assert.equal(emptyOutOfStock.value.available, false)
		assert.equal(emptyOutOfStock.value.price, '')

		const legacyTextOutOfStock = validateDishInput({
			category: 'starters',
			price: 'out of stock',
			available: 'false',
			he_name: 'סלט ירוק',
		})
		assert.equal(legacyTextOutOfStock.ok, true)
		assert.equal(legacyTextOutOfStock.value.available, false)
		assert.equal(legacyTextOutOfStock.value.price, '')
	})
})

describe('validation.validateHomepageInput & helper parsers', () => {
	it('handles repeated string/array fields, trims whitespace, derives telDisplay, and strips unknown keys', () => {
		const res = validateHomepageInput({
			he_description: '  פתוחים במוצ״ש  ',
			en_description: ['Open Saturday night', '  '],
			ru_description: ['Открыты в субботу'],
			contact_hours: ['  Mon-Thu 17:15-23:00  ', 'Fri 14:30-23:00'],
			contact_details: ['  Ashdod  ', 'Reservations over 6 guests'],
			tel: ' +972-8-8655719 ',
			role: 'admin',
			schemaVersion: 1,
		})

		assert.equal(res.ok, true)
		assert.deepEqual(res.value, {
			announcements: {
				he: ['פתוחים במוצ״ש'],
				en: ['Open Saturday night'],
				ru: ['Открыты в субботу'],
			},
			contact: {
				tel: '+972-8-8655719',
				telDisplay: '08-8655719',
				hours: ['Mon-Thu 17:15-23:00', 'Fri 14:30-23:00'],
				details: ['Ashdod', 'Reservations over 6 guests'],
			},
			schemaVersion: 2,
		})
	})

	it('enforces announcement/contact bounds and rejects malicious tel values', () => {
		const bad = validateHomepageInput({
			he_description: Array.from(
				{ length: LIMITS.ANNOUNCEMENT_MAX_LINES + 1 },
				(_, i) => `ann ${i}`
			),
			en_description: ['e'.repeat(LIMITS.ANNOUNCEMENT_MAX_LINE_LEN + 1)],
			contact_details: Array.from(
				{ length: LIMITS.CONTACT_DETAIL_MAX_LINES + 1 },
				(_, i) => `detail ${i}`
			),
			tel: 'javascript:alert(1)',
			tel_show: '0'.repeat(LIMITS.TEL_DISPLAY_MAX + 1),
		})
		assert.equal(bad.ok, false)
		assert.ok(bad.errors.length >= 5)

		const badContactLen = validateHomepageInput({
			contact_details: ['c'.repeat(LIMITS.CONTACT_DETAIL_MAX_LINE_LEN + 1)],
			tel: { $ne: '' },
		})
		assert.equal(badContactLen.ok, false)
		assert.ok(badContactLen.errors.length >= 2)
	})

	it('toStringArray and parseBooleanField handle scalars, arrays, and invalid types', () => {
		assert.deepEqual(toStringArray(undefined), { ok: true, value: [] })
		assert.deepEqual(toStringArray('one'), { ok: true, value: ['one'] })
		assert.deepEqual(toStringArray(['a', 'b']), { ok: true, value: ['a', 'b'] })
		assert.deepEqual(toStringArray([{ $ne: '' }]), { ok: false, value: [] })
		assert.deepEqual(toStringArray({ $ne: '' }), { ok: false, value: [] })

		assert.equal(parseBooleanField(['false', 'true'], false), true)
		assert.equal(parseBooleanField(['true', 'false'], true), false)
		assert.equal(parseBooleanField('on', false), true)
		assert.equal(parseBooleanField('0', true), false)
		assert.equal(parseBooleanField(undefined, true), true)
	})
})
