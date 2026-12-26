const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { can } = require('../roles/roles')
const asyncHandler = require('../lib/async_handler')
const { isValidObjectId } = require('../lib/validation')

const AUTH_COOKIE_NAME = 'x-access-token'
const AUTH_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000
const DUMMY_BCRYPT_HASH =
	'$2a$10$YcAzCCTHXo57i1MT5YIiYuRqAfbTh87l1Sgk/9IrlXW4AxAdjmqJi'

async function hashPassword(password) {
	return bcrypt.hash(password, 10)
}

async function verifyPasswordConstantTime(plainPassword, user) {
	const targetHash =
		user && typeof user.password === 'string' && user.password
			? user.password
			: DUMMY_BCRYPT_HASH
	const matched = await bcrypt.compare(plainPassword, targetHash)
	return Boolean(user && matched)
}

function signAuthToken(user, jwtSecret) {
	const tokenVersion = Number.isInteger(user.tokenVersion)
		? user.tokenVersion
		: 0
	return jwt.sign(
		{
			userId: String(user.id),
			tokenVersion,
		},
		jwtSecret,
		{
			algorithm: 'HS256',
			expiresIn: '1d',
		}
	)
}

function getAuthCookieOptions(isProd) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: Boolean(isProd),
		maxAge: AUTH_COOKIE_MAX_AGE_MS,
	}
}

function getClearAuthCookieOptions(isProd) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: Boolean(isProd),
	}
}

function createAuthMiddleware({ repo, jwtSecret, isProd = false }) {
	const clearOptions = getClearAuthCookieOptions(isProd)

	const attachAuthUser = asyncHandler(async (req, res, next) => {
		res.locals.loggedInUser = null
		const token = req.cookies && req.cookies[AUTH_COOKIE_NAME]
		if (!token || typeof token !== 'string') {
			return next()
		}

		let payload
		try {
			payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
		} catch (_err) {
			res.clearCookie(AUTH_COOKIE_NAME, clearOptions)
			return next()
		}

		if (
			!payload ||
			typeof payload !== 'object' ||
			typeof payload.userId !== 'string' ||
			!isValidObjectId(payload.userId) ||
			!Number.isInteger(payload.tokenVersion)
		) {
			res.clearCookie(AUTH_COOKIE_NAME, clearOptions)
			return next()
		}

		const user = await repo.findUserById(payload.userId)
		const currentVersion =
			user && Number.isInteger(user.tokenVersion) ? user.tokenVersion : 0
		if (!user || payload.tokenVersion !== currentVersion) {
			res.clearCookie(AUTH_COOKIE_NAME, clearOptions)
			return next()
		}

		res.locals.loggedInUser = user
		return next()
	})

	function allowIfLoggedin(req, res, next) {
		const user = res.locals.loggedInUser
		if (!user) {
			if (req.method === 'GET' || req.method === 'HEAD') {
				return res.redirect('/login')
			}
			return res.status(401).render('error', {
				status: 401,
				title: 'Authentication Required',
				message: 'Please sign in to perform this action.',
				backHref: '/login',
			})
		}
		req.user = user
		return next()
	}

	function denyIfLoggedin(req, res, next) {
		if (res.locals.loggedInUser) {
			return res.redirect('/admin')
		}
		return next()
	}

	function grantAccess(action, resource) {
		return function checkPermission(req, res, next) {
			const user = req.user || res.locals.loggedInUser
			if (!user || !can(user.role, action, resource)) {
				return res.status(403).render('error', {
					status: 403,
					title: 'Forbidden',
					message: 'You do not have permission to perform this action.',
					backHref: '/admin',
				})
			}
			return next()
		}
	}

	return {
		attachAuthUser,
		allowIfLoggedin,
		denyIfLoggedin,
		grantAccess,
	}
}

module.exports = {
	AUTH_COOKIE_NAME,
	AUTH_COOKIE_MAX_AGE_MS,
	DUMMY_BCRYPT_HASH,
	hashPassword,
	verifyPasswordConstantTime,
	signAuthToken,
	getAuthCookieOptions,
	getClearAuthCookieOptions,
	createAuthMiddleware,
}
