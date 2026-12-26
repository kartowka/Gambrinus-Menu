const DEFAULT_WINDOW_MS = 15 * 60 * 1000
const DEFAULT_MAX_ATTEMPTS = 10
const DEFAULT_MAX_USERNAME_ATTEMPTS = 20
const DEFAULT_MAX_ENTRIES = 10_000

function normalizeUsernameKey(username) {
	if (typeof username !== 'string') {
		return ''
	}
	return username.trim().toLowerCase().slice(0, 100)
}

function createLoginRateLimiter({
	windowMs = DEFAULT_WINDOW_MS,
	maxAttempts = DEFAULT_MAX_ATTEMPTS,
	maxUsernameAttempts = DEFAULT_MAX_USERNAME_ATTEMPTS,
	maxEntries = DEFAULT_MAX_ENTRIES,
	now = () => Date.now(),
} = {}) {
	const buckets = new Map()

	function pruneExpired(currentTime) {
		for (const [key, entry] of buckets.entries()) {
			if (entry.resetAt <= currentTime) {
				buckets.delete(key)
			}
		}
	}

	function ensureCapacity(currentTime) {
		if (buckets.size < maxEntries) {
			return
		}
		pruneExpired(currentTime)
		while (buckets.size >= maxEntries) {
			const oldestKey = buckets.keys().next().value
			if (oldestKey === undefined) {
				break
			}
			buckets.delete(oldestKey)
		}
	}

	function getBucket(key, currentTime) {
		const entry = buckets.get(key)
		if (!entry) {
			return null
		}
		if (entry.resetAt <= currentTime) {
			buckets.delete(key)
			return null
		}
		return entry
	}

	function incrementBucket(key, currentTime) {
		const existing = getBucket(key, currentTime)
		if (existing) {
			existing.count += 1
			return existing
		}
		ensureCapacity(currentTime)
		const fresh = {
			count: 1,
			resetAt: currentTime + windowMs,
		}
		buckets.set(key, fresh)
		return fresh
	}

	function check(ip, username = '') {
		const currentTime = now()
		const ipKey = `ip:${String(ip || 'unknown')}`
		const userNorm = normalizeUsernameKey(username)
		const userKey = userNorm ? `user:${userNorm}` : ''

		const ipEntry = getBucket(ipKey, currentTime)
		const userEntry = userKey ? getBucket(userKey, currentTime) : null

		let blockedUntil = 0
		if (ipEntry && ipEntry.count >= maxAttempts) {
			blockedUntil = Math.max(blockedUntil, ipEntry.resetAt)
		}
		if (userEntry && userEntry.count >= maxUsernameAttempts) {
			blockedUntil = Math.max(blockedUntil, userEntry.resetAt)
		}

		if (blockedUntil > currentTime) {
			const retryAfterSec = Math.max(
				1,
				Math.ceil((blockedUntil - currentTime) / 1000)
			)
			return {
				allowed: false,
				retryAfterSec,
			}
		}

		return {
			allowed: true,
			retryAfterSec: 0,
		}
	}

	function recordFailure(ip, username = '') {
		const currentTime = now()
		const ipKey = `ip:${String(ip || 'unknown')}`
		incrementBucket(ipKey, currentTime)

		const userNorm = normalizeUsernameKey(username)
		if (userNorm) {
			incrementBucket(`user:${userNorm}`, currentTime)
		}
	}

	function reset(ip, username = '') {
		buckets.delete(`ip:${String(ip || 'unknown')}`)
		const userNorm = normalizeUsernameKey(username)
		if (userNorm) {
			buckets.delete(`user:${userNorm}`)
		}
	}

	function size() {
		return buckets.size
	}

	function middleware(req, res, next) {
		const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown'
		const username =
			req.body && typeof req.body.username === 'string'
				? req.body.username.trim()
				: ''

		const result = check(ip, username)
		if (!result.allowed) {
			const message = `Too many login attempts. Please wait ${result.retryAfterSec} seconds and try again.`
			res.set('Retry-After', String(result.retryAfterSec))
			return res.status(429).render('login', {
				error: message,
				alert: message,
				username,
			})
		}

		req.rateLimit = {
			recordFailure: () => recordFailure(ip, username),
			reset: () => reset(ip, username),
		}
		return next()
	}

	return {
		check,
		recordFailure,
		reset,
		size,
		middleware,
	}
}

module.exports = {
	DEFAULT_WINDOW_MS,
	DEFAULT_MAX_ATTEMPTS,
	DEFAULT_MAX_USERNAME_ATTEMPTS,
	DEFAULT_MAX_ENTRIES,
	createLoginRateLimiter,
}
