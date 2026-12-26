const express = require('express')
const { createPublicController } = require('../controllers/public_controller')

function noCacheHtml(_req, res, next) {
	res.set('Cache-Control', 'no-cache')
	next()
}

function createPublicRoutes({ repo }) {
	const router = express.Router()
	const controller = createPublicController({ repo })

	router.get('/', noCacheHtml, controller.renderHomepage)
	router.get('/accessibility', noCacheHtml, controller.renderAccessibility)
	router.get('/menu-hebrew', noCacheHtml, controller.renderMenu('he'))
	router.get('/menu-english', noCacheHtml, controller.renderMenu('en'))
	router.get('/menu-russian', noCacheHtml, controller.renderMenu('ru'))

	return router
}

module.exports = {
	createPublicRoutes,
}
