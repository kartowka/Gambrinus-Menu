const express = require('express')
const { createPublicRoutes } = require('./public_routes')
const { createAdminRoutes } = require('./admin_routes')

function createRoutes(deps) {
	const router = express.Router()

	router.use(createPublicRoutes(deps))
	router.use(createAdminRoutes(deps))

	return router
}

module.exports = {
	createRoutes,
}
