const mongoose = require('mongoose')
const Schema = mongoose.Schema

const CATEGORIES = [
	'starters',
	'seafood',
	'fish',
	'meat',
	'beverage',
	'cocktails',
	'desserts',
]

const TranslationBlockSchema = new Schema(
	{
		name: {
			type: String,
			default: '',
			trim: true,
		},
		description: {
			type: [String],
			default: [],
		},
	},
	{ _id: false }
)

const PriceSchema = new Schema(
	{
		category: {
			type: String,
			required: true,
			enum: CATEGORIES,
			index: true,
		},
		subcategory: {
			type: String,
			default: '',
			trim: true,
			index: true,
		},
		price: {
			type: String,
			default: '',
			trim: true,
		},
		available: {
			type: Boolean,
			default: true,
		},
		recommended: {
			type: Boolean,
			default: false,
		},
		sortOrder: {
			type: Number,
			default: 0,
		},
		translations: {
			he: {
				name: {
					type: String,
					required: true,
					trim: true,
				},
				description: {
					type: [String],
					default: [],
				},
			},
			en: {
				type: TranslationBlockSchema,
				default: () => ({ name: '', description: [] }),
			},
			ru: {
				type: TranslationBlockSchema,
				default: () => ({ name: '', description: [] }),
			},
		},
		schemaVersion: {
			type: Number,
			default: 2,
		},
	},
	{ timestamps: true }
)

PriceSchema.index({ category: 1, sortOrder: 1, createdAt: 1 })
PriceSchema.index({ recommended: 1, available: 1 })

const Price = mongoose.models.price || mongoose.model('price', PriceSchema)

module.exports = Price
module.exports.CATEGORIES = CATEGORIES
