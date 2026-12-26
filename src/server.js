const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const { loadEnv, redactSecrets } = require('./lib/env')
const {
	createMemoryRepository,
	createMongoRepository,
} = require('./lib/repository')
const { SEED_HOMEPAGE, SEED_PRICES } = require('./lib/seed_data')
const { createApp } = require('./app')

async function startServer() {
	const env = loadEnv()

	mongoose.set('strictQuery', true)
	mongoose.set('sanitizeFilter', true)

	let repo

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

	const app = createApp({
		repo,
		jwtSecret: env.jwtSecret,
		isProd: env.isProd,
		trustProxy: env.trustProxy,
	})

	app.listen(env.port, env.host, () => {
		console.log(
			`[server] Listening on http://${env.host}:${env.port} (${env.nodeEnv})`
		)
	})
}

startServer().catch((err) => {
	console.error('[server] Failed to start:', redactSecrets(err))
	process.exit(1)
})
