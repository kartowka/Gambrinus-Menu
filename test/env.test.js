const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { loadEnv, parseTrustProxy, redactSecrets } = require('../src/lib/env')

const STRONG_SECRET = 'a'.repeat(32)
const SAMPLE_DB_URI = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/gambrinus'

describe('env.loadEnv', () => {
	it('accepts DB_URI and falls back to legacy dbURI, with DB_URI taking precedence', () => {
		const fromPrimary = loadEnv({
			NODE_ENV: 'development',
			DB_URI: 'mongodb://primary-host/db',
			JWT_SECRET: STRONG_SECRET,
		})
		assert.equal(fromPrimary.dbUri, 'mongodb://primary-host/db')

		const fromLegacy = loadEnv({
			NODE_ENV: 'development',
			dbURI: 'mongodb://legacy-host/db',
			JWT_SECRET: STRONG_SECRET,
		})
		assert.equal(fromLegacy.dbUri, 'mongodb://legacy-host/db')

		const bothSet = loadEnv({
			NODE_ENV: 'development',
			DB_URI: 'mongodb://primary-host/db',
			dbURI: 'mongodb://legacy-host/db',
			JWT_SECRET: STRONG_SECRET,
		})
		assert.equal(bothSet.dbUri, 'mongodb://primary-host/db')
	})

	it('fails fast when DB_URI/dbURI is missing outside PREVIEW_MODE', () => {
		assert.throws(
			() =>
				loadEnv({
					NODE_ENV: 'development',
					JWT_SECRET: STRONG_SECRET,
				}),
			/DB_URI|dbURI/i
		)

		assert.throws(
			() =>
				loadEnv({
					NODE_ENV: 'production',
					JWT_SECRET: STRONG_SECRET,
				}),
			/DB_URI|dbURI/i
		)
	})

	it('fails fast when JWT_SECRET is missing or shorter than 32 chars in production', () => {
		assert.throws(
			() =>
				loadEnv({
					NODE_ENV: 'development',
					DB_URI: SAMPLE_DB_URI,
				}),
			/JWT_SECRET/
		)

		for (const prodEnv of ['production', 'Production', 'prod', ' PROD ']) {
			assert.throws(
				() =>
					loadEnv({
						NODE_ENV: prodEnv,
						DB_URI: SAMPLE_DB_URI,
						JWT_SECRET: 'x'.repeat(31),
					}),
				/32 characters/i,
				`Expected short JWT_SECRET to fail under NODE_ENV=${prodEnv}`
			)

			const validProd = loadEnv({
				NODE_ENV: prodEnv,
				DB_URI: SAMPLE_DB_URI,
				JWT_SECRET: STRONG_SECRET,
			})
			assert.equal(validProd.isProd, true)
			assert.equal(validProd.jwtSecret, STRONG_SECRET)
		}

		const validDev = loadEnv({
			NODE_ENV: 'development',
			DB_URI: SAMPLE_DB_URI,
			JWT_SECRET: 'dev-secret-16chr',
		})
		assert.equal(validDev.isProd, false)
		assert.equal(validDev.jwtSecret, 'dev-secret-16chr')
	})

	it('hard-rejects PREVIEW_MODE in production/Production/prod regardless of truthy form', () => {
		for (const prodEnv of ['production', 'Production', 'prod', 'PROD']) {
			for (const previewVal of ['1', 'true', 'TRUE', 'yes', ' 1 ']) {
				assert.throws(
					() =>
						loadEnv({
							NODE_ENV: prodEnv,
							PREVIEW_MODE: previewVal,
							DB_URI: SAMPLE_DB_URI,
							JWT_SECRET: STRONG_SECRET,
						}),
					/PREVIEW_MODE/i,
					`Expected PREVIEW_MODE=${previewVal} to throw under NODE_ENV=${prodEnv}`
				)
			}
		}

		for (const falsyVal of ['0', 'false', 'FALSE', '']) {
			const cfg = loadEnv({
				NODE_ENV: 'production',
				PREVIEW_MODE: falsyVal,
				DB_URI: SAMPLE_DB_URI,
				JWT_SECRET: STRONG_SECRET,
			})
			assert.equal(cfg.previewMode, false)
			assert.equal(cfg.host, '0.0.0.0')
		}
	})

	it('allows PREVIEW_MODE=1 in non-production without DB_URI and defaults host to 127.0.0.1', () => {
		const cfg = loadEnv({
			NODE_ENV: 'development',
			PREVIEW_MODE: '1',
			JWT_SECRET: 'local-dev-secret',
		})
		assert.equal(cfg.previewMode, true)
		assert.equal(cfg.dbUri, '')
		assert.equal(cfg.host, '127.0.0.1')
		assert.equal(cfg.previewAdminUser, 'admin')
		assert.equal(cfg.previewAdminPass, 'gambrinus-dev')

		const customHost = loadEnv({
			NODE_ENV: 'development',
			PREVIEW_MODE: 'true',
			HOST: '127.0.0.2',
			JWT_SECRET: 'local-dev-secret',
		})
		assert.equal(customHost.host, '127.0.0.2')
	})

	it('validates PORT and Mongo pool/timeout positive integers', () => {
		const defaults = loadEnv({
			NODE_ENV: 'development',
			DB_URI: SAMPLE_DB_URI,
			JWT_SECRET: STRONG_SECRET,
		})
		assert.equal(defaults.port, 3000)
		assert.equal(defaults.dbMaxPoolSize, 10)
		assert.equal(defaults.dbServerSelectionTimeoutMs, 5000)
		assert.equal(defaults.dbSocketTimeoutMs, 45000)

		assert.throws(
			() =>
				loadEnv({
					DB_URI: SAMPLE_DB_URI,
					JWT_SECRET: STRONG_SECRET,
					PORT: '70000',
				}),
			/PORT/
		)

		assert.throws(
			() =>
				loadEnv({
					DB_URI: SAMPLE_DB_URI,
					JWT_SECRET: STRONG_SECRET,
					DB_MAX_POOL_SIZE: '0',
				}),
			/DB_MAX_POOL_SIZE/
		)
	})
})

