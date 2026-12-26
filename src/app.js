const crypto = require('crypto')
const fs = require('fs')
const express = require('express')
const path = require('path')
const cookieParser = require('cookie-parser')
const { createAuthMiddleware } = require('./controllers/auth_middleware')
const { createCsrfMiddleware } = require('./lib/csrf')
const { createFlashMiddleware } = require('./lib/flash')
const { createLoginRateLimiter } = require('./lib/rate_limit')
const { redactSecrets } = require('./lib/env')
const { createRoutes } = require('./routes/route')

const CONTENT_SECURITY_POLICY = [
	"default-src 'self'",
	"script-src 'self'",
	"style-src 'self' https://fonts.googleapis.com",
	"font-src 'self' https://fonts.gstatic.com",
	"img-src 'self' data:",
	"connect-src 'self'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
	"object-src 'none'",
].join('; ')

const STATIC_OPTIONS = Object.freeze({
	dotfiles: 'ignore',
	index: false,
	redirect: false,
})

function computeAssetHash(filePath) {
	try {
		const buf = fs.readFileSync(filePath)
		return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)
	} catch (_err) {
		return 'v1'
	}
}

function buildAssetVersions(assetsDir) {
	return Object.freeze({
		publicCss: computeAssetHash(path.join(assetsDir, 'css', 'public.css')),
		publicJs: computeAssetHash(path.join(assetsDir, 'js', 'public.js')),
		adminCss: computeAssetHash(path.join(assetsDir, 'css', 'admin.css')),
		adminJs: computeAssetHash(path.join(assetsDir, 'js', 'admin.js')),
	})
}

function createApp({
	repo,
	jwtSecret,
	isProd = false,
	trustProxy = 1,
	rateLimiter = createLoginRateLimiter(),
	isReady = () => true,
} = {}) {
	if (!repo) {
		throw new Error('createApp requires a repository instance')
	}
	if (!jwtSecret || typeof jwtSecret !== 'string') {
		throw new Error('createApp requires a non-empty jwtSecret')
	}

	const app = express()

	app.disable('x-powered-by')
	app.set('trust proxy', trustProxy)
	app.set('view engine', 'ejs')
	app.set('views', path.join(__dirname, 'views'))

	// Security headers on every response
	app.use((req, res, next) => {
		res.set('Content-Security-Policy', CONTENT_SECURITY_POLICY)
		res.set('X-Content-Type-Options', 'nosniff')
		res.set('X-Frame-Options', 'DENY')
		res.set('Referrer-Policy', 'strict-origin-when-cross-origin')
		res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
		if (isProd && req.secure) {
			res.set(
				'Strict-Transport-Security',
				'max-age=31536000; includeSubDomains'
			)
		}
		next()
	})

	// Lightweight readiness probe for Docker & Traefik zero-downtime deploys
	// Mounted before cookie/auth/CSRF/flash middleware so probes never touch sessions or flash cookies
	app.get('/healthz', (_req, res) => {
		res.set('Cache-Control', 'no-store')
		if (typeof isReady === 'function' && !isReady()) {
			res.status(503).type('text/plain').send('not ready')
			return
		}
		res.status(200).type('text/plain').send('ok')
	})

	// Static mounts strictly limited to src/assets subpaths BEFORE auth/CSRF/flash
	const assetsDir = path.join(__dirname, 'assets')
	const assetVersions = buildAssetVersions(assetsDir)
	app.locals.assetVersions = assetVersions

	const versionedHashByFile = new Map([
		[path.join(assetsDir, 'css', 'public.css'), assetVersions.publicCss],
		[path.join(assetsDir, 'js', 'public.js'), assetVersions.publicJs],
		[path.join(assetsDir, 'css', 'admin.css'), assetVersions.adminCss],
		[path.join(assetsDir, 'js', 'admin.js'), assetVersions.adminJs],
	])

	const versionedStaticOptions = {
		...STATIC_OPTIONS,
		setHeaders(res, filePath) {
			const expected = versionedHashByFile.get(filePath)
			const req = res.req
			if (expected && req && req.query && req.query.v === expected) {
				res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
			}
		},
	}

	app.use('/assets', express.static(assetsDir, versionedStaticOptions))
	app.use(
		'/css',
		express.static(path.join(assetsDir, 'css'), versionedStaticOptions)
	)
	app.use(
		'/js',
		express.static(path.join(assetsDir, 'js'), versionedStaticOptions)
	)
	app.use('/img', express.static(path.join(assetsDir, 'img'), STATIC_OPTIONS))
	app.use(
		'/fonts',
		express.static(path.join(assetsDir, 'fonts'), STATIC_OPTIONS)
	)

	app.use(cookieParser())
	app.use(
		express.urlencoded({
			extended: false,
			limit: '64kb',
			parameterLimit: 200,
		})
	)

	const auth = createAuthMiddleware({ repo, jwtSecret, isProd })
	const csrf = createCsrfMiddleware({ jwtSecret, isProd })
	const consumeFlash = createFlashMiddleware({ jwtSecret, isProd })

	app.use(auth.attachAuthUser)
	app.use(csrf.attachCsrfToken)
	app.use(consumeFlash)

	app.use(
		'/',
		createRoutes({
			repo,
			auth,
			csrf,
			rateLimiter,
			jwtSecret,
			isProd,
		})
	)

	// 404 handler
	app.use((_req, res) => {
		res.status(404).render('error', {
			status: 404,
			title: 'Page Not Found',
			message: 'The page you requested could not be found.',
			backHref: '/',
		})
	})

	// Centralized 500 error handler (never expose stack traces or secrets)
	app.use((err, _req, res, _next) => {
		console.error('[error]', redactSecrets(err))
		if (res.headersSent) {
			return
		}
		res.status(500).render('error', {
			status: 500,
			title: 'Something Went Wrong',
			message:
				'An unexpected error occurred while processing your request. Please try again later.',
			backHref: '/',
		})
	})

	return app
}

module.exports = {
	CONTENT_SECURITY_POLICY,
	createApp,
}
