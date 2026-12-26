const crypto = require('crypto')

const CSRF_COOKIE_NAME = '_csrf'
const CSRF_DOMAIN = 'gambrinus:csrf:v1'
const HEX_64_REGEX = /^[a-f0-9]{64}$/

function deriveCsrfKey(jwtSecret) {
	return crypto.createHmac('sha256', String(jwtSecret)).update(CSRF_DOMAIN).digest()
}

function getSessionBinding(user) {
	if (user && user.id) {
		const version = Number.isInteger(user.tokenVersion) ? user.tokenVersion : 0
		return `${String(user.id)}:${version}`
	}
	return 'anon'
}

function signCsrfNonce(jwtSecret, nonce, sessionBinding = 'anon') {
	const key = deriveCsrfKey(jwtSecret)
	return crypto
		.createHmac('sha256', key)
		.update(`${nonce}:${sessionBinding}`)
		.digest('hex')
}

function generateCsrfToken(jwtSecret, sessionBinding = 'anon') {
	const nonce = crypto.randomBytes(32).toString('hex')
	const signature = signCsrfNonce(jwtSecret, nonce, sessionBinding)
	return `${nonce}.${signature}`
}

function verifyCsrfToken(
	jwtSecret,
	cookieToken,
	bodyToken,
	sessionBinding = 'anon'
) {
	if (typeof cookieToken !== 'string' || typeof bodyToken !== 'string') {
		return false
	}
	if (
		cookieToken.length === 0 ||
		bodyToken.length === 0 ||
		cookieToken.length > 256 ||
		bodyToken.length > 256
	) {
		return false
	}

	const bufCookie = Buffer.from(cookieToken, 'utf8')
	const bufBody = Buffer.from(bodyToken, 'utf8')
	if (bufCookie.length !== bufBody.length) {
		return false
	}
	if (!crypto.timingSafeEqual(bufCookie, bufBody)) {
		return false
	}

	const parts = cookieToken.split('.')
	if (parts.length !== 2) {
		return false
	}
	const [nonce, signature] = parts
	if (!HEX_64_REGEX.test(nonce) || !HEX_64_REGEX.test(signature)) {
		return false
	}

	const expectedSignature = signCsrfNonce(jwtSecret, nonce, sessionBinding)
	const bufSig = Buffer.from(signature, 'utf8')
	const bufExpected = Buffer.from(expectedSignature, 'utf8')
	if (bufSig.length !== bufExpected.length) {
		return false
	}
	return crypto.timingSafeEqual(bufSig, bufExpected)
}

function getCsrfCookieOptions(isProd) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: Boolean(isProd),
	}
}

function rotateCsrfCookie(res, jwtSecret, user, isProd) {
	const binding = getSessionBinding(user)
	const token = generateCsrfToken(jwtSecret, binding)
	res.cookie(CSRF_COOKIE_NAME, token, getCsrfCookieOptions(isProd))
	res.locals.csrfToken = token
	return token
}

function createCsrfMiddleware({ jwtSecret, isProd = false }) {
	function attachCsrfToken(req, res, next) {
		const binding = getSessionBinding(res.locals.loggedInUser)
		const existing = req.cookies && req.cookies[CSRF_COOKIE_NAME]
		if (
			typeof existing === 'string' &&
			verifyCsrfToken(jwtSecret, existing, existing, binding)
		) {
			res.locals.csrfToken = existing
		} else {
			rotateCsrfCookie(res, jwtSecret, res.locals.loggedInUser, isProd)
		}
		next()
	}

	function verifyCsrf(req, res, next) {
		const binding = getSessionBinding(res.locals.loggedInUser)
		const cookieToken = req.cookies && req.cookies[CSRF_COOKIE_NAME]
		const bodyToken = req.body && req.body._csrf

		if (!verifyCsrfToken(jwtSecret, cookieToken, bodyToken, binding)) {
			return res.status(403).render('error', {
				status: 403,
				title: 'Forbidden',
				message:
					'Invalid or expired security token. Please refresh the page and try again.',
				backHref: res.locals.loggedInUser ? '/admin' : '/login',
			})
		}
		return next()
	}

	function rotateCsrf(req, res, user) {
		return rotateCsrfCookie(res, jwtSecret, user, isProd)
	}

	return {
		attachCsrfToken,
		verifyCsrf,
		rotateCsrf,
	}
}

module.exports = {
	CSRF_COOKIE_NAME,
	deriveCsrfKey,
	getSessionBinding,
	generateCsrfToken,
	verifyCsrfToken,
	getCsrfCookieOptions,
	rotateCsrfCookie,
	createCsrfMiddleware,
}