describe('env.parseTrustProxy', () => {
	it('parses safe defaults, hop counts, false, keywords, and explicit IP/CIDR allowlists', () => {
		assert.equal(parseTrustProxy(undefined), 1)
		assert.equal(parseTrustProxy(''), 1)
		assert.equal(parseTrustProxy('0'), 0)
		assert.equal(parseTrustProxy('1'), 1)
		assert.equal(parseTrustProxy('2'), 2)
		assert.equal(parseTrustProxy('5'), 5)
		assert.equal(parseTrustProxy('false'), false)
		assert.equal(parseTrustProxy('FALSE'), false)
		assert.equal(parseTrustProxy('loopback'), 'loopback')
		assert.equal(parseTrustProxy('Loopback'), 'loopback')
		assert.equal(parseTrustProxy('10.0.0.1'), '10.0.0.1')
		assert.equal(parseTrustProxy('10.0.0.0/8'), '10.0.0.0/8')
		assert.deepEqual(parseTrustProxy('loopback, 10.0.0.0/8, ::1'), [
			'loopback',
			'10.0.0.0/8',
			'::1',
		])
	})

	it('rejects wildcard "*", "true", out-of-range hop counts, and malformed entries', () => {
		for (const badValue of [
			'true',
			'TRUE',
			' true ',
			'*',
			' * ',
			'loopback, *',
			'loopback, true',
			'6',
			'-1',
			'not-an-ip',
			'10.0.0.1/33',
			'10.0.0.1/abc',
			'10.0.0.1, ',
		]) {
			assert.throws(
				() => parseTrustProxy(badValue),
				/TRUST_PROXY/i,
				`Expected TRUST_PROXY="${badValue}" to be rejected`
			)
		}

		assert.throws(
			() =>
				loadEnv({
					NODE_ENV: 'production',
					DB_URI: SAMPLE_DB_URI,
					JWT_SECRET: STRONG_SECRET,
					TRUST_PROXY: 'true',
				}),
			/TRUST_PROXY/i
		)

		assert.throws(
			() =>
				loadEnv({
					NODE_ENV: 'production',
					DB_URI: SAMPLE_DB_URI,
					JWT_SECRET: STRONG_SECRET,
					TRUST_PROXY: '*',
				}),
			/TRUST_PROXY/i
		)
	})
})

describe('env.redactSecrets', () => {
	it('scrubs credentials from mongodb:// and mongodb+srv:// URIs in strings and Error instances', () => {
		const plain = redactSecrets(
			'Failed connecting to mongodb://admin:SuperSecret123@10.0.0.5:27017/gambrinus'
		)
		assert.equal(
			plain,
			'Failed connecting to mongodb://***@10.0.0.5:27017/gambrinus'
		)
		assert.ok(!plain.includes('SuperSecret123'))
		assert.ok(!plain.includes('admin:'))

		const srvErr = new Error(
			'MongoServerError: auth failed at mongodb+srv://dbuser:p%40ssw0rd@cluster0.xyz.mongodb.net/prod?retryWrites=true'
		)
		const redactedSrv = redactSecrets(srvErr)
		assert.equal(
			redactedSrv,
			'MongoServerError: auth failed at mongodb+srv://***@cluster0.xyz.mongodb.net/prod?retryWrites=true'
		)
		assert.ok(!redactedSrv.includes('dbuser'))
		assert.ok(!redactedSrv.includes('p%40ssw0rd'))
	})

	it('handles empty/null values and preserves non-URI text intact', () => {
		assert.equal(redactSecrets(null), '')
		assert.equal(redactSecrets(undefined), '')
		assert.equal(redactSecrets('plain error message'), 'plain error message')
	})
})
