const fs = require('fs')
const path = require('path')
const asyncHandler = require('../lib/async_handler')
const { CATEGORIES, ICONS } = require('../lib/i18n')
const { computeMenuStats, isOutOfStock } = require('../lib/menu_helpers')
const {
	isValidObjectId,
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

const VIEWS_DIR = path.join(__dirname, '..', 'views')
const GENERIC_LOGIN_ERROR = 'Invalid username or password. Please try again.'

function createEmptyDishDraft() {
	return {
		id: '',
		category: 'starters',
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

	function renderLogin(req, res) {
		res.render('login', {
			error: null,
			username: '',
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

	function renderLogoutConfirm(req, res) {
		if (!res.locals.loggedInUser) {
			return res.redirect('/login')
		}
		if (fs.existsSync(path.join(VIEWS_DIR, 'logout.ejs'))) {
			return res.render('logout', {
				user: res.locals.loggedInUser.username,
				icons: ICONS,
			})
		}
		return res.render('error', {
			status: 200,
			title: 'Sign Out',
			message: 'Use the Sign out button in the admin panel to end your session.',
			backHref: '/admin',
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
		const items = await repo.listPrices()
		const stats = computeMenuStats(items)
		res.render('edit_products', {
			user: req.user.username,
			items,
			pr: items,
			stats,
			categories: CATEGORIES,
			icons: ICONS,
			isOutOfStock,
			activeNav: 'products',
		})
	})

	const handleDeleteProduct = asyncHandler(async (req, res) => {
		const deleteId =
			req.body && typeof req.body.delete_ID === 'string'
				? req.body.delete_ID.trim()
				: ''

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
	})

	function renderAddProduct(req, res) {
		res.render('add_product', {
			user: req.user.username,
			item: createEmptyDishDraft(),
			errors: [],
			categories: CATEGORIES,
			icons: ICONS,
			formAction: '/add_product',
			submitLabel: 'Add Dish',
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
				icons: ICONS,
				formAction: '/add_product',
				submitLabel: 'Add Dish',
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
			pr: item,
			errors: [],
			categories: CATEGORIES,
			icons: ICONS,
			formAction: `/edit_products/${item.id}`,
			submitLabel: 'Save Changes',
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
				pr: { ...result.value, id: existing.id, _id: existing.id },
				errors: result.errors,
				categories: CATEGORIES,
				icons: ICONS,
				formAction: `/edit_products/${existing.id}`,
				submitLabel: 'Save Changes',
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
			activeNav: 'homepage',
		})
	})

	const handleUpdateHomepage = asyncHandler(async (req, res) => {
		const result = validateHomepageInput(req.body)
		if (!result.ok) {
			return res.status(400).render('edit_homepage', {
				user: req.user.username,
				homepage: result.value,
				errors: result.errors,
				icons: ICONS,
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
		handleDeleteProduct,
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
