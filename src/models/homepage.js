const mongoose = require('mongoose')
const Schema = mongoose.Schema

const HomepageSchema = new Schema(
	{
		announcements: {
			he: {
				type: [String],
				default: [],
			},
			en: {
				type: [String],
				default: [],
			},
			ru: {
				type: [String],
				default: [],
			},
		},
		contact: {
			tel: {
				type: String,
				default: '',
				trim: true,
			},
			telDisplay: {
				type: String,
				default: '',
				trim: true,
			},
			hours: {
				type: [String],
				default: [],
			},
			details: {
				type: [String],
				default: [],
			},
		},
		schemaVersion: {
			type: Number,
			default: 2,
		},
	},
	{ timestamps: true }
)

const Homepage =
	mongoose.models.homepage || mongoose.model('homepage', HomepageSchema)

module.exports = Homepage
