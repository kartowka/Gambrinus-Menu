const express = require('express')
const { createAdminController } = require('../controllers/admin_controller')

function noStoreCache(_req, res, next) {
	res.set('Cache-Control', 'no-store')
	next()
}

function createAdminRoutes({
	repo,
	auth,
	csrf,
	rateLimiter,
	jwtSecret,
	isProd,
}) {
	const router = express.Router()
	const controller = createAdminController({ repo, csrf, jwtSecret, isProd })

	router.use(
		[
			'/login',
			'/logout',
			'/admin',
			'/edit_products',
			'/add_product',
			'/edit_homepage',
		],
		noStoreCache
	)

	router
		.route('/login')
		.get(auth.denyIfLoggedin, controller.renderLogin)
		.post(rateLimiter.middleware, csrf.verifyCsrf, controller.handleLogin)

	router
		.route('/logout')
		.get(controller.renderLogoutConfirm)
		.post(csrf.verifyCsrf, controller.handleLogout)

	router.get(
		'/admin',
		auth.allowIfLoggedin,
		auth.grantAccess('readAny', 'price_settings'),
		controller.renderDashboard
	)

	router
		.route('/edit_products')
		.get(
			auth.allowIfLoggedin,
			auth.grantAccess('readAny', 'price_settings'),
			controller.renderProductsList
		)
		.post(
			auth.allowIfLoggedin,
			auth.grantAccess('deleteAny', 'price_settings'),
			csrf.verifyCsrf,
			controller.handleDeleteProduct
		)

	router.post(
		'/edit_products/:id/delete',
		auth.allowIfLoggedin,
		auth.grantAccess('deleteAny', 'price_settings'),
		csrf.verifyCsrf,
		controller.handleDeleteProductByParam
	)

	router.post(
		'/edit_products/:id/toggle',
		auth.allowIfLoggedin,
		auth.grantAccess('updateAny', 'price_settings'),
		csrf.verifyCsrf,
		controller.handleToggleProduct
	)

	router
		.route('/edit_products/:id')
		.get(
			auth.allowIfLoggedin,
			auth.grantAccess('readAny', 'price_settings'),
			controller.renderEditProduct
		)
		.post(
			auth.allowIfLoggedin,
			auth.grantAccess('updateAny', 'price_settings'),
			csrf.verifyCsrf,
			controller.handleUpdateProduct
		)

	router
		.route('/add_product')
		.get(
			auth.allowIfLoggedin,
			auth.grantAccess('readAny', 'price_settings'),
			controller.renderAddProduct
		)
		.post(
			auth.allowIfLoggedin,
			auth.grantAccess('createAny', 'price_settings'),
			csrf.verifyCsrf,
			controller.handleAddProduct
		)

	router
		.route('/edit_homepage')
		.get(
			auth.allowIfLoggedin,
			auth.grantAccess('readAny', 'price_settings'),
			controller.renderEditHomepage
		)
		.post(
			auth.allowIfLoggedin,
			auth.grantAccess('updateAny', 'price_settings'),
			csrf.verifyCsrf,
			controller.handleUpdateHomepage
		)

	return router
}

module.exports = {
	createAdminRoutes,
}
