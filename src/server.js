const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const { loadEnv, redactSecrets } = require('./lib/env')
const {
	createMemoryRepository,
	createMongoRepository,
} = require('./lib/repository')
const { SEED_HOMEPAGE, SEED_PRICES } = require('./lib/seed_data')
const { createApp } = require('./app')

const SHUTDOWN_DRAIN_MS = 2000
const SHUTDOWN_FORCE_EXIT_MS = 15000

async function startServer() {
	const env = loadEnv()

	mongoose.set('strictQuery', true)
	mongoose.set('sanitizeFilter', true)

	let repo
	let isShuttingDown = false

	if (env.previewMode) {
		const previewUsers = [
			{
				_id: '65f000000000000000000001',
				username: env.previewAdminUser,
				password: bcrypt.hashSync(env.previewAdminPass, 10),
				role: 'admin',
				tokenVersion: 0,
			},
		]
		repo = createMemoryRepository({
			prices: SEED_PRICES,
			homepage: SEED_HOMEPAGE,
			users: previewUsers,
		})
		console.warn(
			`[preview] Running in non-production PREVIEW_MODE with in-memory seed data (admin user: ${env.previewAdminUser})`
		)
	} else {
		await mongoose.connect(env.dbUri, {
			maxPoolSize: env.dbMaxPoolSize,
			serverSelectionTimeoutMS: env.dbServerSelectionTimeoutMs,
			socketTimeoutMS: env.dbSocketTimeoutMs,
		})
		console.log('[db] MongoDB connected successfully')
		repo = createMongoRepository()
	}

	const isReady = () => {
		if (isShuttingDown) {
			return false
		}
		if (env.previewMode) {
			return true
		}
		return mongoose.connection.readyState === 1
	}

	const app = createApp({
		repo,
		jwtSecret: env.jwtSecret,
		isProd: env.isProd,
		trustProxy: env.trustProxy,
		isReady,
	})

	const server = app.listen(env.port, env.host, () => {
		console.log(
			`[server] Listening on http://${env.host}:${env.port} (${env.nodeEnv})`
		)
	})

	function shutdown(signal) {
		if (isShuttingDown) {
			return
		}
		isShuttingDown = true
		console.log(`[server] Received ${signal}, draining requests...`)

		const forceTimer = setTimeout(() => {
			console.error('[server] Forced shutdown after timeout')
			process.exit(1)
		}, SHUTDOWN_FORCE_EXIT_MS)
		forceTimer.unref()

		// Brief drain window so Traefik observes /healthz -> 503 before closing keep-alive sockets
		setTimeout(() => {
			server.close(async (closeErr) => {
				if (closeErr) {
					console.error('[server] Error closing HTTP server:', redactSecrets(closeErr))
				}
				if (!env.previewMode) {
					try {
						await mongoose.disconnect()
					} catch (dbErr) {
						console.error('[db] Error disconnecting MongoDB:', redactSecrets(dbErr))
					}
				}
				process.exit(closeErr ? 1 : 0)
			})
		}, SHUTDOWN_DRAIN_MS)
	}

	process.on('SIGTERM', () => shutdown('SIGTERM'))
	process.on('SIGINT', () => shutdown('SIGINT'))
}

startServer().catch((err) => {
	console.error('[server] Failed to start:', redactSecrets(err))
	process.exit(1)
})
