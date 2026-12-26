const POLICY = new Map([
	[
		'admin',
		new Map([
			[
				'price_settings',
				new Set(['readAny', 'createAny', 'updateAny', 'deleteAny']),
			],
		]),
	],
])

function can(role, action, resource) {
	if (
		typeof role !== 'string' ||
		typeof action !== 'string' ||
		typeof resource !== 'string'
	) {
		return false
	}
	const roleResources = POLICY.get(role)
	if (!roleResources) {
		return false
	}
	const allowedActions = roleResources.get(resource)
	if (!allowedActions) {
		return false
	}
	return allowedActions.has(action)
}

module.exports = {
	can,
	POLICY,
}
