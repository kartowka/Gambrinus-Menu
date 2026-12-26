const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { can } = require('../src/roles/roles')
const {
	CSRF_COOKIE_NAME,
	deriveCsrfKey,
	getSessionBinding,
	generateCsrfToken,
	verifyCsrfToken,
	createCsrfMiddleware,
} = require('../src/lib/csrf')
const {
	FLASH_COOKIE_NAME,
	MAX_MESSAGE_LENGTH,
	FLASH_TTL_MS,
	deriveFlashKey,
	signFlashPayload,
	verifyFlashPayload,
	getFlashCookieOptions,
	getClearFlashCookieOptions,
	createFlashMiddleware,
} = require('../src/lib/flash')
const {
	DEFAULT_MAX_ENTRIES,
	createLoginRateLimiter,
} = require('../src/lib/rate_limit')

const TEST_SECRET = 'test-secret-with-at-least-32-characters!'
const OTHER_SECRET = 'another-different-secret-32-characters!!'

function createMockRes() {
	const state = {
		statusCode: 200,
		headers: {},
		cookies: {},
		clearedCookies: [],
		rendered: null,
		locals: {},
	}
	const res = {
		locals: state.locals,
		set(name, value) {
			state.headers[name] = value
			return res
		},
		status(code) {
			state.statusCode = code
			return res
		},
		cookie(name, value, options) {
			state.cookies[name] = { value, options }
			return res
		},
		clearCookie(name, options) {
			state.clearedCookies.push({ name, options })
			return res
		},
		render(view, data) {
			state.rendered = { view, data }
			return res
		},
	}
	return { res, state }
}

describe('roles.can RBAC null-prototype / Map safety', () => {
	it('grants admin all 4 CRUD actions on price_settings', () => {
		for (const action of ['readAny', 'createAny', 'updateAny', 'deleteAny']) {
			assert.equal(can('admin', action, 'price_settings'), true)
		}
	})

	it('rejects unknown roles/actions/resources, non-strings, and prototype keys', () => {
		assert.equal(can('guest', 'readAny', 'price_settings'), false)
		assert.equal(can('admin', 'readOwn', 'price_settings'), false)
		assert.equal(can('admin', 'readAny', 'users'), false)

		for (const protoKey of [
			'constructor',
			'__proto__',
			'toString',
			'valueOf',
			'hasOwnProperty',
			'prototype',
		]) {
			assert.equal(can(protoKey, 'readAny', 'price_settings'), false)
			assert.equal(can('admin', protoKey, 'price_settings'), false)
			assert.equal(can('admin', 'readAny', protoKey), false)
		}

		assert.equal(can(null, 'readAny', 'price_settings'), false)
		assert.equal(can(['admin'], 'readAny', 'price_settings'), false)
		assert.equal(can({ role: 'admin' }, 'readAny', 'price_settings'), false)
	})
})

describe('csrf HMAC-signed session-bound double-submit protection', () => {
	it('accepts valid matching token bound to current session and uses domain separation from flash', () => {
		assert.notDeepEqual(deriveCsrfKey(TEST_SECRET), deriveFlashKey(TEST_SECRET))

		const anonToken = generateCsrfToken(TEST_SECRET, 'anon')
		assert.equal(verifyCsrfToken(TEST_SECRET, anonToken, anonToken, 'anon'), true)

		const binding = getSessionBinding({ id: '507f1f77bcf86cd799439011', tokenVersion: 3 })
		assert.equal(binding, '507f1f77bcf86cd799439011:3')
		assert.equal(getSessionBinding(null), 'anon')

		const sessionToken = generateCsrfToken(TEST_SECRET, binding)
		assert.equal(
			verifyCsrfToken(TEST_SECRET, sessionToken, sessionToken, binding),
			true
		)
	})

	it('rejects missing, array, different-length, tampered, unsigned cookie-tossed, and cross-session tokens', () => {
		const bindingA = '507f1f77bcf86cd799439011:0'
		const bindingB = '507f1f77bcf86cd799439022:0'
		const bindingRevoked = '507f1f77bcf86cd799439011:1'

		const validA = generateCsrfToken(TEST_SECRET, bindingA)
		const [nonce, sig] = validA.split('.')
		const tamperedSig = `${nonce}.${sig.slice(0, -1)}${sig.endsWith('a') ? 'b' : 'a'}`
		const unsignedTossed = `${'a'.repeat(64)}.${'b'.repeat(64)}`

		assert.equal(verifyCsrfToken(TEST_SECRET, undefined, validA, bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, undefined, bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, ['a'], bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, 'short', bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, `${validA}extra`, bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, tamperedSig, tamperedSig, bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, unsignedTossed, unsignedTossed, bindingA), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, validA, bindingB), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, validA, bindingRevoked), false)
		assert.equal(verifyCsrfToken(TEST_SECRET, validA, validA, 'anon'), false)
		assert.equal(verifyCsrfToken(OTHER_SECRET, validA, validA, bindingA), false)
	})

	it('middleware returns 403 on invalid tokens and rotates session-bound cookie on login', () => {
		const { attachCsrfToken, verifyCsrf, rotateCsrf } = createCsrfMiddleware({
			jwtSecret: TEST_SECRET,
			isProd: true,
		})

		// Attach issues a fresh token when cookie is missing
		const { res: res1, state: state1 } = createMockRes()
		let nextCalled = false
		attachCsrfToken({ cookies: {} }, res1, () => {
			nextCalled = true
		})
		assert.equal(nextCalled, true)
		assert.ok(state1.cookies[CSRF_COOKIE_NAME])
		assert.equal(state1.cookies[CSRF_COOKIE_NAME].options.secure, true)
		assert.equal(state1.cookies[CSRF_COOKIE_NAME].options.httpOnly, true)
		const anonToken = state1.locals.csrfToken

		// Verify rejects array body with 403 without throwing
		const { res: res2, state: state2 } = createMockRes()
		let blockedNext = false
		verifyCsrf(
			{ cookies: { [CSRF_COOKIE_NAME]: anonToken }, body: { _csrf: [anonToken] } },
			res2,
			() => {
				blockedNext = true
			}
		)
		assert.equal(blockedNext, false)
		assert.equal(state2.statusCode, 403)
		assert.equal(state2.rendered.view, 'error')

		// Rotate on login binds token to authenticated user and invalidates anon token for that session
		const user = { id: '507f1f77bcf86cd799439011', tokenVersion: 0 }
		const { res: res3, state: state3 } = createMockRes()
		const rotated = rotateCsrf({}, res3, user)
		assert.notEqual(rotated, anonToken)
		assert.equal(state3.locals.csrfToken, rotated)
		assert.equal(
			verifyCsrfToken(TEST_SECRET, rotated, rotated, getSessionBinding(user)),
			true
		)
		assert.equal(
			verifyCsrfToken(TEST_SECRET, anonToken, anonToken, getSessionBinding(user)),
			false
		)
	})
})

