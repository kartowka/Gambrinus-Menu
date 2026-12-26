const crypto = require('crypto')
const Price = require('../models/price_model')
const Homepage = require('../models/homepage')
const User = require('../models/admin_user')
const { isValidObjectId } = require('./validation')
const {
	LEGACY_PRICE_FIELDS,
	LEGACY_HOMEPAGE_FIELDS,
	normalizePriceDoc,
	normalizeHomepageDoc,
} = require('./schema_normalizer')

function buildUnsetAllowlist(fields) {
	const unset = {}
	for (const key of fields) {
		unset[key] = ''
	}
	return unset
}

const PRICE_LEGACY_UNSET = Object.freeze(
	buildUnsetAllowlist(LEGACY_PRICE_FIELDS)
)
const HOMEPAGE_LEGACY_UNSET = Object.freeze(
	buildUnsetAllowlist(LEGACY_HOMEPAGE_FIELDS)
)

function generateHexObjectId() {
	return crypto.randomBytes(12).toString('hex')
}

function normalizeUserDoc(raw) {
	if (!raw || typeof raw !== 'object') {
		return null
	}
	const id = raw._id ? String(raw._id) : raw.id ? String(raw.id) : ''
	return {
		id,
		_id: id,
		username: typeof raw.username === 'string' ? raw.username : '',
		password: typeof raw.password === 'string' ? raw.password : '',
		role: typeof raw.role === 'string' ? raw.role : '',
		tokenVersion: Number.isInteger(raw.tokenVersion) ? raw.tokenVersion : 0,
	}
}

function createMongoRepository() {
	return {
		async listPrices() {
			const docs = await Price.find({}).lean()
			return docs.map(normalizePriceDoc)
		},

		async getPriceById(id) {
			if (!isValidObjectId(id)) {
				return null
			}
			const doc = await Price.findById(id).lean()
			return doc ? normalizePriceDoc(doc) : null
		},

		async createPrice(v2Data) {
			const created = await Price.create({
				category: v2Data.category,
				subcategory: v2Data.subcategory || '',
				price: v2Data.price,
				available: v2Data.available,
				recommended: v2Data.recommended,
				sortOrder: v2Data.sortOrder,
				translations: v2Data.translations,
				schemaVersion: 2,
			})
			return normalizePriceDoc(created.toObject())
		},

		async updatePriceById(id, v2Data) {
			if (!isValidObjectId(id)) {
				return null
			}
			const updated = await Price.findByIdAndUpdate(
				id,
				{
					$set: {
						category: v2Data.category,
						subcategory: v2Data.subcategory || '',
						price: v2Data.price,
						available: v2Data.available,
						recommended: v2Data.recommended,
						sortOrder: v2Data.sortOrder,
						translations: v2Data.translations,
						schemaVersion: 2,
					},
					$unset: PRICE_LEGACY_UNSET,
				},
				{ new: true, runValidators: true, strict: false }
			).lean()
			return updated ? normalizePriceDoc(updated) : null
		},

		async togglePriceField(id, field) {
			if (
				!isValidObjectId(id) ||
				(field !== 'recommended' && field !== 'available')
			) {
				return null
			}
			const existing = await Price.findById(id).lean()
			if (!existing) {
				return null
			}
			const norm = normalizePriceDoc(existing)
			const nextValue = !norm[field]
			const updated = await Price.findByIdAndUpdate(
				id,
				{
					$set: {
						[field]: nextValue,
					},
				},
				{ new: true, strict: false }
			).lean()
			return updated ? normalizePriceDoc(updated) : null
		},

		async deletePriceById(id) {
			if (!isValidObjectId(id)) {
				return false
			}
			const deleted = await Price.findByIdAndDelete(id).lean()
			return Boolean(deleted)
		},

		async getHomepage() {
			const doc = await Homepage.findOne({}).lean()
			return normalizeHomepageDoc(doc)
		},

		async upsertHomepage(v2Data) {
			const existing = await Homepage.findOne({}).lean()
			if (existing && existing._id) {
				const updated = await Homepage.findByIdAndUpdate(
					existing._id,
					{
						$set: {
							announcements: v2Data.announcements,
							contact: v2Data.contact,
							schemaVersion: 2,
						},
						$unset: HOMEPAGE_LEGACY_UNSET,
					},
					{ new: true, runValidators: true, strict: false }
				).lean()
				return normalizeHomepageDoc(updated)
			}
			const created = await Homepage.create({
				announcements: v2Data.announcements,
				contact: v2Data.contact,
				schemaVersion: 2,
			})
			return normalizeHomepageDoc(created.toObject())
		},

		async findUserByUsername(username) {
			if (typeof username !== 'string' || !username) {
				return null
			}
			const doc = await User.findOne({ username }).lean()
			return normalizeUserDoc(doc)
		},

		async findUserById(id) {
			if (!isValidObjectId(id)) {
				return null
			}
			const doc = await User.findById(id).lean()
			return normalizeUserDoc(doc)
		},

		async incrementUserTokenVersion(id) {
			if (!isValidObjectId(id)) {
				return null
			}
			const updated = await User.findByIdAndUpdate(
				id,
				{ $inc: { tokenVersion: 1 } },
				{ new: true }
			).lean()
			return updated ? updated.tokenVersion : null
		},
	}
}

