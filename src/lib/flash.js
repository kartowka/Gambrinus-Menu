const crypto = require('crypto')

const FLASH_COOKIE_NAME = '_flash'
const FLASH_DOMAIN = 'gambrinus:flash:v1'
const VALID_FLASH_TYPES = new Set(['success', 'error', 'info'])
const MAX_MESSAGE_LENGTH = 512
const MAX_COOKIE_LENGTH = 1024
const FLASH_TTL_MS = 60 * 1000

function deriveFlashKey(jwtSecret) {
	return crypto
		.createHmac('sha256', String(jwtSecret))
		.update(FLASH_DOMAIN)
		.digest()
}

function signFlashPayload(jwtSecret, payload) {
	if (!payload || typeof payload !== 'object') {
		throw new Error('Flash payload must be an object')
	}
	const { type, message } = payload
	if (!VALID_FLASH_TYPES.has(type)) {
		throw new Error('Invalid flash type')
	}
	if (typeof message !== 'string' || message.length > MAX_MESSAGE_LENGTH) {
		throw new Error(
			`Flash message must be a string up to ${MAX_MESSAGE_LENGTH} characters`
		)
	}

	const payloadB64 = Buffer.from(
		JSON.stringify({ type, message }),
		'utf8'
	).toString('base64url')
	const signatureB64 = crypto
		.createHmac('sha256', deriveFlashKey(jwtSecret))
		.update(payloadB64)
		.digest('base64url')

	const token = `${payloadB64}.${signatureB64}`
	if (Buffer.byteLength(token, 'utf8') > MAX_COOKIE_LENGTH) {
		throw new Error(`Flash cookie exceeds ${MAX_COOKIE_LENGTH} bytes`)
	}
	return token
}

function verifyFlashPayload(jwtSecret, token) {
	if (
		typeof token !== 'string' ||
		token.length === 0 ||
		Buffer.byteLength(token, 'utf8') > MAX_COOKIE_LENGTH
	) {
		return null
	}

	const parts = token.split('.')
	if (parts.length !== 2) {
		return null
	}
	const [payloadB64, signatureB64] = parts
	if (!payloadB64 || !signatureB64) {
		return null
	}

	const expectedSig = crypto
		.createHmac('sha256', deriveFlashKey(jwtSecret))
		.update(payloadB64)
		.digest('base64url')

	const bufSig = Buffer.from(signatureB64, 'utf8')
	const bufExpected = Buffer.from(expectedSig, 'utf8')
	if (bufSig.length !== bufExpected.length) {
		return null
	}
	if (!crypto.timingSafeEqual(bufSig, bufExpected)) {
		return null
	}

	let parsed
	try {
		parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
	} catch (_err) {
		return null
	}

	if (
		!parsed ||
		typeof parsed !== 'object' ||
		!VALID_FLASH_TYPES.has(parsed.type) ||
		typeof parsed.message !== 'string' ||
		parsed.message.length > MAX_MESSAGE_LENGTH
	) {
		return null
	}

	return {
		type: parsed.type,
		message: parsed.message,
	}
}

function getFlashCookieOptions(isProd) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: Boolean(isProd),
		maxAge: FLASH_TTL_MS,
	}
}

function getClearFlashCookieOptions(isProd) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: Boolean(isProd),
	}
}

function createFlashMiddleware({ jwtSecret, isProd = false }) {
	return function consumeFlashMiddleware(req, res, next) {
		res.locals.flash = null

		res.setFlash = function setFlash(type, message) {
			const signed = signFlashPayload(jwtSecret, { type, message })
			res.cookie(FLASH_COOKIE_NAME, signed, getFlashCookieOptions(isProd))
		}

		if (req.method === 'GET' && req.cookies && req.cookies[FLASH_COOKIE_NAME]) {
			const rawCookie = req.cookies[FLASH_COOKIE_NAME]
			res.locals.flash = verifyFlashPayload(jwtSecret, rawCookie)
			res.clearCookie(FLASH_COOKIE_NAME, getClearFlashCookieOptions(isProd))
		}

		next()
	}
}

module.exports = {
	FLASH_COOKIE_NAME,
	VALID_FLASH_TYPES,
	MAX_MESSAGE_LENGTH,
	MAX_COOKIE_LENGTH,
	FLASH_TTL_MS,
	deriveFlashKey,
	signFlashPayload,
	verifyFlashPayload,
	getFlashCookieOptions,
	getClearFlashCookieOptions,
	createFlashMiddleware,
}
