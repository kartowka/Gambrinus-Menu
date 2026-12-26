const {
	CATEGORY_ID_SET,
	DEFAULT_CONTACT,
	getSubcategoriesForCategory,
	isValidSubcategory,
} = require('./i18n')
const { deriveTelShow } = require('./menu_helpers')
const { OUT_OF_STOCK_PATTERN } = require('./schema_normalizer')

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/
const SAFE_TEL_REGEX = /^[0-9+\- ()]{5,25}$/

const LIMITS = Object.freeze({
	USERNAME_MAX: 100,
	PASSWORD_MAX_CHARS: 128,
	PASSWORD_MAX_BYTES: 72,
	NAME_MAX: 160,
	PRICE_MAX: 40,
	DISH_DESC_MAX_LINES: 40,
	DISH_DESC_MAX_LINE_LEN: 400,
	ANNOUNCEMENT_MAX_LINES: 30,
	ANNOUNCEMENT_MAX_LINE_LEN: 500,
	CONTACT_DETAIL_MAX_LINES: 20,
	CONTACT_DETAIL_MAX_LINE_LEN: 300,
	TEL_DISPLAY_MAX: 40,
	SORT_ORDER_MIN: -9999,
	SORT_ORDER_MAX: 9999,
})

function isValidObjectId(id) {
	return typeof id === 'string' && OBJECT_ID_REGEX.test(id)
}

function sanitizeTelHref(value, fallback = DEFAULT_CONTACT.tel) {
	if (typeof value !== 'string') {
		return fallback
	}
	const trimmed = value.trim()
	if (!trimmed || !SAFE_TEL_REGEX.test(trimmed)) {
		return fallback
	}
	const cleaned = trimmed.replace(/[^0-9+-]/g, '')
	const digitCount = (cleaned.match(/\d/g) || []).length
	if (digitCount < 5 || cleaned.length > 25) {
		return fallback
	}
	return cleaned
}

function toStringArray(value) {
	if (value === undefined || value === null) {
		return { ok: true, value: [] }
	}
	if (typeof value === 'string') {
		return { ok: true, value: [value] }
	}
	if (Array.isArray(value)) {
		for (const item of value) {
			if (typeof item !== 'string') {
				return { ok: false, value: [] }
			}
		}
		return { ok: true, value }
	}
	return { ok: false, value: [] }
}

function parseBooleanField(value, defaultValue) {
	if (value === undefined || value === null) {
		return defaultValue
	}
	if (typeof value === 'boolean') {
		return value
	}
	if (Array.isArray(value)) {
		const stringEntries = value.filter((item) => typeof item === 'string')
		if (stringEntries.length === 0) {
			return defaultValue
		}
		return parseBooleanField(
			stringEntries[stringEntries.length - 1],
			defaultValue
		)
	}
	if (typeof value === 'string') {
		const normalized = value.trim().toLowerCase()
		if (
			normalized === 'true' ||
			normalized === '1' ||
			normalized === 'on' ||
			normalized === 'yes'
		) {
			return true
		}
		if (
			normalized === 'false' ||
			normalized === '0' ||
			normalized === 'off' ||
			normalized === 'no' ||
			normalized === ''
		) {
			return false
		}
	}
	return defaultValue
}

function validateLines(rawValue, label, maxLines, maxLineLen, errors) {
	const parsed = toStringArray(rawValue)
	if (!parsed.ok) {
		errors.push(`${label} must be text lines.`)
		return []
	}
	const cleaned = parsed.value.map((line) => line.trim()).filter(Boolean)
	if (cleaned.length > maxLines) {
		errors.push(`${label} cannot exceed ${maxLines} lines.`)
	}
	for (const line of cleaned) {
		if (line.length > maxLineLen) {
			errors.push(
				`Each line in ${label} must be at most ${maxLineLen} characters.`
			)
			break
		}
	}
	return cleaned.slice(0, maxLines)
}

function validateLoginInput(body) {
	if (!body || typeof body !== 'object') {
		return {
			ok: false,
			error: 'Invalid username or password. Please try again.',
		}
	}
	if (typeof body.username !== 'string' || typeof body.password !== 'string') {
		return {
			ok: false,
			error: 'Invalid username or password. Please try again.',
		}
	}
	const username = body.username.trim()
	const password = body.password

	if (!username || username.length > LIMITS.USERNAME_MAX) {
		return {
			ok: false,
			error: 'Invalid username or password. Please try again.',
		}
	}
	if (
		!password ||
		password.length > LIMITS.PASSWORD_MAX_CHARS ||
		Buffer.byteLength(password, 'utf8') > LIMITS.PASSWORD_MAX_BYTES
	) {
		return {
			ok: false,
			error: 'Invalid username or password. Please try again.',
		}
	}

	return {
		ok: true,
		value: {
			username,
			password,
		},
	}
}

