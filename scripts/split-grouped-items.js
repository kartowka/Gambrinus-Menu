#!/usr/bin/env node
'use strict'

const mongoose = require('mongoose')
const { normalizePriceDoc } = require('../src/lib/schema_normalizer')
const { isValidSubcategory } = require('../src/lib/i18n')

const QUOTE_CLASS = '["״“”„]'
const LEADING_QUOTED_TITLE_RE = new RegExp(
	`^\\s*${QUOTE_CLASS}\\s*([^"״“”„]+?)\\s*${QUOTE_CLASS}(?:\\s*(.*))?$`
)

const COCKTAIL_BASE_RULES = [
	{ id: 'vodka', pattern: /וודקה|vodka|водк/i },
	{ id: 'rum', pattern: /רום|rum|ром/i },
	{ id: 'gin', pattern: /ג[׳']?ין|gin|джин/i },
	{ id: 'tequila', pattern: /טקילה|tequila|текил/i },
	{ id: 'whiskey', pattern: /וו?יסקי|whiskey|whisky|виски/i },
	{ id: 'cream', pattern: /שמנת|cream|слив/i },
	{ id: 'campari', pattern: /קמפרי|campari|кампари/i },
	{ id: 'non_alcoholic', pattern: /ללא\s*אלכוהול|non[\s-]*alcohol|без\s*алкогол/i },
]

function cleanQuotedTitle(raw) {
	if (typeof raw !== 'string') return ''
	const trimmed = raw.trim()
	if (!trimmed) return ''
	const match = trimmed.match(LEADING_QUOTED_TITLE_RE)
	if (!match) {
		return trimmed.replace(/\s+/g, ' ')
	}
	const core = match[1].trim()
	const suffix = (match[2] || '')
		.trim()
		.replace(/\(\s+/g, '(')
		.replace(/\s+\)/g, ')')
		.replace(/\s+,/g, ',')
	const combined = suffix ? `${core} ${suffix}` : core
	return combined.replace(/\s+/g, ' ').trim()
}

function capitalizeFirst(str) {
	if (typeof str !== 'string' || !str) return ''
	return str.charAt(0).toUpperCase() + str.slice(1)
}

function detectCocktailSubcategory(norm) {
	if (!norm || norm.category !== 'cocktails') return ''
	const combinedName = [
		norm.translations.he.name,
		norm.translations.en.name,
		norm.translations.ru.name,
	]
		.filter(Boolean)
		.join(' ')

	const looksLikeBaseHeader =
		/על\s*בסיס|ללא\s*אלכוהול|based|non[\s-]*alcohol|на\s*основе|без\s*алкогол/i.test(
			combinedName
		)
	if (!looksLikeBaseHeader) return ''

	for (const rule of COCKTAIL_BASE_RULES) {
		if (rule.pattern.test(combinedName)) {
			return rule.id
		}
	}
	return ''
}

function parseLanguageCocktailPairs(lines) {
	const cleaned = (Array.isArray(lines) ? lines : [])
		.map((l) => (typeof l === 'string' ? l.trim() : ''))
		.filter((l) => l && !/^[-–—]+$/.test(l))

	if (cleaned.length < 2 || cleaned.length % 2 !== 0) {
		return null
	}

	const pairs = []
	for (let i = 0; i < cleaned.length; i += 2) {
		const rawName = cleaned[i]
		const rawDesc = cleaned[i + 1]
		if (!LEADING_QUOTED_TITLE_RE.test(rawName)) {
			return null
		}
		const name = cleanQuotedTitle(rawName)
		if (!name) return null
		pairs.push({
			name,
			description: rawDesc ? [rawDesc] : [],
		})
	}
	return pairs
}

function parseCocktailPairs(norm) {
	const hePairs = parseLanguageCocktailPairs(norm.translations.he.description)
	const enPairs = parseLanguageCocktailPairs(norm.translations.en.description)
	const ruPairs = parseLanguageCocktailPairs(norm.translations.ru.description)

	if (!hePairs || hePairs.length === 0) {
		return null
	}

	const count = hePairs.length
	const results = []
	for (let i = 0; i < count; i += 1) {
		const he = hePairs[i]
		const en =
			enPairs && enPairs.length === count
				? enPairs[i]
				: { name: '', description: [] }
		const ru =
			ruPairs && ruPairs.length === count
				? ruPairs[i]
				: { name: '', description: [] }
		results.push({
			he,
			en: {
				name: capitalizeFirst(en.name),
				description: en.description,
			},
			ru: {
				name: capitalizeFirst(ru.name),
				description: ru.description,
			},
		})
	}
	return results
}

function splitSlashedDessert(norm) {
	if (!norm || norm.category !== 'desserts') return null
	if (norm.subcategory) return null
	if (
		norm.translations.he.description.length > 0 ||
		norm.translations.en.description.length > 0 ||
		norm.translations.ru.description.length > 0
	) {
		return null
	}

	const splitParts = (str) =>
		typeof str === 'string'
			? str
					.split('/')
					.map((s) => s.trim())
					.filter(Boolean)
			: []

	const heParts = splitParts(norm.translations.he.name)
	const enParts = splitParts(norm.translations.en.name)
	const ruParts = splitParts(norm.translations.ru.name)

	if (heParts.length < 2) return null

	return heParts.map((heName, idx) => ({
		he: { name: heName, description: [] },
		en: {
			name:
				enParts.length === heParts.length
					? capitalizeFirst(enParts[idx])
					: '',
			description: [],
		},
		ru: {
			name:
				ruParts.length === heParts.length
					? capitalizeFirst(ruParts[idx])
					: '',
			description: [],
		},
	}))
}

function planSplitOperations(rawDocs) {
	const splits = []
	const updates = []
	const skipped = []

	for (const raw of rawDocs) {
		const norm = normalizePriceDoc(raw)

		if (norm.category === 'cocktails') {
			if (norm.subcategory && isValidSubcategory('cocktails', norm.subcategory)) {
				skipped.push({ id: norm.id, reason: 'already-subcategorized' })
				continue
			}

			const detectedBase = detectCocktailSubcategory(norm)
			if (detectedBase) {
				const pairs = parseCocktailPairs(norm)
				if (pairs && pairs.length > 0) {
					const replacements = pairs.map((pair, idx) => ({
						category: 'cocktails',
						subcategory: detectedBase,
						price: norm.price,
						available: norm.available,
						recommended: norm.recommended,
						sortOrder: idx + 1,
						translations: pair,
						schemaVersion: 2,
					}))
					splits.push({
						sourceId: raw._id,
						sourceName: norm.translations.en.name || norm.translations.he.name,
						category: 'cocktails',
						subcategory: detectedBase,
						replacements,
					})
					continue
				}
			}

			// Standalone cocktail with no base header (e.g. Orange Passoa) -> signature
			updates.push({
				sourceId: raw._id,
				sourceName: norm.translations.en.name || norm.translations.he.name,
				category: 'cocktails',
				subcategory: 'signature',
				$set: {
					subcategory: 'signature',
					'translations.he.name': cleanQuotedTitle(norm.translations.he.name),
					'translations.en.name': capitalizeFirst(
						cleanQuotedTitle(norm.translations.en.name)
					),
					'translations.ru.name': capitalizeFirst(
						cleanQuotedTitle(norm.translations.ru.name)
					),
					schemaVersion: 2,
				},
			})
			continue
		}

		if (norm.category === 'desserts') {
			if (norm.subcategory && isValidSubcategory('desserts', norm.subcategory)) {
				skipped.push({ id: norm.id, reason: 'already-subcategorized' })
				continue
			}

			const cakeParts = splitSlashedDessert(norm)
			if (cakeParts && cakeParts.length >= 2) {
				const replacements = cakeParts.map((tr, idx) => ({
					category: 'desserts',
					subcategory: 'cakes',
					price: norm.price,
					available: norm.available,
					recommended: norm.recommended,
					sortOrder: idx + 1,
					translations: tr,
					schemaVersion: 2,
				}))
				splits.push({
					sourceId: raw._id,
					sourceName: norm.translations.en.name || norm.translations.he.name,
					category: 'desserts',
					subcategory: 'cakes',
					replacements,
				})
				continue
			}

			skipped.push({
				id: norm.id,
				reason: 'standalone-dessert-preserved',
			})
			continue
		}

		skipped.push({ id: norm.id, reason: 'other-category' })
	}

	return { splits, updates, skipped }
}

async function runCli() {
	const dryRun = process.argv.includes('--dry-run')
	const dbUri = (process.env.DB_URI || process.env.dbURI || '').trim()

	if (!dbUri) {
		console.error(
			'[migrate:split-items] Missing DB_URI (or dbURI) environment variable.'
		)
		process.exit(1)
	}

	console.log(
		`[migrate:split-items] Starting in ${dryRun ? 'DRY-RUN' : 'LIVE'} mode...`
	)

	await mongoose.connect(dbUri, {
		serverSelectionTimeoutMS: 10000,
	})

	try {
		const pricesCol = mongoose.connection.db.collection('prices')
		const docs = await pricesCol
			.find({ category: { $in: ['cocktails', 'desserts'] } })
			.toArray()

		const plan = planSplitOperations(docs)
		const totalNewItems = plan.splits.reduce(
			(sum, s) => sum + s.replacements.length,
			0
		)

		console.log(
			`[migrate:split-items] Inspected ${docs.length} cocktail/dessert docs:`
		)
		console.log(
			`  - Splits planned: ${plan.splits.length} bundled docs -> ${totalNewItems} individual items`
		)
		for (const s of plan.splits) {
			console.log(
				`    • [${s.category}/${s.subcategory}] "${s.sourceName}" (${s.sourceId}) -> ${s.replacements.length} items`
			)
		}
		console.log(`  - In-place updates planned: ${plan.updates.length}`)
		for (const u of plan.updates) {
			console.log(
				`    • [${u.category}/${u.subcategory}] "${u.sourceName}" (${u.sourceId})`
			)
		}
		console.log(`  - Skipped (already split or standalone): ${plan.skipped.length}`)

		if (dryRun) {
			console.log('[migrate:split-items] DRY-RUN complete. No writes performed.')
			return
		}

		for (const s of plan.splits) {
			const inserted = await pricesCol.insertMany(s.replacements)
			if (inserted.insertedCount !== s.replacements.length) {
				throw new Error(
					`Expected ${s.replacements.length} inserts for ${s.sourceId}, got ${inserted.insertedCount}`
				)
			}
			await pricesCol.deleteOne({ _id: s.sourceId })
		}

		for (const u of plan.updates) {
			await pricesCol.updateOne({ _id: u.sourceId }, { $set: u.$set })
		}

		console.log(
			`[migrate:split-items] LIVE migration complete: split ${plan.splits.length} docs into ${totalNewItems} items, updated ${plan.updates.length} docs.`
		)
	} finally {
		await mongoose.disconnect()
	}
}

if (require.main === module) {
	runCli().catch((err) => {
		console.error('[migrate:split-items] Migration failed:', err.message)
		process.exit(1)
	})
}

module.exports = {
	cleanQuotedTitle,
	detectCocktailSubcategory,
	parseCocktailPairs,
	splitSlashedDessert,
	planSplitOperations,
}
