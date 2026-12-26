const express = require('express')
const { createPublicController } = require('../controllers/public_controller')

function createPublicRoutes({ repo }) {
	const router = express.Router()
	const controller = createPublicController({ repo })

	router.get('/', controller.renderHomepage)
	router.get('/menu-hebrew', controller.renderMenu('he'))
	router.get('/menu-english', controller.renderMenu('en'))
	router.get('/menu-russian', controller.renderMenu('ru'))

	return router
}

module.exports = {
	createPublicRoutes,
}
