#!/usr/bin/env node
const mongoose = require('mongoose')
const { CATEGORY_ID_SET } = require('../src/lib/i18n')
const { redactSecrets } = require('../src/lib/env')
const {
	normalizePriceDoc,
	buildPriceMigrationOp,
	buildHomepageMigrationOp,
} = require('../src/lib/schema_normalizer')

async function runMigration() {
	const dryRun = process.argv.includes('--dry-run')
	const dbUri = String(process.env.DB_URI || process.env.dbURI || '').trim()

	if (!dbUri) {
		console.error(
			'Error: Set runtime DB_URI (or legacy dbURI) environment variable before running migrate-v2.'
		)
		process.exit(1)
	}

	mongoose.set('strictQuery', true)
	mongoose.set('sanitizeFilter', true)

	console.log(
		`[migrate-v2] Starting MongoDB v1 -> v2 migration (${dryRun ? 'DRY RUN' : 'APPLY'})`
	)

	await mongoose.connect(dbUri, {
		serverSelectionTimeoutMS: 5000,
		socketTimeoutMS: 45000,
	})

	try {
		const db = mongoose.connection.db

		// 1. Migrate prices collection
		const pricesCollection = db.collection('prices')
		const priceDocs = await pricesCollection.find({}).toArray()
		let pricesMigrated = 0
		let pricesSkipped = 0
		let pricesWarned = 0

		for (const doc of priceDocs) {
			const normalized = normalizePriceDoc(doc)
			if (!CATEGORY_ID_SET.has(normalized.category)) {
				console.warn(
					`[migrate-v2] Warning: skipping price doc _id=${String(doc._id)} due to unrecognized category`
				)
				pricesWarned += 1
				continue
			}

			const op = buildPriceMigrationOp(doc)
			if (!op) {
				pricesSkipped += 1
				continue
			}

			if (!dryRun) {
				await pricesCollection.updateOne({ _id: doc._id }, op)
			}
			pricesMigrated += 1
		}

		// 2. Migrate homepages collection
		const homepagesCollection = db.collection('homepages')
		const homepageDocs = await homepagesCollection.find({}).toArray()
		let homepagesMigrated = 0
		let homepagesSkipped = 0

		for (const doc of homepageDocs) {
			const op = buildHomepageMigrationOp(doc)
			if (!op) {
				homepagesSkipped += 1
				continue
			}

			if (!dryRun) {
				await homepagesCollection.updateOne({ _id: doc._id }, op)
			}
			homepagesMigrated += 1
		}

		// 3. Initialize missing users.tokenVersion without touching password or role
		const usersCollection = db.collection('users')
		const usersMissingVersion = await usersCollection.countDocuments({
			tokenVersion: { $exists: false },
		})
		let usersUpdated = usersMissingVersion

		if (!dryRun && usersMissingVersion > 0) {
			const result = await usersCollection.updateMany(
				{ tokenVersion: { $exists: false } },
				{ $set: { tokenVersion: 0 } }
			)
			usersUpdated = result.modifiedCount
		}

		console.log(
			`[migrate-v2] Prices: ${pricesMigrated} ${dryRun ? 'to migrate' : 'migrated'}, ${pricesSkipped} already v2, ${pricesWarned} warnings`
		)
		console.log(
			`[migrate-v2] Homepages: ${homepagesMigrated} ${dryRun ? 'to migrate' : 'migrated'}, ${homepagesSkipped} already v2`
		)
		console.log(
			`[migrate-v2] Users: ${usersUpdated} ${dryRun ? 'missing tokenVersion' : 'initialized tokenVersion=0'} (passwords & roles untouched)`
		)
		console.log('[migrate-v2] Done.')
	} finally {
		await mongoose.disconnect()
	}
}

runMigration().catch((err) => {
	console.error('[migrate-v2] Failed:', redactSecrets(err))
	process.exit(1)
})