function validateDishInput(body) {
	const errors = []
	const safeBody = body && typeof body === 'object' ? body : {}

	const rawCategory =
		safeBody.category !== undefined ? safeBody.category : safeBody.tag
	let category = ''
	if (typeof rawCategory !== 'string') {
		errors.push('Category is required.')
	} else {
		category = rawCategory.trim().toLowerCase()
		if (!CATEGORY_ID_SET.has(category)) {
			errors.push('Please select a valid menu category.')
		}
	}

	let subcategory = ''
	if (
		safeBody.subcategory !== undefined &&
		safeBody.subcategory !== null &&
		safeBody.subcategory !== ''
	) {
		if (typeof safeBody.subcategory !== 'string') {
			errors.push('Sub-group must be a valid text selection.')
		} else {
			const trimmedSub = safeBody.subcategory.trim().toLowerCase()
			if (trimmedSub) {
				if (isValidSubcategory(category, trimmedSub)) {
					subcategory = trimmedSub
				} else if (getSubcategoriesForCategory(category).length > 0) {
					errors.push('Please select a valid sub-group for this category.')
				}
			}
		}
	}

	const available = parseBooleanField(safeBody.available, true)
	const recommended = parseBooleanField(safeBody.recommended, false)

	let price = ''
	let priceTypeError = false
	if (safeBody.price !== undefined && safeBody.price !== null) {
		if (typeof safeBody.price !== 'string') {
			priceTypeError = true
			errors.push('Price must be a text value.')
		} else {
			price = safeBody.price.trim()
			if (price.length > LIMITS.PRICE_MAX) {
				errors.push(`Price must be at most ${LIMITS.PRICE_MAX} characters.`)
			}
		}
	}

	if (!priceTypeError) {
		if (available) {
			if (!price) {
				errors.push(
					'Please enter a valid price or mark the dish out of stock.'
				)
			} else if (OUT_OF_STOCK_PATTERN.test(price)) {
				errors.push(
					'Use the Available (In Stock) toggle instead of typing out-of-stock text in Price.'
				)
			}
		} else if (OUT_OF_STOCK_PATTERN.test(price)) {
			price = ''
		}
	}

	let sortOrder = 0
	if (
		safeBody.sortOrder !== undefined &&
		safeBody.sortOrder !== null &&
		safeBody.sortOrder !== ''
	) {
		if (
			typeof safeBody.sortOrder !== 'string' &&
			typeof safeBody.sortOrder !== 'number'
		) {
			errors.push('Display order must be a whole number.')
		} else {
			const parsedSort = Number(String(safeBody.sortOrder).trim())
			if (!Number.isFinite(parsedSort)) {
				errors.push('Display order must be a whole number.')
			} else {
				sortOrder = Math.max(
					LIMITS.SORT_ORDER_MIN,
					Math.min(LIMITS.SORT_ORDER_MAX, Math.trunc(parsedSort))
				)
			}
		}
	}

	let heName = ''
	if (typeof safeBody.he_name !== 'string') {
		errors.push('Hebrew dish name is required.')
	} else {
		heName = safeBody.he_name.trim()
		if (!heName) {
			errors.push('Hebrew dish name is required.')
		} else if (heName.length > LIMITS.NAME_MAX) {
			errors.push(
				`Hebrew dish name must be at most ${LIMITS.NAME_MAX} characters.`
			)
		}
	}

	let enName = ''
	if (safeBody.en_name !== undefined && safeBody.en_name !== null) {
		if (typeof safeBody.en_name !== 'string') {
			errors.push('English dish name must be text.')
		} else {
			enName = safeBody.en_name.trim()
			if (enName.length > LIMITS.NAME_MAX) {
				errors.push(
					`English dish name must be at most ${LIMITS.NAME_MAX} characters.`
				)
			}
		}
	}

	let ruName = ''
	if (safeBody.ru_name !== undefined && safeBody.ru_name !== null) {
		if (typeof safeBody.ru_name !== 'string') {
			errors.push('Russian dish name must be text.')
		} else {
			ruName = safeBody.ru_name.trim()
			if (ruName.length > LIMITS.NAME_MAX) {
				errors.push(
					`Russian dish name must be at most ${LIMITS.NAME_MAX} characters.`
				)
			}
		}
	}

	const heDescription = validateLines(
		safeBody.he_description,
		'Hebrew description',
		LIMITS.DISH_DESC_MAX_LINES,
		LIMITS.DISH_DESC_MAX_LINE_LEN,
		errors
	)
	const enDescription = validateLines(
		safeBody.en_description,
		'English description',
		LIMITS.DISH_DESC_MAX_LINES,
		LIMITS.DISH_DESC_MAX_LINE_LEN,
		errors
	)
	const ruDescription = validateLines(
		safeBody.ru_description,
		'Russian description',
		LIMITS.DISH_DESC_MAX_LINES,
		LIMITS.DISH_DESC_MAX_LINE_LEN,
		errors
	)

	return {
		ok: errors.length === 0,
		errors,
		value: {
			category,
			subcategory,
			price,
			available,
			recommended,
			sortOrder,
			translations: {
				he: { name: heName, description: heDescription },
				en: { name: enName, description: enDescription },
				ru: { name: ruName, description: ruDescription },
			},
			schemaVersion: 2,
		},
	}
}

