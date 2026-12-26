const mongoose = require('mongoose')
const Schema = mongoose.Schema

const UserSchema = new Schema(
	{
		username: {
			type: String,
			required: true,
			unique: true,
			trim: true,
		},
		password: {
			type: String,
			required: true,
		},
		role: {
			type: String,
			required: true,
			enum: ['admin'],
			default: 'admin',
		},
		tokenVersion: {
			type: Number,
			default: 0,
		},
	},
	{ timestamps: true }
)

const User = mongoose.models.user || mongoose.model('user', UserSchema)

module.exports = User
