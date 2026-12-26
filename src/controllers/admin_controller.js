const asyncHandler = require('../lib/async_handler')
const {
	CATEGORIES,
	CATEGORY_ID_SET,
	ICONS,
	SUBCATEGORIES,
	isValidSubcategory,
} = require('../lib/i18n')
const {
	compareItems,
	computeMenuStats,
	formatPrice,
	getItemName,
	groupItemsByCategory,
	isOutOfStock,
} = require('../lib/menu_helpers')
const {
	isValidObjectId,
	sanitizeTelHref,
	validateDishInput,
	validateHomepageInput,
	validateLoginInput,
} = require('../lib/validation')
const {
	AUTH_COOKIE_NAME,
	getAuthCookieOptions,
	getClearAuthCookieOptions,
	signAuthToken,
	verifyPasswordConstantTime,
} = require('./auth_middleware')

const GENERIC_LOGIN_ERROR = 'Invalid username or password. Please try again.'

const CATEGORY_ORDER_MAP = new Map(CATEGORIES.map((cat, idx) => [cat.id, idx]))
const CATEGORY_LABEL_MAP = new Map(
	CATEGORIES.map((cat) => [cat.id, cat.labels.en])
)

function getCategoryLabel(categoryId) {
	return CATEGORY_LABEL_MAP.get(categoryId) || 'Uncategorized'
}

function createEmptyDishDraft(defaults = {}) {
	const rawCat =
		typeof defaults.category === 'string'
			? defaults.category.trim().toLowerCase()
			: ''
	const category = CATEGORY_ID_SET.has(rawCat) ? rawCat : 'starters'
	const rawSub =
		typeof defaults.subcategory === 'string'
			? defaults.subcategory.trim().toLowerCase()
			: ''
	const subcategory = isValidSubcategory(category, rawSub) ? rawSub : ''

	return {
		id: '',
		category,
		subcategory,
		price: '',
		available: true,
		recommended: false,
		sortOrder: 0,
		translations: {
			he: { name: '', description: [] },
			en: { name: '', description: [] },
			ru: { name: '', description: [] },
		},
	}
}