function validateHomepageInput(body) {
	const errors = []
	const safeBody = body && typeof body === 'object' ? body : {}

	const heAnnouncements = validateLines(
		safeBody.he_description,
		'Hebrew announcements',
		LIMITS.ANNOUNCEMENT_MAX_LINES,
		LIMITS.ANNOUNCEMENT_MAX_LINE_LEN,
		errors
	)
	const enAnnouncements = validateLines(
		safeBody.en_description,
		'English announcements',
		LIMITS.ANNOUNCEMENT_MAX_LINES,
		LIMITS.ANNOUNCEMENT_MAX_LINE_LEN,
		errors
	)
	const ruAnnouncements = validateLines(
		safeBody.ru_description,
		'Russian announcements',
		LIMITS.ANNOUNCEMENT_MAX_LINES,
		LIMITS.ANNOUNCEMENT_MAX_LINE_LEN,
		errors
	)

	const hours = validateLines(
		safeBody.contact_hours,
		'Opening hours',
		LIMITS.CONTACT_DETAIL_MAX_LINES,
		LIMITS.CONTACT_DETAIL_MAX_LINE_LEN,
		errors
	)

	const details = validateLines(
		safeBody.contact_details,
		'Contact details',
		LIMITS.CONTACT_DETAIL_MAX_LINES,
		LIMITS.CONTACT_DETAIL_MAX_LINE_LEN,
		errors
	)

	let tel = ''
	if (safeBody.tel !== undefined && safeBody.tel !== null) {
		if (typeof safeBody.tel !== 'string') {
			errors.push('Phone dial number must be text.')
		} else {
			const trimmedTel = safeBody.tel.trim()
			if (trimmedTel) {
				const sanitized = sanitizeTelHref(trimmedTel, '')
				if (!sanitized) {
					errors.push(
						'Phone dial number must contain 5-25 digits, spaces, parentheses, "+" or "-".'
					)
				} else {
					tel = sanitized
				}
			}
		}
	}

	const rawTelShow =
		safeBody.tel_show !== undefined ? safeBody.tel_show : safeBody.telDisplay
	let telDisplay = ''
	if (rawTelShow !== undefined && rawTelShow !== null) {
		if (typeof rawTelShow !== 'string') {
			errors.push('Display phone number must be text.')
		} else {
			telDisplay = rawTelShow.trim()
			if (telDisplay.length > LIMITS.TEL_DISPLAY_MAX) {
				errors.push(
					`Display phone number must be at most ${LIMITS.TEL_DISPLAY_MAX} characters.`
				)
			}
		}
	}

	if (!telDisplay && tel) {
		telDisplay = deriveTelShow(tel)
	}

	return {
		ok: errors.length === 0,
		errors,
		value: {
			announcements: {
				he: heAnnouncements,
				en: enAnnouncements,
				ru: ruAnnouncements,
			},
			contact: {
				tel: tel || DEFAULT_CONTACT.tel,
				telDisplay: telDisplay || DEFAULT_CONTACT.telDisplay,
				hours,
				details,
			},
			schemaVersion: 2,
		},
	}
}

module.exports = {
	LIMITS,
	isValidObjectId,
	sanitizeTelHref,
	toStringArray,
	parseBooleanField,
	validateLoginInput,
	validateDishInput,
	validateHomepageInput,
}
