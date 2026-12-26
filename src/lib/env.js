const net = require('net')

const TRUST_PROXY_KEYWORDS = new Set(['loopback', 'linklocal', 'uniquelocal'])

function redactSecrets(input) {
	const text = input instanceof Error ? input.message : String(input || '')
	return text.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***@')
}

function isValidIpOrCidr(token) {
	if (TRUST_PROXY_KEYWORDS.has(token)) {
		return true
	}
	const parts = token.split('/')
	if (parts.length > 2) {
		return false
	}
	const [ipPart, prefixPart] = parts
	const ipVersion = net.isIP(ipPart)
	if (ipVersion === 0) {
		return false
	}
	if (prefixPart === undefined) {
		return true
	}
	if (!/^\d+$/.test(prefixPart)) {
		return false
	}
	const prefix = Number(prefixPart)
	const maxPrefix = ipVersion === 4 ? 32 : 128
	return prefix >= 0 && prefix <= maxPrefix
}

function parseTrustProxy(raw) {
	if (raw === undefined || raw === null || String(raw).trim() === '') {
		return 1
	}
	const trimmed = String(raw).trim()
	const lower = trimmed.toLowerCase()

	if (lower === 'true' || trimmed === '*') {
		throw new Error(
			'TRUST_PROXY cannot be "true" or "*" — set "false", an integer hop count (0-5), "loopback", or an explicit IP/CIDR allowlist'
		)
	}
	if (lower === 'false') {
		return false
	}
	if (/^\d+$/.test(trimmed)) {
		const hops = Number(trimmed)
		if (!Number.isInteger(hops) || hops < 0 || hops > 5) {
			throw new Error('TRUST_PROXY hop count must be an integer between 0 and 5')
		}
		return hops
	}

	const entries = trimmed.split(',').map((item) => item.trim())
	if (entries.length === 0 || entries.some((item) => !item)) {
		throw new Error('TRUST_PROXY contains an empty allowlist entry')
	}
	for (const entry of entries) {
		const entryLower = entry.toLowerCase()
		if (entryLower === 'true' || entry === '*' || !isValidIpOrCidr(entryLower)) {
			throw new Error(`Invalid TRUST_PROXY value: "${entry}"`)
		}
	}
	return entries.length === 1 ? entries[0].toLowerCase() : entries.map((e) => e.toLowerCase())
}

function parsePositiveInt(raw, fallback, name) {
	if (raw === undefined || raw === null || String(raw).trim() === '') {
		return fallback
	}
	const parsed = Number(String(raw).trim())
	if (!Number.isInteger(parsed) || parsed <= 0) {
		throw new Error(`${name} must be a positive integer`)
	}
	return parsed
}

function parsePort(raw, fallback = 3000) {
	if (raw === undefined || raw === null || String(raw).trim() === '') {
		return fallback
	}
	const parsed = Number(String(raw).trim())
	if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
		throw new Error('PORT must be an integer between 0 and 65535')
	}
	return parsed
}

function loadEnv(env = process.env) {
	const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase()
	const isProd = nodeEnv === 'production' || nodeEnv === 'prod'

	const previewRaw = String(env.PREVIEW_MODE ?? '').trim().toLowerCase()
	const previewMode = Boolean(
		previewRaw && previewRaw !== '0' && previewRaw !== 'false'
	)

	if (previewMode && isProd) {
		throw new Error(
			'PREVIEW_MODE cannot be enabled when NODE_ENV is production'
		)
	}

	const dbUri = String(env.DB_URI || env.dbURI || '').trim()
	if (!previewMode && !dbUri) {
		throw new Error(
			'Missing database connection string: set runtime DB_URI (or legacy dbURI)'
		)
	}

	const jwtSecret = String(env.JWT_SECRET || '')
	if (!jwtSecret) {
		throw new Error('Missing required runtime environment variable: JWT_SECRET')
	}
	if (isProd && jwtSecret.length < 32) {
		throw new Error(
			'JWT_SECRET must be at least 32 characters long in production'
		)
	}

	const trustProxy = parseTrustProxy(env.TRUST_PROXY)
	const port = parsePort(env.PORT, 3000)
	const host = String(
		env.HOST || (previewMode ? '127.0.0.1' : '0.0.0.0')
	).trim()

	const dbMaxPoolSize = parsePositiveInt(
		env.DB_MAX_POOL_SIZE,
		10,
		'DB_MAX_POOL_SIZE'
	)
	const dbServerSelectionTimeoutMs = parsePositiveInt(
		env.DB_SERVER_SELECTION_TIMEOUT_MS,
		5000,
		'DB_SERVER_SELECTION_TIMEOUT_MS'
	)
	const dbSocketTimeoutMs = parsePositiveInt(
		env.DB_SOCKET_TIMEOUT_MS,
		45000,
		'DB_SOCKET_TIMEOUT_MS'
	)

	const previewAdminUser = previewMode
		? String(env.PREVIEW_ADMIN_USER || 'admin').trim()
		: ''
	const previewAdminPass = previewMode
		? String(env.PREVIEW_ADMIN_PASS || 'gambrinus-dev')
		: ''

	return {
		nodeEnv,
		isProd,
		previewMode,
		dbUri,
		jwtSecret,
		trustProxy,
		port,
		host,
		dbMaxPoolSize,
		dbServerSelectionTimeoutMs,
		dbSocketTimeoutMs,
		previewAdminUser,
		previewAdminPass,
	}
}

module.exports = {
	loadEnv,
	parseTrustProxy,
	redactSecrets,
}
