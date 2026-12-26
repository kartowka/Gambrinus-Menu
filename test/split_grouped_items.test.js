const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const {
	cleanQuotedTitle,
	detectCocktailSubcategory,
	planSplitOperations,
} = require('../scripts/split-grouped-items')
const { normalizePriceDoc } = require('../src/lib/schema_normalizer')

describe('split-grouped-items migration planner', () => {
	it('strips decorative outer quotes while keeping parenthetical notes and internal geresh', () => {
		assert.equal(cleanQuotedTitle('״רפסודיה״'), 'רפסודיה')
		assert.equal(
			cleanQuotedTitle('״מרגריטה בטעמים״ (לא קפואה , לא גרוסה)'),
			'מרגריטה בטעמים (לא קפואה, לא גרוסה)'
		)
		assert.equal(
			cleanQuotedTitle('“מוחיטו תות או פטל”( לבחירה )'),
			'מוחיטו תות או פטל (לבחירה)'
		)
		assert.equal(cleanQuotedTitle('״אורנג׳ Passoa ״'), 'אורנג׳ Passoa')
		assert.equal(cleanQuotedTitle('״ sex on the beach ״'), 'sex on the beach')
	})

	it('splits grouped cocktails, upgrades signature cocktail, splits slashed cakes only, keeps Ben & Jerrys standalone, and is idempotent', () => {
		const sampleDocs = [
			{
				_id: '6155968215d22f47e1ca8ee5',
				category: 'cocktails',
				price: '50',
				available: true,
				recommended: false,
				sortOrder: 0,
				schemaVersion: 2,
				translations: {
					he: {
						name: 'על בסיס טקילה',
						description: [
							'״מרגריטה בטעמים״ (לא קפואה , לא גרוסה)',
							'טקילה, טריפל סאק, לימון',
							'-',
							'״טקילה סאן ראיס״',
							'טקילה, תפוז',
						],
					},
					en: {
						name: 'Tequila based',
						description: [
							'"Flavored Margarita" (Not frozen)',
							'Tequila, Triple sec, Lemon',
							'-',
							'"Tequila Sun Rais"',
							'Tequila, Orange',
						],
					},
					ru: {
						name: 'На основе текилы',
						description: [
							'"Маргарита со вкусом"',
							'Текила, трипл сек, лимон',
							'-',
							'"Текила Сан Раис"',
							'Текила, Апельсин',
						],
					},
				},
			},
			{
				_id: '6687ccdae8d1246471f0c715',
				category: 'cocktails',
				price: '50',
				available: true,
				recommended: false,
				sortOrder: 0,
				schemaVersion: 2,
				translations: {
					he: { name: '״אורנג׳ Passoa ״', description: ['ליקר פסיפלורה'] },
					en: { name: '“Orange Passoa”', description: ['passion fruit liqueur'] },
					ru: { name: '״Апельсиновый Пассоа״', description: ['Ликёр маракуйя'] },
				},
			},
			{
				_id: '6155968215d22f47e1ca8eec',
				category: 'desserts',
				price: '50',
				available: true,
				recommended: false,
				sortOrder: 0,
				schemaVersion: 2,
				translations: {
					he: { name: 'פאי קרם אגוזים / עוגת שוקולד נוטלה', description: [] },
					en: {
						name: 'Walnut cream pie / Nutella sponge cake',
						description: [],
					},
					ru: { name: 'Ореховый пай / нутелла торт', description: [] },
				},
			},
			{
				_id: '6155968215d22f47e1ca8eed',
				category: 'desserts',
				price: '25',
				available: true,
				recommended: false,
				sortOrder: 0,
				schemaVersion: 2,
				translations: {
					he: {
						name: 'גלידה ״בן & גריס״',
						description: ['שוקולד בראוניס - גלידת שוקולד'],
					},
					en: {
						name: 'Ben and Jerry`s ice cream',
						description: ['Chocolate Brownies - Chocolate ice cream'],
					},
					ru: {
						name: 'Мороженое Ben & Jerry`s',
						description: ['Chocolate Brownies - шоколадное мороженое'],
					},
				},
			},
		]

		assert.equal(
			detectCocktailSubcategory(normalizePriceDoc(sampleDocs[0])),
			'tequila'
		)
		assert.equal(detectCocktailSubcategory(normalizePriceDoc(sampleDocs[1])), '')

		const plan = planSplitOperations(sampleDocs)
		assert.equal(plan.splits.length, 2)
		assert.equal(plan.updates.length, 1)
		assert.equal(plan.skipped.length, 1)
		assert.equal(plan.skipped[0].reason, 'standalone-dessert-preserved')

		const tequilaSplit = plan.splits.find((s) => s.subcategory === 'tequila')
		assert.equal(tequilaSplit.replacements.length, 2)
		assert.equal(
			tequilaSplit.replacements[0].translations.he.name,
			'מרגריטה בטעמים (לא קפואה, לא גרוסה)'
		)
		assert.equal(
			tequilaSplit.replacements[1].translations.en.name,
			'Tequila Sun Rais'
		)

		const cakeSplit = plan.splits.find((s) => s.subcategory === 'cakes')
		assert.equal(cakeSplit.replacements.length, 2)
		assert.equal(
			cakeSplit.replacements[0].translations.he.name,
			'פאי קרם אגוזים'
		)
		assert.equal(
			cakeSplit.replacements[1].translations.he.name,
			'עוגת שוקולד נוטלה'
		)
		assert.equal(
			cakeSplit.replacements[1].translations.ru.name,
			'Нутелла торт'
		)

		const sigUpdate = plan.updates[0]
		assert.equal(sigUpdate.subcategory, 'signature')
		assert.equal(sigUpdate.$set['translations.he.name'], 'אורנג׳ Passoa')
		assert.equal(sigUpdate.$set['translations.en.name'], 'Orange Passoa')

		// Simulate applying the plan and running a second pass -> 100% idempotent
		const postMigrationDocs = [
			...tequilaSplit.replacements.map((d, i) => ({ ...d, _id: `new_t_${i}` })),
			{
				...sampleDocs[1],
				subcategory: 'signature',
				translations: {
					he: { name: sigUpdate.$set['translations.he.name'], description: ['ליקר פסיפלורה'] },
					en: { name: sigUpdate.$set['translations.en.name'], description: ['passion fruit liqueur'] },
					ru: { name: sigUpdate.$set['translations.ru.name'], description: ['Ликёр маракуйя'] },
				},
			},
			...cakeSplit.replacements.map((d, i) => ({ ...d, _id: `new_c_${i}` })),
			sampleDocs[3],
		]

		const secondPass = planSplitOperations(postMigrationDocs)
		assert.equal(secondPass.splits.length, 0)
		assert.equal(secondPass.updates.length, 0)
		assert.equal(secondPass.skipped.length, postMigrationDocs.length)
	})
})