function createAdminController({ repo, csrf, jwtSecret, isProd = false }) {
	const authCookieOptions = getAuthCookieOptions(isProd)
	const clearCookieOptions = getClearAuthCookieOptions(isProd)

	function renderLogin(_req, res) {
		res.render('login', {
			error: null,
			username: '',
			icons: ICONS,
		})
	}

	const handleLogin = asyncHandler(async (req, res) => {
		const parsed = validateLoginInput(req.body)
		const submittedUsername =
			req.body && typeof req.body.username === 'string'
				? req.body.username.trim()
				: ''

		if (!parsed.ok) {
			if (req.rateLimit) {
				req.rateLimit.recordFailure()
			}
			return res.status(401).render('login', {
				error: GENERIC_LOGIN_ERROR,
				alert: GENERIC_LOGIN_ERROR,
				username: submittedUsername,
				icons: ICONS,
			})
		}

		const { username, password } = parsed.value
		const user = await repo.findUserByUsername(username)
		const validPassword = await verifyPasswordConstantTime(password, user)

		if (!validPassword) {
			if (req.rateLimit) {
				req.rateLimit.recordFailure()
			}
			return res.status(401).render('login', {
				error: GENERIC_LOGIN_ERROR,
				alert: GENERIC_LOGIN_ERROR,
				username,
				icons: ICONS,
			})
		}

		if (req.rateLimit) {
			req.rateLimit.reset()
		}

		const token = signAuthToken(user, jwtSecret)
		res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions)
		res.locals.loggedInUser = user
		csrf.rotateCsrf(req, res, user)

		return res.redirect('/admin')
	})

	function renderLogoutConfirm(_req, res) {
		if (!res.locals.loggedInUser) {
			return res.redirect('/login')
		}
		return res.render('logout', {
			user: res.locals.loggedInUser.username,
			icons: ICONS,
		})
	}

	const handleLogout = asyncHandler(async (req, res) => {
		const user = res.locals.loggedInUser
		if (user && user.id) {
			await repo.incrementUserTokenVersion(user.id)
		}
		res.clearCookie(AUTH_COOKIE_NAME, clearCookieOptions)
		res.locals.loggedInUser = null
		csrf.rotateCsrf(req, res, null)
		return res.redirect('/login')
	})

	const renderDashboard = asyncHandler(async (req, res) => {
		const items = await repo.listPrices()
		const stats = computeMenuStats(items)
		res.render('admin_interface', {
			user: req.user.username,
			stats,
			categories: CATEGORIES,
			icons: ICONS,
			activeNav: 'dashboard',
		})
	})

	const renderProductsList = asyncHandler(async (req, res) => {
		const rawItems = await repo.listPrices()
		const items = rawItems.slice().sort((a, b) => {
			const orderA = CATEGORY_ORDER_MAP.has(a.category)
				? CATEGORY_ORDER_MAP.get(a.category)
				: CATEGORIES.length
			const orderB = CATEGORY_ORDER_MAP.has(b.category)
				? CATEGORY_ORDER_MAP.get(b.category)
				: CATEGORIES.length
			if (orderA !== orderB) {
				return orderA - orderB
			}
			return compareItems(a, b)
		})
		const stats = computeMenuStats(items)
		const groupedCategories = groupItemsByCategory(items)
		const uncategorizedItems = items.filter(
			(it) => !CATEGORY_ID_SET.has(it.category)
		)
		res.render('edit_products', {
			user: req.user.username,
			items,
			groupedCategories,
			uncategorizedItems,
			stats,
			categories: CATEGORIES,
			subcategories: SUBCATEGORIES,
			getCategoryLabel,
			icons: ICONS,
			isOutOfStock,
			formatPrice,
			getItemName,
			activeNav: 'products',
		})
	})

	const handleToggleProduct = asyncHandler(async (req, res) => {
		const id = typeof req.params.id === 'string' ? req.params.id.trim() : ''
		const field =
			req.body && typeof req.body.field === 'string'
				? req.body.field.trim()
				: ''
		const wantsJson =
			(req.get('accept') || '').includes('application/json') ||
			req.get('x-requested-with') === 'XMLHttpRequest'

		if (!isValidObjectId(id)) {
			if (wantsJson) {
				return res.status(404).json({ ok: false, error: 'Dish not found.' })
			}
			res.setFlash('error', 'Invalid dish identifier.')
			return res.redirect('/edit_products')
		}

		if (field !== 'recommended' && field !== 'available') {
			if (wantsJson) {
				return res.status(400).json({ ok: false, error: 'Invalid toggle field.' })
			}
			res.setFlash('error', 'Invalid update field.')
			return res.redirect('/edit_products')
		}

		const updated = await repo.togglePriceField(id, field)
		if (!updated) {
			if (wantsJson) {
				return res.status(404).json({ ok: false, error: 'Dish not found.' })
			}
			res.setFlash('error', 'Dish not found.')
			return res.redirect('/edit_products')
		}

		if (wantsJson) {
			return res.json({
				ok: true,
				id: updated.id,
				field,
				value: updated[field],
				available: updated.available,
				recommended: updated.recommended,
				priceText: isOutOfStock(updated) ? '' : formatPrice(updated),
			})
		}

		res.setFlash(
			'success',
			field === 'recommended'
				? updated.recommended
					? 'Marked as recommended.'
					: 'Removed from recommended.'
				: updated.available
					? 'Marked as in stock.'
					: 'Marked as out of stock.'
		)
		return res.redirect('/edit_products')
	})

	async function deleteProductById(deleteId, res) {
		if (!isValidObjectId(deleteId)) {
			res.setFlash('error', 'Invalid dish identifier.')
			return res.redirect('/edit_products')
		}

		const deleted = await repo.deletePriceById(deleteId)
		if (deleted) {
			res.setFlash('success', 'Dish deleted.')
		} else {
			res.setFlash('error', 'Dish not found or already deleted.')
		}
		return res.redirect('/edit_products')
	}

	const handleDeleteProduct = asyncHandler(async (req, res) => {
		const deleteId =
			req.body && typeof req.body.delete_ID === 'string'
				? req.body.delete_ID.trim()
				: ''
		return deleteProductById(deleteId, res)
	})

	const handleDeleteProductByParam = asyncHandler(async (req, res) => {
		const deleteId =
			typeof req.params.id === 'string' ? req.params.id.trim() : ''
		return deleteProductById(deleteId, res)
	})

	function renderAddProduct(req, res) {
		const qCat =
			req.query && typeof req.query.cat === 'string' ? req.query.cat : ''
		const qSub =
			req.query && typeof req.query.sub === 'string' ? req.query.sub : ''
		res.render('add_product', {
			user: req.user.username,
			item: createEmptyDishDraft({ category: qCat, subcategory: qSub }),
			errors: [],
			categories: CATEGORIES,
			subcategories: SUBCATEGORIES,
			icons: ICONS,
			formAction: '/add_product',
			submitLabel: 'Create Dish',
			isEdit: false,
			activeNav: 'add',
		})
	}

	const handleAddProduct = asyncHandler(async (req, res) => {
		const result = validateDishInput(req.body)
		if (!result.ok) {
			return res.status(400).render('add_product', {
				user: req.user.username,
				item: { id: '', ...result.value },
				errors: result.errors,
				categories: CATEGORIES,
				subcategories: SUBCATEGORIES,
				icons: ICONS,
				formAction: '/add_product',
				submitLabel: 'Create Dish',
				isEdit: false,
				activeNav: 'add',
			})
		}

		await repo.createPrice(result.value)
		res.setFlash('success', 'New dish added to the menu.')
		return res.redirect('/edit_products')
	})

	const renderEditProduct = asyncHandler(async (req, res) => {
		const id = req.params.id
		if (!isValidObjectId(id)) {
			return res.status(404).render('error', {
				status: 404,
				title: 'Dish Not Found',
				message: 'The requested dish identifier is not valid.',
				backHref: '/edit_products',
			})
		}

		const item = await repo.getPriceById(id)
		if (!item) {
			return res.status(404).render('error', {
				status: 404,
				title: 'Dish Not Found',
				message: 'This dish could not be found. It may have been deleted.',
				backHref: '/edit_products',
			})
		}

		return res.render('edit_product', {
			user: req.user.username,
			item,
			errors: [],
			categories: CATEGORIES,
			subcategories: SUBCATEGORIES,
			icons: ICONS,
			formAction: `/edit_products/${item.id}`,
			submitLabel: 'Save Changes',
			isEdit: true,
			activeNav: 'products',
		})
	})

	const handleUpdateProduct = asyncHandler(async (req, res) => {
		const id = req.params.id
		if (!isValidObjectId(id)) {
			return res.status(404).render('error', {
				status: 404,
				title: 'Dish Not Found',
				message: 'The requested dish identifier is not valid.',
				backHref: '/edit_products',
			})
		}

		const existing = await repo.getPriceById(id)
		if (!existing) {
			return res.status(404).render('error', {
				status: 404,
				title: 'Dish Not Found',
				message: 'This dish could not be found. It may have been deleted.',
				backHref: '/edit_products',
			})
		}

		const result = validateDishInput(req.body)
		if (!result.ok) {
			return res.status(400).render('edit_product', {
				user: req.user.username,
				item: { ...result.value, id: existing.id, _id: existing.id },
				errors: result.errors,
				categories: CATEGORIES,
				subcategories: SUBCATEGORIES,
				icons: ICONS,
				formAction: `/edit_products/${existing.id}`,
				submitLabel: 'Save Changes',
				isEdit: true,
				activeNav: 'products',
			})
		}

		await repo.updatePriceById(id, result.value)
		res.setFlash('success', 'Dish updated successfully.')
		return res.redirect(`/edit_products/${id}`)
	})

	const renderEditHomepage = asyncHandler(async (req, res) => {
		const homepage = await repo.getHomepage()
		res.render('edit_homepage', {
			user: req.user.username,
			homepage,
			errors: [],
			icons: ICONS,
			sanitizeTelHref,
			activeNav: 'homepage',
		})
	})

	const handleUpdateHomepage = asyncHandler(async (req, res) => {
		const result = validateHomepageInput(req.body)
		if (!result.ok) {
			const preservedTel =
				req.body && typeof req.body.tel === 'string'
					? req.body.tel.trim()
					: result.value.contact.tel
			const preservedTelDisplay =
				req.body && typeof req.body.tel_show === 'string'
					? req.body.tel_show.trim()
					: result.value.contact.telDisplay
			return res.status(400).render('edit_homepage', {
				user: req.user.username,
				homepage: {
					...result.value,
					contact: {
						...result.value.contact,
						tel: preservedTel,
						telDisplay: preservedTelDisplay,
					},
				},
				errors: result.errors,
				icons: ICONS,
				sanitizeTelHref,
				activeNav: 'homepage',
			})
		}

		await repo.upsertHomepage(result.value)
		res.setFlash('success', 'Homepage announcements and contact details saved.')
		return res.redirect('/edit_homepage')
	})

	return {
		renderLogin,
		handleLogin,
		renderLogoutConfirm,
		handleLogout,
		renderDashboard,
		renderProductsList,
		handleToggleProduct,
		handleDeleteProduct,
		handleDeleteProductByParam,
		renderAddProduct,
		handleAddProduct,
		renderEditProduct,
		handleUpdateProduct,
		renderEditHomepage,
		handleUpdateHomepage,
	}
}

module.exports = {
	createAdminController,
}