function deepClone(value) {
	return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function createMemoryRepository({
	prices = [],
	homepage = null,
	users = [],
} = {}) {
	const priceStore = new Map()
	for (const raw of prices) {
		const cloned = deepClone(raw)
		const id = cloned._id
			? String(cloned._id)
			: cloned.id
				? String(cloned.id)
				: generateHexObjectId()
		cloned._id = id
		priceStore.set(id, cloned)
	}

	let homepageDoc = homepage ? deepClone(homepage) : null
	if (homepageDoc && !homepageDoc._id) {
		homepageDoc._id = generateHexObjectId()
	}

	const userStore = new Map()
	for (const raw of users) {
		const cloned = deepClone(raw)
		const id = cloned._id
			? String(cloned._id)
			: cloned.id
				? String(cloned.id)
				: generateHexObjectId()
		cloned._id = id
		if (!Number.isInteger(cloned.tokenVersion)) {
			cloned.tokenVersion = 0
		}
		userStore.set(id, cloned)
	}

	return {
		async listPrices() {
			return Array.from(priceStore.values()).map((doc) =>
				normalizePriceDoc(deepClone(doc))
			)
		},

		async getPriceById(id) {
			if (!isValidObjectId(id)) {
				return null
			}
			const found = priceStore.get(id)
			return found ? normalizePriceDoc(deepClone(found)) : null
		},

		async createPrice(v2Data) {
			const id = generateHexObjectId()
			const nowIso = new Date().toISOString()
			const doc = {
				_id: id,
				category: v2Data.category,
				subcategory: v2Data.subcategory || '',
				price: v2Data.price,
				available: v2Data.available,
				recommended: v2Data.recommended,
				sortOrder: v2Data.sortOrder,
				translations: deepClone(v2Data.translations),
				schemaVersion: 2,
				createdAt: nowIso,
				updatedAt: nowIso,
			}
			priceStore.set(id, doc)
			return normalizePriceDoc(deepClone(doc))
		},

		async updatePriceById(id, v2Data) {
			if (!isValidObjectId(id)) {
				return null
			}
			const existing = priceStore.get(id)
			if (!existing) {
				return null
			}
			const updated = {
				_id: id,
				category: v2Data.category,
				subcategory: v2Data.subcategory || '',
				price: v2Data.price,
				available: v2Data.available,
				recommended: v2Data.recommended,
				sortOrder: v2Data.sortOrder,
				translations: deepClone(v2Data.translations),
				schemaVersion: 2,
				createdAt: existing.createdAt || new Date().toISOString(),
				updatedAt: new Date().toISOString(),
			}
			priceStore.set(id, updated)
			return normalizePriceDoc(deepClone(updated))
		},

		async togglePriceField(id, field) {
			if (
				!isValidObjectId(id) ||
				(field !== 'recommended' && field !== 'available')
			) {
				return null
			}
			const existing = priceStore.get(id)
			if (!existing) {
				return null
			}
			const norm = normalizePriceDoc(deepClone(existing))
			const updated = {
				...existing,
				[field]: !norm[field],
				updatedAt: new Date().toISOString(),
			}
			priceStore.set(id, updated)
			return normalizePriceDoc(deepClone(updated))
		},

		async deletePriceById(id) {
			if (!isValidObjectId(id)) {
				return false
			}
			return priceStore.delete(id)
		},

		async getHomepage() {
			return normalizeHomepageDoc(homepageDoc ? deepClone(homepageDoc) : null)
		},

		async upsertHomepage(v2Data) {
			const id = (homepageDoc && homepageDoc._id) || generateHexObjectId()
			const nowIso = new Date().toISOString()
			homepageDoc = {
				_id: id,
				announcements: deepClone(v2Data.announcements),
				contact: deepClone(v2Data.contact),
				schemaVersion: 2,
				createdAt: (homepageDoc && homepageDoc.createdAt) || nowIso,
				updatedAt: nowIso,
			}
			return normalizeHomepageDoc(deepClone(homepageDoc))
		},

		async findUserByUsername(username) {
			if (typeof username !== 'string' || !username) {
				return null
			}
			for (const doc of userStore.values()) {
				if (doc.username === username) {
					return normalizeUserDoc(deepClone(doc))
				}
			}
			return null
		},

		async findUserById(id) {
			if (!isValidObjectId(id)) {
				return null
			}
			const found = userStore.get(id)
			return found ? normalizeUserDoc(deepClone(found)) : null
		},

		async incrementUserTokenVersion(id) {
			if (!isValidObjectId(id)) {
				return null
			}
			const found = userStore.get(id)
			if (!found) {
				return null
			}
			found.tokenVersion = (Number.isInteger(found.tokenVersion) ? found.tokenVersion : 0) + 1
			return found.tokenVersion
		},
	}
}

module.exports = {
	PRICE_LEGACY_UNSET,
	HOMEPAGE_LEGACY_UNSET,
	createMongoRepository,
	createMemoryRepository,
}