describe('flash domain-separated HMAC cookie', () => {
	it('round-trips valid flash payloads and configures 60s TTL + matching clear options', () => {
		const token = signFlashPayload(TEST_SECRET, {
			type: 'success',
			message: 'Dish saved successfully.',
		})
		assert.deepEqual(verifyFlashPayload(TEST_SECRET, token), {
			type: 'success',
			message: 'Dish saved successfully.',
		})

		const setOpts = getFlashCookieOptions(true)
		assert.equal(setOpts.maxAge, FLASH_TTL_MS)
		assert.equal(setOpts.httpOnly, true)
		assert.equal(setOpts.sameSite, 'lax')
		assert.equal(setOpts.secure, true)
		assert.equal(setOpts.path, '/')

		const clearOpts = getClearFlashCookieOptions(true)
		assert.equal('maxAge' in clearOpts, false)
		assert.equal(clearOpts.httpOnly, true)
		assert.equal(clearOpts.sameSite, 'lax')
		assert.equal(clearOpts.secure, true)
		assert.equal(clearOpts.path, '/')
	})

	it('rejects tampered signatures before JSON.parse, wrong secret, raw-secret forgery, invalid type, and oversized payloads', () => {
		const valid = signFlashPayload(TEST_SECRET, { type: 'info', message: 'Hello' })
		const [payloadB64, sigB64] = valid.split('.')

		// Tampered signature on invalid JSON payload (proves verify fails cleanly before JSON.parse)
		const badJsonB64 = Buffer.from('{not-json', 'utf8').toString('base64url')
		assert.equal(verifyFlashPayload(TEST_SECRET, `${badJsonB64}.${sigB64}`), null)

		// Tampered signature
		const flippedSig = `${sigB64.slice(0, -1)}${sigB64.endsWith('A') ? 'B' : 'A'}`
		assert.equal(verifyFlashPayload(TEST_SECRET, `${payloadB64}.${flippedSig}`), null)

		// Wrong secret
		assert.equal(verifyFlashPayload(OTHER_SECRET, valid), null)

		// Raw jwtSecret HMAC (without domain separation) must fail
		const rawKeySig = crypto
			.createHmac('sha256', TEST_SECRET)
			.update(payloadB64)
			.digest('base64url')
		assert.equal(verifyFlashPayload(TEST_SECRET, `${payloadB64}.${rawKeySig}`), null)

		// Oversized message (> 512 chars) rejected on sign & oversized cookie (> 1024 bytes) rejected on verify
		assert.throws(
			() =>
				signFlashPayload(TEST_SECRET, {
					type: 'error',
					message: 'x'.repeat(MAX_MESSAGE_LENGTH + 1),
				}),
			/512/
		)
		assert.equal(
			verifyFlashPayload(TEST_SECRET, `${'a'.repeat(1000)}.${'b'.repeat(40)}`),
			null
		)

		// Invalid type rejected on sign and verify (even if validly signed)
		assert.throws(
			() => signFlashPayload(TEST_SECRET, { type: 'warning', message: 'Bad type' }),
			/Invalid flash type/i
		)
		const forgedTypeB64 = Buffer.from(
			JSON.stringify({ type: 'warning', message: 'Bad type' }),
			'utf8'
		).toString('base64url')
		const forgedTypeSig = crypto
			.createHmac('sha256', deriveFlashKey(TEST_SECRET))
			.update(forgedTypeB64)
			.digest('base64url')
		assert.equal(
			verifyFlashPayload(TEST_SECRET, `${forgedTypeB64}.${forgedTypeSig}`),
			null
		)
	})

	it('consumes flash cookie on GET only and leaves it untouched on POST/HEAD', () => {
		const middleware = createFlashMiddleware({ jwtSecret: TEST_SECRET, isProd: false })
		const signed = signFlashPayload(TEST_SECRET, {
			type: 'success',
			message: 'Updated!',
		})

		for (const method of ['POST', 'HEAD']) {
			const { res, state } = createMockRes()
			let nextCalled = false
			middleware(
				{ method, cookies: { [FLASH_COOKIE_NAME]: signed } },
				res,
				() => {
					nextCalled = true
				}
			)
			assert.equal(nextCalled, true)
			assert.equal(state.locals.flash, null)
			assert.equal(state.clearedCookies.length, 0)
		}

		const { res: getRes, state: getState } = createMockRes()
		let getNextCalled = false
		middleware(
			{ method: 'GET', cookies: { [FLASH_COOKIE_NAME]: signed } },
			getRes,
			() => {
				getNextCalled = true
			}
		)
		assert.equal(getNextCalled, true)
		assert.deepEqual(getState.locals.flash, {
			type: 'success',
			message: 'Updated!',
		})
		assert.equal(getState.clearedCookies.length, 1)
		assert.equal(getState.clearedCookies[0].name, FLASH_COOKIE_NAME)
	})
})

describe('rate_limit bounded IP + per-username login limiter', () => {
	it('allows up to maxAttempts, returns 429 with Retry-After, resets on success, and expires after windowMs', () => {
		let currentTime = 1_000_000
		const limiter = createLoginRateLimiter({
			windowMs: 60_000,
			maxAttempts: 3,
			maxUsernameAttempts: 6,
			maxEntries: 100,
			now: () => currentTime,
		})

		assert.equal(DEFAULT_MAX_ENTRIES, 10_000)

		for (let i = 0; i < 3; i += 1) {
			assert.equal(limiter.check('10.0.0.1', 'admin').allowed, true)
			limiter.recordFailure('10.0.0.1', 'admin')
		}

		const blocked = limiter.check('10.0.0.1', 'admin')
		assert.equal(blocked.allowed, false)
		assert.equal(blocked.retryAfterSec, 60)

		// Middleware emits 429 + Retry-After header and renders login view
		const { res, state } = createMockRes()
		let nextCalled = false
		limiter.middleware(
			{ ip: '10.0.0.1', body: { username: 'admin' } },
			res,
			() => {
				nextCalled = true
			}
		)
		assert.equal(nextCalled, false)
		assert.equal(state.statusCode, 429)
		assert.equal(state.headers['Retry-After'], '60')
		assert.equal(state.rendered.view, 'login')

		// Reset clears the block immediately
		limiter.reset('10.0.0.1', 'admin')
		assert.equal(limiter.check('10.0.0.1', 'admin').allowed, true)

		// Window expiration clears the block automatically
		for (let i = 0; i < 3; i += 1) {
			limiter.recordFailure('10.0.0.2', 'admin')
		}
		assert.equal(limiter.check('10.0.0.2', 'admin').allowed, false)
		currentTime += 60_001
		assert.equal(limiter.check('10.0.0.2', 'admin').allowed, true)
	})

	it('throttles distributed IP brute-force against a single normalized username', () => {
		const limiter = createLoginRateLimiter({
			windowMs: 60_000,
			maxAttempts: 10,
			maxUsernameAttempts: 4,
			maxEntries: 100,
		})

		limiter.recordFailure('198.51.100.1', 'Admin')
		limiter.recordFailure('198.51.100.2', ' admin ')
		limiter.recordFailure('198.51.100.3', 'ADMIN')
		limiter.recordFailure('198.51.100.4', 'admin')

		const blocked = limiter.check('198.51.100.5', 'admin')
		assert.equal(blocked.allowed, false)
		assert.ok(blocked.retryAfterSec >= 1)
	})

	it('never exceeds maxEntries under a rotating-IP flood (prunes expired and evicts FIFO)', () => {
		let currentTime = 5_000_000
		const maxEntries = 50
		const limiter = createLoginRateLimiter({
			windowMs: 60_000,
			maxAttempts: 5,
			maxUsernameAttempts: 10,
			maxEntries,
			now: () => currentTime,
		})

		for (let i = 0; i < 200; i += 1) {
			limiter.recordFailure(`203.0.113.${i}`, '')
			assert.ok(
				limiter.size() <= maxEntries,
				`Map size ${limiter.size()} exceeded maxEntries ${maxEntries}`
			)
		}
		assert.equal(limiter.size(), maxEntries)

		// Expired entries are pruned before active entries when capacity is hit
		currentTime += 60_001
		limiter.recordFailure('203.0.113.250', '')
		assert.equal(limiter.size(), 1)
	})
})
