const { describe, it, before, after } = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const jwt = require('jsonwebtoken')
const { createApp } = require('../src/app')
const { createMemoryRepository } = require('../src/lib/repository')
const { createLoginRateLimiter } = require('../src/lib/rate_limit')
const {
	AUTH_COOKIE_NAME,
	hashPassword,
} = require('../src/controllers/auth_middleware')

const TEST_JWT_SECRET = 'integration-test-secret-at-least-32-chars'
const ADMIN_USERNAME = 'admin'
const ADMIN_PASSWORD = 'AdminPassword123!'
const VIEWER_USERNAME = 'viewer'
const VIEWER_PASSWORD = 'ViewerPassword123!'

const LEGACY_BEVERAGE_ID = '65f000000000000000000001'
const LEGACY_OOS_SEAFOOD_ID = '65f000000000000000000002'
const V2_STARTER_ID = '65f000000000000000000003'
const V2_FISH_ID = '65f000000000000000000004'
const V2_MEAT_ID = '65f000000000000000000005'
const V2_COCKTAIL_ID = '65f000000000000000000006'
const V2_DESSERT_ID = '65f000000000000000000007'
const V2_XSS_OOS_ID = '65f000000000000000000008'

class CookieJar {
	constructor() {
		this.map = new Map()
	}

	updateFromResponse(res) {
		const rawHeaders =
			typeof res.headers.getSetCookie === 'function'
				? res.headers.getSetCookie()
				: []
		for (const header of rawHeaders) {
			const parts = header.split(';').map((part) => part.trim())
			const first = parts[0] || ''
			const eqIdx = first.indexOf('=')
			if (eqIdx <= 0) {
				continue
			}
			const name = first.slice(0, eqIdx).trim()
			const value = first.slice(eqIdx + 1).trim()
			const attrs = parts.slice(1).map((a) => a.toLowerCase())
			const isCleared =
				value === '' ||
				attrs.some(
					(a) =>
						a === 'max-age=0' ||
						a.startsWith('expires=thu, 01 jan 1970')
				)
			if (isCleared) {
				this.map.delete(name)
			} else {
				this.map.set(name, value)
			}
		}
		return rawHeaders
	}

	get(name) {
		return this.map.get(name)
	}

	set(name, value) {
		this.map.set(name, value)
	}

	delete(name) {
		this.map.delete(name)
	}

	toHeader() {
		return Array.from(this.map.entries())
			.map(([k, v]) => `${k}=${v}`)
			.join('; ')
	}
}

function extractCsrfToken(html) {
	const match =
		html.match(/<input[^>]*name="_csrf"[^>]*value="([^"]+)"/i) ||
		html.match(/<input[^>]*value="([^"]+)"[^>]*name="_csrf"/i)
	return match ? match[1] : ''
}

function assertNoInlineScripts(html, contextLabel) {
	const inlineScriptRegex = /<script(?![^>]*\bsrc=)[^>]*>/i
	assert.equal(
		inlineScriptRegex.test(html),
		false,
		`Unexpected inline <script> found in ${contextLabel}`
	)
}

function encodeFormFields(entries) {
	const params = new URLSearchParams()
	for (const [key, value] of entries) {
		params.append(key, value)
	}
	return params.toString()
}

async function startTestServer(app) {
	const server = http.createServer(app)
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
	const { port } = server.address()
	return {
		server,
		baseUrl: `http://127.0.0.1:${port}`,
		close: () =>
			new Promise((resolve, reject) => {
				if (typeof server.closeAllConnections === 'function') {
					server.closeAllConnections()
				}
				server.close((err) => (err ? reject(err) : resolve()))
			}),
	}
}

async function buildSeedPrices() {
	return [
		// Legacy v1 doc with "bevarage" typo and string recommended
		{
			_id: LEGACY_BEVERAGE_ID,
			tag: 'bevarage',
			price: '28/30',
			recommended: 'true',
			he_name: 'בירה מהחבית',
			en_name: 'Draft Beer',
			ru_name: 'Разливное пиво',
			he_description: ['   ', 'גולדסטאר או הייניקן'],
			en_description: ['Goldstar or Heineken'],
			ru_description: ['Голдстар или Хайнекен'],
		},
		// Legacy v1 doc with "out of stock" string price
		{
			_id: LEGACY_OOS_SEAFOOD_ID,
			tag: 'seafood',
			price: 'out of stock',
			recommended: 'false',
			he_name: 'סרטן הים',
			en_name: 'Sea Crab',
			ru_name: 'Морской краб',
			he_description: ['סרטן שלם'],
			en_description: ['Whole crab'],
			ru_description: ['Целый краб'],
		},
		// v2 docs across remaining categories
		{
			_id: V2_STARTER_ID,
			category: 'starters',
			price: '50',
			available: true,
			recommended: true,
			sortOrder: 1,
			translations: {
				he: { name: 'סלט גמברינוס', description: ['ירקות טריים וגבינה בולגרית'] },
				en: { name: 'Gambrinus Salad', description: ['Fresh vegetables with feta'] },
				ru: { name: 'Салат Гамбринус', description: ['Свежие овощи и сыр фета'] },
			},
			schemaVersion: 2,
		},
		{
			_id: V2_FISH_ID,
			category: 'fish',
			price: '95',
			available: true,
			recommended: false,
			sortOrder: 1,
			translations: {
				he: { name: 'דניס בתנור', description: ['מוגש עם תפוחי אדמה'] },
				en: { name: 'Oven Baked Sea Bream', description: ['Served with potatoes'] },
				ru: { name: 'Дэнис в печи', description: ['Подается с картошкой'] },
			},
			schemaVersion: 2,
		},
		{
			_id: V2_MEAT_ID,
			category: 'meat',
			price: '100/170',
			available: true,
			recommended: true,
			sortOrder: 1,
			translations: {
				he: { name: 'אנטריקוט מיושן', description: ['350/650 גר׳'] },
				en: { name: 'Aged Entrecote', description: ['350/650g'] },
				ru: { name: 'Выдержанный антрекот', description: ['350/650г'] },
			},
			schemaVersion: 2,
		},
		{
			_id: V2_COCKTAIL_ID,
			category: 'cocktails',
			price: '45',
			available: true,
			recommended: false,
			sortOrder: 1,
			translations: {
				he: {
					name: 'על בסיס וודקה',
					description: ['״רפסודיה״', 'וודקה, אפרסק, לימון'],
				},
				en: {
					name: 'Vodka Based',
					description: ['"Rhapsody"', 'Vodka, peach, lemon'],
				},
				ru: {
					name: 'На основе водки',
					description: ['"Рапсодия"', 'Водка, персик, лимон'],
				},
			},
			schemaVersion: 2,
		},
		{
			_id: V2_DESSERT_ID,
			category: 'desserts',
			price: '35',
			available: true,
			recommended: false,
			sortOrder: 1,
			translations: {
				he: { name: 'פאי אגוזים', description: [] },
				en: { name: 'Walnut Pie', description: [] },
				ru: { name: 'Ореховый пай', description: [] },
			},
			schemaVersion: 2,
		},
		// v2 unavailable dish with preserved numeric price + XSS payload
		{
			_id: V2_XSS_OOS_ID,
			category: 'starters',
			price: '85',
			available: false,
			recommended: false,
			sortOrder: 9,
			translations: {
				he: {
					name: 'מנת בדיקה <script>alert(1)</script>',
					description: ['תיאור <script>alert(1)</script>'],
				},
				en: {
					name: 'XSS Test <script>alert(1)</script>',
					description: ['Note <script>alert(1)</script>'],
				},
				ru: {
					name: 'Тест XSS <script>alert(1)</script>',
					description: ['Описание <script>alert(1)</script>'],
				},
			},
			schemaVersion: 2,
		},
	]
}

function buildLegacyHomepage() {
	return {
		_id: '65f000000000000000000100',
		he_description: ['ברוכים הבאים לגמברינוס <script>alert(1)</script>'],
		en_description: ['Welcome to Gambrinus <script>alert(1)</script>'],
		ru_description: ['Добро пожаловать <script>alert(1)</script>'],
		contact_details: ['שדרות בני ברית פינת בגין, אשדוד'],
		tel: '+972-8-8655719',
		tel_show: '08-8655719',
	}
}

async function createSeededContext({
	isProd = false,
	homepage = buildLegacyHomepage(),
	prices = null,
	rateLimiter = createLoginRateLimiter(),
	isReady = () => true,
} = {}) {
	const [adminHash, viewerHash, defaultPrices] = await Promise.all([
		hashPassword(ADMIN_PASSWORD),
		hashPassword(VIEWER_PASSWORD),
		prices ? Promise.resolve(prices) : buildSeedPrices(),
	])
	const repo = createMemoryRepository({
		prices: defaultPrices,
		homepage,
		users: [
			{
				_id: '65f000000000000000000901',
				username: ADMIN_USERNAME,
				password: adminHash,
				role: 'admin',
				tokenVersion: 0,
			},
			{
				_id: '65f000000000000000000902',
				username: VIEWER_USERNAME,
				password: viewerHash,
				role: 'viewer',
				tokenVersion: 0,
			},
		],
	})
	const app = createApp({
		repo,
		jwtSecret: TEST_JWT_SECRET,
		isProd,
		trustProxy: 1,
		rateLimiter,
		isReady,
	})
	const srv = await startTestServer(app)
	return { ...srv, repo, app }
}

async function fetchWithJar(baseUrl, jar, reqPath, options = {}) {
	const headers = new Headers(options.headers || {})
	const cookieHeader = jar ? jar.toHeader() : ''
	if (cookieHeader && !headers.has('cookie')) {
		headers.set('cookie', cookieHeader)
	}
	const res = await fetch(`${baseUrl}${reqPath}`, {
		...options,
		headers,
		redirect: 'manual',
	})
	const setCookies = jar ? jar.updateFromResponse(res) : []
	return { res, setCookies }
}

async function loginAs(baseUrl, jar, username, password, extraHeaders = {}) {
	const { res: getRes } = await fetchWithJar(baseUrl, jar, '/login', {
		headers: extraHeaders,
	})
	assert.equal(getRes.status, 200)
	const loginHtml = await getRes.text()
	const csrfToken = extractCsrfToken(loginHtml)
	assert.ok(csrfToken, 'Expected CSRF token on GET /login')

	const body = encodeFormFields([
		['_csrf', csrfToken],
		['username', username],
		['password', password],
	])
	const { res: postRes, setCookies } = await fetchWithJar(
		baseUrl,
		jar,
		'/login',
		{
			method: 'POST',
			headers: {
				'content-type': 'application/x-www-form-urlencoded',
				...extraHeaders,
			},
			body,
		}
	)
	return { res: postRes, setCookies, preLoginCsrf: csrfToken }
}

describe('HTTP Integration: Public routes, trilingual rendering, XSS, and empty homepage', () => {
	let ctx

	before(async () => {
		ctx = await createSeededContext()
	})

	after(async () => {
		await ctx.close()
	})

	it('serves HEAD / and GET / in Hebrew RTL with Google meta, bg_pc.jpg, escaped XSS, and no inline scripts', async () => {
		const headRes = await fetch(`${ctx.baseUrl}/`, { method: 'HEAD' })
		assert.equal(headRes.status, 200)

		const res = await fetch(`${ctx.baseUrl}/`)
		assert.equal(res.status, 200)
		const html = await res.text()

		assert.ok(html.includes('<html lang="he" dir="rtl">'))
		assert.ok(
			html.includes(
				'name="google-site-verification" content="pp0GzWLAfGvRMh13SL9kLuxT_gnhFkCOlVOBObRtuEA"'
			)
		)
		assert.ok(html.includes('/img/bg_pc.jpg'))
		assert.ok(html.includes('href="/menu-hebrew"'))
		assert.ok(html.includes('href="/menu-english"'))
		assert.ok(html.includes('href="/menu-russian"'))
		assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
		assert.equal(html.includes('<script>alert(1)</script>'), false)
		assertNoInlineScripts(html, 'GET /')
	})

	it('switches homepage language for ?lang=en, ?lang=ru, and falls back safely on ?lang=constructor', async () => {
		const enRes = await fetch(`${ctx.baseUrl}/?lang=en`)
		assert.equal(enRes.status, 200)
		const enHtml = await enRes.text()
		assert.ok(enHtml.includes('<html lang="en" dir="ltr">'))
		assert.ok(enHtml.includes('Welcome to Gambrinus'))

		const ruRes = await fetch(`${ctx.baseUrl}/?lang=ru`)
		assert.equal(ruRes.status, 200)
		const ruHtml = await ruRes.text()
		assert.ok(ruHtml.includes('<html lang="ru" dir="ltr">'))
		assert.ok(ruHtml.includes('Добро пожаловать'))

		const protoRes = await fetch(`${ctx.baseUrl}/?lang=constructor`)
		assert.equal(protoRes.status, 200)
		const protoHtml = await protoRes.text()
		assert.ok(protoHtml.includes('<html lang="he" dir="rtl">'))
	})

	it('renders /menu-hebrew, /menu-english, and /menu-russian with all 7 categories, bidi prices, universal Recommended, and zero OOS shekel', async () => {
		const cases = [
			{
				path: '/menu-hebrew',
				langAttr: '<html lang="he" dir="rtl">',
				recBadge: 'מומלץ',
				oosLabel: 'אזל מהמלאי',
				legacyBeverageName: 'בירה מהחבית',
			},
			{
				path: '/menu-english',
				langAttr: '<html lang="en" dir="ltr">',
				recBadge: 'Recommended',
				oosLabel: 'Out of stock',
				legacyBeverageName: 'Draft Beer',
			},
			{
				path: '/menu-russian',
				langAttr: '<html lang="ru" dir="ltr">',
				recBadge: 'Рекомендуем',
				oosLabel: 'Нет в наличии',
				legacyBeverageName: 'Разливное пиво',
			},
		]

		for (const testCase of cases) {
			const res = await fetch(`${ctx.baseUrl}${testCase.path}`)
			assert.equal(res.status, 200, `Expected 200 on ${testCase.path}`)
			const html = await res.text()

			assert.ok(html.includes(testCase.langAttr))
			for (const catId of [
				'starters',
				'seafood',
				'fish',
				'meat',
				'beverage',
				'cocktails',
				'desserts',
			]) {
				assert.ok(
					html.includes(`data-category-section="${catId}"`),
					`Missing category ${catId} on ${testCase.path}`
				)
			}

			// Legacy "bevarage" doc normalized under beverages
			assert.ok(html.includes(testCase.legacyBeverageName))
			// Dual price bidi-isolated
			assert.ok(
				html.includes('<span class="pub-price-value" dir="ltr">100/170₪</span>')
			)
			// Out-of-stock handling: never append ₪ to out of stock or unavailable numeric price
			assert.ok(html.includes(testCase.oosLabel))
			assert.equal(html.includes('out of stock₪'), false)
			assert.equal(html.includes('85₪'), false)
			// Universal Recommended copy, never Chef Recommended / מומלץ השף
			assert.ok(html.includes(testCase.recBadge))
			assert.equal(html.includes('מומלץ השף'), false)
			assert.equal(html.includes('Chef Recommended'), false)
			// XSS escaped
			assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
			assert.equal(html.includes('<script>alert(1)</script>'), false)
			// Modern assets only, no dead legacy libs or inline scripts
			assert.ok(html.includes('/css/public.css'))
			assert.ok(html.includes('/js/public.js'))
			assert.equal(html.includes('bootstrap'), false)
			assert.equal(html.includes('jquery'), false)
			assert.equal(html.includes('accessibility.min.js'), false)
			assert.equal(html.includes('showtheway.io/w.js'), false)
			assertNoInlineScripts(html, testCase.path)
		}
	})

	it('renders homepage and menus gracefully with Ashdod defaults when homepages collection is empty', async () => {
		const emptyCtx = await createSeededContext({ homepage: null })
		try {
			const res = await fetch(`${emptyCtx.baseUrl}/`)
			assert.equal(res.status, 200)
			const html = await res.text()
			assert.ok(html.includes('08-8655719'))
			assert.ok(html.includes('href="tel:+972-8-8655719"'))
			assert.equal(html.includes('id="updates"'), false)

			const menuRes = await fetch(`${emptyCtx.baseUrl}/menu-english`)
			assert.equal(menuRes.status, 200)
		} finally {
			await emptyCtx.close()
		}
	})

	it('renders built-in accessibility toolbar on all public pages and serves trilingual IS 5568 /accessibility statement', async () => {
		const pageCases = [
			{ path: '/', langAttr: 'lang="he" dir="rtl"', statementHref: 'href="/accessibility"', buttonLabel: 'תפריט נגישות' },
			{ path: '/menu-hebrew', langAttr: 'lang="he" dir="rtl"', statementHref: 'href="/accessibility"', buttonLabel: 'תפריט נגישות' },
			{ path: '/menu-english', langAttr: 'lang="en" dir="ltr"', statementHref: 'href="/accessibility?lang=en"', buttonLabel: 'Accessibility menu' },
			{ path: '/menu-russian', langAttr: 'lang="ru" dir="ltr"', statementHref: 'href="/accessibility?lang=ru"', buttonLabel: 'Меню доступности' },
		]
		for (const c of pageCases) {
			const res = await fetch(`${ctx.baseUrl}${c.path}`)
			assert.equal(res.status, 200, `Expected 200 on ${c.path}`)
			const html = await res.text()
			assert.ok(html.includes(c.langAttr))
			assert.ok(html.includes('data-a11y-toggle'), `Missing a11y trigger on ${c.path}`)
			assert.ok(html.includes('id="a11y-drawer"'), `Missing a11y drawer on ${c.path}`)
			assert.ok(html.includes(c.buttonLabel), `Missing localized a11y label on ${c.path}`)
			assert.ok(html.includes(c.statementHref), `Missing localized statement link on ${c.path}`)
			assertNoInlineScripts(html, c.path)
		}

		const statementCases = [
			{ path: '/accessibility', langAttr: 'lang="he" dir="rtl"', heading: 'הצהרת נגישות', standard: '5568' },
			{ path: '/accessibility?lang=en', langAttr: 'lang="en" dir="ltr"', heading: 'Accessibility Statement', standard: 'IS 5568' },
			{ path: '/accessibility?lang=ru', langAttr: 'lang="ru" dir="ltr"', heading: 'Заявление о доступности', standard: 'IS 5568' },
		]
		for (const s of statementCases) {
			const res = await fetch(`${ctx.baseUrl}${s.path}`)
			assert.equal(res.status, 200, `Expected 200 on ${s.path}`)
			assert.equal(res.headers.get('cache-control'), 'no-cache')
			const html = await res.text()
			assert.ok(html.includes(s.langAttr))
			assert.ok(html.includes(s.heading))
			assert.ok(html.includes(s.standard))
			assert.ok(html.includes('data-a11y-toggle'))
			assertNoInlineScripts(html, s.path)
		}
	})
})

describe('HTTP Integration: Security boundaries, headers, static isolation, JWT, CSRF, rate limiting, and 500 redaction', () => {
	let ctx

	before(async () => {
		ctx = await createSeededContext()
	})

	after(async () => {
		await ctx.close()
	})

	it('redirects unauthenticated GETs to /login and rejects unauthenticated POSTs with zero mutation', async () => {
		const getPaths = [
			'/admin',
			'/edit_products',
			`/edit_products/${V2_STARTER_ID}`,
			'/add_product',
			'/edit_homepage',
		]
		for (const p of getPaths) {
			const res = await fetch(`${ctx.baseUrl}${p}`, { redirect: 'manual' })
			assert.equal(res.status, 302, `Expected 302 on GET ${p}`)
			assert.equal(res.headers.get('location'), '/login')
		}

		const countBefore = (await ctx.repo.listPrices()).length
		const homepageBefore = await ctx.repo.getHomepage()

		const postCases = [
			{
				path: '/add_product',
				body: 'category=starters&he_name=Injected&price=10',
			},
			{
				path: `/edit_products/${V2_STARTER_ID}`,
				body: 'category=starters&he_name=Hacked&price=1',
			},
			{
				path: '/edit_products',
				body: `delete_ID=${V2_STARTER_ID}`,
			},
			{
				path: `/edit_products/${V2_STARTER_ID}/delete`,
				body: '',
			},
			{
				path: '/edit_homepage',
				body: 'he_description=Defaced&tel=%2B972-8-1111111',
			},
		]
		for (const c of postCases) {
			const res = await fetch(`${ctx.baseUrl}${c.path}`, {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: c.body,
				redirect: 'manual',
			})
			assert.equal(res.status, 401, `Expected 401 on unauth POST ${c.path}`)
		}

		assert.equal((await ctx.repo.listPrices()).length, countBefore)
		const starterAfter = await ctx.repo.getPriceById(V2_STARTER_ID)
		assert.equal(starterAfter.translations.he.name, 'סלט גמברינוס')
		assert.deepEqual(await ctx.repo.getHomepage(), homepageBefore)
	})

	it('enforces HMAC session-bound CSRF (403 on missing, mismatched, and unsigned cookie-tossed tokens)', async () => {
		const jar = new CookieJar()
		const login = await loginAs(
			ctx.baseUrl,
			jar,
			ADMIN_USERNAME,
			ADMIN_PASSWORD
		)
		assert.equal(login.res.status, 302)
		const countBefore = (await ctx.repo.listPrices()).length

		// Missing _csrf
		const missing = await fetchWithJar(ctx.baseUrl, jar, '/add_product', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: 'category=starters&he_name=NoCsrf&price=20',
		})
		assert.equal(missing.res.status, 403)

		// Mismatched _csrf
		const mismatched = await fetchWithJar(
			ctx.baseUrl,
			jar,
			`/edit_products/${V2_STARTER_ID}`,
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: '_csrf=wrong-token&category=starters&he_name=WrongCsrf&price=20',
			}
		)
		assert.equal(mismatched.res.status, 403)

		// Unsigned cookie-tossed _csrf (cookie === body, but not validly HMAC-signed)
		const tossedJar = new CookieJar()
		tossedJar.set(AUTH_COOKIE_NAME, jar.get(AUTH_COOKIE_NAME))
		tossedJar.set('_csrf', 'forged-unsigned-token.deadbeef')
		const tossed = await fetchWithJar(ctx.baseUrl, tossedJar, '/edit_products', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: `_csrf=forged-unsigned-token.deadbeef&delete_ID=${V2_STARTER_ID}`,
		})
		assert.equal(tossed.res.status, 403)

		// Missing _csrf on POST /edit_homepage and POST /logout
		const noHomeCsrf = await fetchWithJar(ctx.baseUrl, jar, '/edit_homepage', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: 'he_description=Blocked',
		})
		assert.equal(noHomeCsrf.res.status, 403)

		const noLogoutCsrf = await fetchWithJar(ctx.baseUrl, jar, '/logout', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: '',
		})
		assert.equal(noLogoutCsrf.res.status, 403)

		assert.equal((await ctx.repo.listPrices()).length, countBefore)
	})

	it('clears stale, tampered, and alg:none JWT cookies gracefully on public pages and blocks /admin', async () => {
		const algNoneHeader = Buffer.from(
			JSON.stringify({ alg: 'none', typ: 'JWT' })
		).toString('base64url')
		const algNonePayload = Buffer.from(
			JSON.stringify({ userId: '65f000000000000000000901', tokenVersion: 0 })
		).toString('base64url')
		const algNoneToken = `${algNoneHeader}.${algNonePayload}.`
		const expiredToken = jwt.sign(
			{ userId: '65f000000000000000000901', tokenVersion: 0 },
			TEST_JWT_SECRET,
			{ algorithm: 'HS256', expiresIn: -10 }
		)
		const tamperedToken = 'not.a.valid-jwt'

		for (const badToken of [algNoneToken, expiredToken, tamperedToken]) {
			const pubRes = await fetch(`${ctx.baseUrl}/menu-hebrew`, {
				headers: { cookie: `${AUTH_COOKIE_NAME}=${badToken}` },
				redirect: 'manual',
			})
			assert.equal(pubRes.status, 200)
			const pubSetCookies = pubRes.headers.getSetCookie()
			assert.ok(
				pubSetCookies.some(
					(c) =>
						c.startsWith(`${AUTH_COOKIE_NAME}=;`) &&
						c.toLowerCase().includes('expires=thu, 01 jan 1970')
				),
				'Expected invalid JWT cookie to be cleared on public route'
			)

			const admRes = await fetch(`${ctx.baseUrl}/admin`, {
				headers: { cookie: `${AUTH_COOKIE_NAME}=${badToken}` },
				redirect: 'manual',
			})
			assert.equal(admRes.status, 302)
			assert.equal(admRes.headers.get('location'), '/login')
		}
	})

	it('isolates static mounts: exposes only src/assets and returns 404 for /views, /src, /scripts, and .env paths', async () => {
		const blockedPaths = [
			'/views/homepage.ejs',
			'/views/menus/first_version/menu-hebrew1.ejs',
			'/views/menus/first_version/menu-hebrew.ejs',
			'/src/server.js',
			'/src/.env',
			'/.env',
			'/scripts/dist/accessibility.min.js',
			'/scripts/migrate-v2.js',
		]
		for (const p of blockedPaths) {
			const res = await fetch(`${ctx.baseUrl}${p}`, { redirect: 'manual' })
			assert.equal(res.status, 404, `Expected 404 on blocked path ${p}`)
		}

		const allowedAssets = [
			'/img/bg_pc.jpg',
			'/fonts/Durwent.ttf',
			'/css/public.css',
			'/css/admin.css',
			'/js/public.js',
			'/js/admin.js',
		]
		for (const p of allowedAssets) {
			const res = await fetch(`${ctx.baseUrl}${p}`, { redirect: 'manual' })
			assert.equal(res.status, 200, `Expected 200 on allowed asset ${p}`)
		}
	})

	it('emits strict CSP, security headers, Cache-Control: no-store on admin routes, no X-Powered-By, and conditional HSTS', async () => {
		const pubRes = await fetch(`${ctx.baseUrl}/menu-english`)
		assert.equal(pubRes.status, 200)
		const csp = pubRes.headers.get('content-security-policy') || ''
		assert.ok(csp.includes("default-src 'self'"))
		assert.ok(csp.includes("script-src 'self'"))
		assert.ok(csp.includes("frame-ancestors 'none'"))
		assert.ok(csp.includes("object-src 'none'"))
		assert.ok(csp.includes("base-uri 'self'"))
		assert.ok(csp.includes("form-action 'self'"))
		assert.equal(pubRes.headers.get('x-content-type-options'), 'nosniff')
		assert.equal(pubRes.headers.get('x-frame-options'), 'DENY')
		assert.equal(
			pubRes.headers.get('referrer-policy'),
			'strict-origin-when-cross-origin'
		)
		assert.equal(
			pubRes.headers.get('permissions-policy'),
			'camera=(), microphone=(), geolocation=()'
		)
		assert.equal(pubRes.headers.get('x-powered-by'), null)
		assert.equal(pubRes.headers.get('strict-transport-security'), null)

		const loginRes = await fetch(`${ctx.baseUrl}/login`)
		assert.equal(loginRes.headers.get('cache-control'), 'no-store')

		// Conditional HSTS + Secure cookie under isProd: true
		const prodCtx = await createSeededContext({ isProd: true })
		try {
			const httpRes = await fetch(`${prodCtx.baseUrl}/`)
			assert.equal(httpRes.headers.get('strict-transport-security'), null)

			const httpsRes = await fetch(`${prodCtx.baseUrl}/`, {
				headers: { 'x-forwarded-proto': 'https' },
			})
			assert.equal(
				httpsRes.headers.get('strict-transport-security'),
				'max-age=31536000; includeSubDomains'
			)

			const prodJar = new CookieJar()
			const login = await loginAs(
				prodCtx.baseUrl,
				prodJar,
				ADMIN_USERNAME,
				ADMIN_PASSWORD,
				{ 'x-forwarded-proto': 'https' }
			)
			assert.equal(login.res.status, 302)
			const authCookie = login.setCookies.find((c) =>
				c.startsWith(`${AUTH_COOKIE_NAME}=`)
			)
			assert.ok(authCookie)
			assert.ok(authCookie.includes('HttpOnly'))
			assert.ok(authCookie.includes('SameSite=Lax'))
			assert.ok(authCookie.includes('Secure'))
		} finally {
			await prodCtx.close()
		}
	})

	it('returns generic 401 for nonexistent vs wrong password, ignores external Referer, and returns 429 with Retry-After', async () => {
		const rlCtx = await createSeededContext({
			rateLimiter: createLoginRateLimiter({
				maxAttempts: 3,
				maxUsernameAttempts: 10,
				windowMs: 60_000,
			}),
		})
		try {
			const jar1 = new CookieJar()
			const badUser = await loginAs(
				rlCtx.baseUrl,
				jar1,
				'nonexistent-user',
				'WrongPassword!',
				{ referer: 'https://evil.example/steal' }
			)
			assert.equal(badUser.res.status, 401)
			const badUserHtml = await badUser.res.text()
			assert.ok(
				badUserHtml.includes('Invalid username or password. Please try again.')
			)
			assert.equal(badUser.res.headers.get('location'), null)

			const jar2 = new CookieJar()
			const badPass = await loginAs(
				rlCtx.baseUrl,
				jar2,
				ADMIN_USERNAME,
				'WrongPassword!',
				{ referer: 'https://evil.example/steal' }
			)
			assert.equal(badPass.res.status, 401)
			const badPassHtml = await badPass.res.text()
			assert.ok(
				badPassHtml.includes('Invalid username or password. Please try again.')
			)

			// 3rd failure reaches threshold
			const fail3 = await loginAs(
				rlCtx.baseUrl,
				jar2,
				ADMIN_USERNAME,
				'WrongPassword!'
			)
			assert.equal(fail3.res.status, 401)

			// 4th attempt is rate-limited with 429 + Retry-After
			const rateLimited = await loginAs(
				rlCtx.baseUrl,
				jar2,
				ADMIN_USERNAME,
				ADMIN_PASSWORD
			)
			assert.equal(rateLimited.res.status, 429)
			const retryAfter = Number(rateLimited.res.headers.get('retry-after'))
			assert.ok(
				Number.isFinite(retryAfter) && retryAfter > 0,
				`Expected positive numeric Retry-After header, got ${retryAfter}`
			)
			const rlHtml = await rateLimited.res.text()
			assert.ok(rlHtml.includes('Too many login attempts'))
		} finally {
			await rlCtx.close()
		}
	})

	it('keeps GET /logout non-mutating and revokes tokenVersion strictly via CSRF-protected POST /logout', async () => {
		// Unauthenticated GET /logout redirects to /login
		const unauthLogout = await fetch(`${ctx.baseUrl}/logout`, {
			redirect: 'manual',
		})
		assert.equal(unauthLogout.status, 302)
		assert.equal(unauthLogout.headers.get('location'), '/login')

		// Sign in and capture JWT
		const jar = new CookieJar()
		const login = await loginAs(
			ctx.baseUrl,
			jar,
			ADMIN_USERNAME,
			ADMIN_PASSWORD
		)
		assert.equal(login.res.status, 302)
		const capturedToken = jar.get(AUTH_COOKIE_NAME)
		assert.ok(capturedToken)

		// GET /logout renders confirmation form and does NOT invalidate JWT
		const { res: confirmRes } = await fetchWithJar(ctx.baseUrl, jar, '/logout')
		assert.equal(confirmRes.status, 200)
		assert.equal(confirmRes.headers.get('cache-control'), 'no-store')
		const confirmHtml = await confirmRes.text()
		assert.ok(confirmHtml.includes('action="/logout"'))
		assertNoInlineScripts(confirmHtml, 'GET /logout')
		const logoutCsrf = extractCsrfToken(confirmHtml)
		assert.ok(logoutCsrf)

		// Captured JWT still works on GET /admin
		const stillValid = await fetch(`${ctx.baseUrl}/admin`, {
			headers: { cookie: `${AUTH_COOKIE_NAME}=${capturedToken}` },
			redirect: 'manual',
		})
		assert.equal(stillValid.status, 200)

		// POST /logout with valid CSRF revokes tokenVersion and clears cookie
		const { res: postLogoutRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/logout',
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([['_csrf', logoutCsrf]]),
			}
		)
		assert.equal(postLogoutRes.status, 302)
		assert.equal(postLogoutRes.headers.get('location'), '/login')
		assert.equal(jar.get(AUTH_COOKIE_NAME), undefined)

		// Replaying the captured old JWT is now rejected (tokenVersion incremented)
		const replayed = await fetch(`${ctx.baseUrl}/admin`, {
			headers: { cookie: `${AUTH_COOKIE_NAME}=${capturedToken}` },
			redirect: 'manual',
		})
		assert.equal(replayed.status, 302)
		assert.equal(replayed.headers.get('location'), '/login')
	})

	it('preserves flash cookie across static assets and HEAD requests, renders escaped, and clears on first GET', async () => {
		const jar = new CookieJar()
		const login = await loginAs(
			ctx.baseUrl,
			jar,
			ADMIN_USERNAME,
			ADMIN_PASSWORD
		)
		assert.equal(login.res.status, 302)

		const { res: addFormRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/add_product'
		)
		const csrf = extractCsrfToken(await addFormRes.text())

		const { res: addPostRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/add_product',
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([
					['_csrf', csrf],
					['category', 'desserts'],
					['price', '40'],
					['available', 'true'],
					['he_name', 'עוגת פלאש'],
					['en_name', 'Flash Cake'],
				]),
			}
		)
		assert.equal(addPostRes.status, 302)
		assert.equal(addPostRes.headers.get('location'), '/edit_products')
		assert.ok(jar.get('_flash'), 'Expected _flash cookie to be set')

		// Static asset request must not consume _flash
		const { res: cssRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/css/admin.css'
		)
		assert.equal(cssRes.status, 200)
		assert.ok(jar.get('_flash'), 'Static asset request must not consume _flash')

		// HEAD request must not consume _flash
		const { res: headRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products',
			{ method: 'HEAD' }
		)
		assert.equal(headRes.status, 200)
		assert.ok(jar.get('_flash'), 'HEAD request must not consume _flash')

		// First GET consumes and renders the flash message
		const { res: firstGet } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products'
		)
		assert.equal(firstGet.status, 200)
		const firstHtml = await firstGet.text()
		assert.ok(firstHtml.includes('New dish added to the menu.'))
		assert.equal(jar.get('_flash'), undefined)

		// Second GET no longer shows the consumed flash message
		const { res: secondGet } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products'
		)
		const secondHtml = await secondGet.text()
		assert.equal(secondHtml.includes('New dish added to the menu.'), false)
	})

	it('catches async repo failures cleanly via asyncHandler and redacts secrets from 500 error responses', async () => {
		const brokenRepo = {
			async listPrices() {
				throw new Error(
					'MongoNetworkError: failed at mongodb+srv://admin:supersecret@cluster.net/db'
				)
			},
			async getHomepage() {
				throw new Error(
					'MongoNetworkError: failed at mongodb+srv://admin:supersecret@cluster.net/db'
				)
			},
			async findUserById() {
				return null
			},
		}
		const app = createApp({
			repo: brokenRepo,
			jwtSecret: TEST_JWT_SECRET,
			isProd: false,
		})
		const srv = await startTestServer(app)
		const origError = console.error
		const logged = []
		console.error = (...args) => logged.push(args.join(' '))
		try {
			const res = await fetch(`${srv.baseUrl}/menu-hebrew`)
			assert.equal(res.status, 500)
			const html = await res.text()
			assert.ok(html.includes('Something Went Wrong'))
			assert.equal(html.includes('supersecret'), false)
			assert.equal(html.includes('mongodb+srv://'), false)
			assert.equal(html.includes('MongoNetworkError'), false)
			assert.ok(
				logged.some((line) => line.includes('mongodb+srv://***@cluster.net/db'))
			)
			assert.equal(
				logged.some((line) => line.includes('supersecret')),
				false
			)
		} finally {
			console.error = origError
			await srv.close()
		}
	})

	it('enforces RBAC: denies non-admin role with 403 on admin routes', async () => {
		const jar = new CookieJar()
		const login = await loginAs(
			ctx.baseUrl,
			jar,
			VIEWER_USERNAME,
			VIEWER_PASSWORD
		)
		assert.equal(login.res.status, 302)

		const { res: dashRes } = await fetchWithJar(ctx.baseUrl, jar, '/admin')
		assert.equal(dashRes.status, 403)

		const { res: addRes } = await fetchWithJar(ctx.baseUrl, jar, '/add_product', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: 'category=starters&he_name=Denied',
		})
		assert.equal(addRes.status, 403)
	})

	it('fails closed (403) when a user document has a missing or non-string role', async () => {
		const [rolelessHash, malformedRoleHash] = await Promise.all([
			hashPassword('RolelessPass123!'),
			hashPassword('MalformedRole123!'),
		])
		const repo = createMemoryRepository({
			prices: [],
			homepage: buildLegacyHomepage(),
			users: [
				{
					_id: '65f000000000000000000911',
					username: 'roleless',
					password: rolelessHash,
					tokenVersion: 0,
				},
				{
					_id: '65f000000000000000000912',
					username: 'badrole',
					password: malformedRoleHash,
					role: ['admin'],
					tokenVersion: 0,
				},
			],
		})
		const normalizedRoleless = await repo.findUserByUsername('roleless')
		const normalizedBadRole = await repo.findUserByUsername('badrole')
		assert.equal(normalizedRoleless.role, '')
		assert.equal(normalizedBadRole.role, '')

		const app = createApp({
			repo,
			jwtSecret: TEST_JWT_SECRET,
			isProd: false,
			trustProxy: 1,
		})
		const srv = await startTestServer(app)
		try {
			for (const [username, password] of [
				['roleless', 'RolelessPass123!'],
				['badrole', 'MalformedRole123!'],
			]) {
				const jar = new CookieJar()
				const login = await loginAs(srv.baseUrl, jar, username, password)
				assert.equal(login.res.status, 302)

				const { res: dashRes } = await fetchWithJar(srv.baseUrl, jar, '/admin')
				assert.equal(
					dashRes.status,
					403,
					`Expected 403 on GET /admin for ${username}`
				)

				const { res: addRes } = await fetchWithJar(
					srv.baseUrl,
					jar,
					'/add_product',
					{
						method: 'POST',
						headers: { 'content-type': 'application/x-www-form-urlencoded' },
						body: encodeFormFields([
							['_csrf', jar.get('_csrf') || ''],
							['category', 'starters'],
							['price', '30'],
							['he_name', 'Denied'],
						]),
					}
				)
				assert.equal(
					addRes.status,
					403,
					`Expected 403 on POST /add_product for ${username}`
				)
			}
		} finally {
			await srv.close()
		}
	})
})

describe('HTTP Integration: Full authenticated Admin CRUD lifecycle', () => {
	let ctx

	before(async () => {
		ctx = await createSeededContext()
	})

	after(async () => {
		await ctx.close()
	})

	it('completes login, CSRF rotation, add dish, edit legacy v1 dish with OOS price preservation, homepage edit, and both delete routes', async () => {
		const jar = new CookieJar()

		// 1. Login with external Referer (must still redirect strictly to /admin)
		const login = await loginAs(
			ctx.baseUrl,
			jar,
			ADMIN_USERNAME,
			ADMIN_PASSWORD,
			{ referer: 'https://evil.example/bounce' }
		)
		assert.equal(login.res.status, 302)
		assert.equal(login.res.headers.get('location'), '/admin')
		const authCookie = login.setCookies.find((c) =>
			c.startsWith(`${AUTH_COOKIE_NAME}=`)
		)
		assert.ok(authCookie && authCookie.includes('HttpOnly'))
		assert.ok(authCookie.includes('SameSite=Lax'))
		assert.notEqual(
			jar.get('_csrf'),
			login.preLoginCsrf,
			'Expected _csrf token to rotate upon successful login'
		)

		// 2. GET /login while authenticated redirects to /admin
		const { res: alreadyInRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/login'
		)
		assert.equal(alreadyInRes.status, 302)
		assert.equal(alreadyInRes.headers.get('location'), '/admin')

		// 3. GET /admin renders dashboard cleanly with no-store and no inline scripts
		const { res: dashRes } = await fetchWithJar(ctx.baseUrl, jar, '/admin')
		assert.equal(dashRes.status, 200)
		assert.equal(dashRes.headers.get('cache-control'), 'no-store')
		const dashHtml = await dashRes.text()
		assert.ok(dashHtml.includes('Dashboard') || dashHtml.includes('Gambrinus'))
		assertNoInlineScripts(dashHtml, 'GET /admin')

		// 4. POST /add_product with repeated description fields under extended: false
		const { res: addFormRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/add_product'
		)
		assert.equal(addFormRes.status, 200)
		const addFormHtml = await addFormRes.text()
		assertNoInlineScripts(addFormHtml, 'GET /add_product')
		const addCsrf = extractCsrfToken(addFormHtml)

		const { res: createRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/add_product',
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([
					['_csrf', addCsrf],
					['category', 'starters'],
					['price', '42'],
					['available', 'false'],
					['available', 'true'],
					['recommended', 'false'],
					['recommended', 'true'],
					['sortOrder', '3'],
					['he_name', 'פוקאצ׳ה חמה'],
					['en_name', 'Warm Focaccia'],
					['ru_name', 'Теплая фокачча'],
					['he_description', 'אפויה בתנור אבן'],
					['he_description', 'מוגשת עם שמן זית וזעתר'],
					['en_description', 'Stone-oven baked'],
					['en_description', 'Served with olive oil'],
					['ru_description', 'Из каменной печи'],
				]),
			}
		)
		assert.equal(createRes.status, 302)
		assert.equal(createRes.headers.get('location'), '/edit_products')

		const allPricesAfterAdd = await ctx.repo.listPrices()
		const createdDish = allPricesAfterAdd.find(
			(item) => item.translations.en.name === 'Warm Focaccia'
		)
		assert.ok(createdDish, 'Expected newly added dish in repository')
		assert.deepEqual(createdDish.translations.he.description, [
			'אפויה בתנור אבן',
			'מוגשת עם שמן זית וזעתר',
		])
		assert.equal(createdDish.recommended, true)
		assert.equal(createdDish.available, true)

		// 5. GET /edit_products/:id on legacy v1 item ("bevarage") pre-populates normalized v2 fields
		const { res: editLegacyRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			`/edit_products/${LEGACY_BEVERAGE_ID}`
		)
		assert.equal(editLegacyRes.status, 200)
		const editLegacyHtml = await editLegacyRes.text()
		assertNoInlineScripts(editLegacyHtml, 'GET /edit_products/:id')
		assert.ok(editLegacyHtml.includes('value="beverage" selected'))
		assert.ok(editLegacyHtml.includes('value="28/30"'))
		assert.ok(editLegacyHtml.includes('Draft Beer'))
		const editCsrf = extractCsrfToken(editLegacyHtml)

		// 6. POST /edit_products/:id ignores body product_id/_id and preserves numeric price when toggling OOS
		const { res: updateRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			`/edit_products/${LEGACY_BEVERAGE_ID}`,
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([
					['_csrf', editCsrf],
					['product_id', V2_STARTER_ID],
					['_id', V2_STARTER_ID],
					['category', 'beverage'],
					['price', '88'],
					['available', 'false'],
					['recommended', 'false'],
					['sortOrder', '1'],
					['he_name', 'בירה מהחבית מעודכנת'],
					['en_name', 'Updated Draft Beer'],
					['ru_name', 'Обновлённое пиво'],
					['en_description', 'Temporarily unavailable keg'],
				]),
			}
		)
		assert.equal(updateRes.status, 302)
		assert.equal(
			updateRes.headers.get('location'),
			`/edit_products/${LEGACY_BEVERAGE_ID}`
		)

		// Ensure V2_STARTER_ID was NOT touched despite bogus product_id/_id in body
		const untouchedStarter = await ctx.repo.getPriceById(V2_STARTER_ID)
		assert.equal(untouchedStarter.translations.en.name, 'Gambrinus Salad')
		assert.equal(untouchedStarter.price, '50')

		// Edit form retains numeric price "88" while public menu renders OOS without "88₪"
		const { res: reloadEditRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			`/edit_products/${LEGACY_BEVERAGE_ID}`
		)
		const reloadEditHtml = await reloadEditRes.text()
		assert.ok(reloadEditHtml.includes('value="88"'))
		assert.ok(reloadEditHtml.includes('Updated Draft Beer'))

		const enMenuAfterOos = await (
			await fetch(`${ctx.baseUrl}/menu-english`)
		).text()
		assert.ok(enMenuAfterOos.includes('Updated Draft Beer'))
		assert.ok(enMenuAfterOos.includes('Out of stock'))
		assert.equal(enMenuAfterOos.includes('88₪'), false)

		// 7. Malformed and nonexistent product IDs return 404
		const { res: badIdRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products/not-a-valid-id'
		)
		assert.equal(badIdRes.status, 404)

		const { res: missingIdRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products/65f000000000000000009999'
		)
		assert.equal(missingIdRes.status, 404)

		// 8. POST /edit_homepage updates all 3 languages + contact_details + phone
		const { res: homeFormRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_homepage'
		)
		assert.equal(homeFormRes.status, 200)
		const homeFormHtml = await homeFormRes.text()
		assertNoInlineScripts(homeFormHtml, 'GET /edit_homepage')
		const homeCsrf = extractCsrfToken(homeFormHtml)

		const { res: saveHomeRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_homepage',
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([
					['_csrf', homeCsrf],
					['he_description', 'עדכון חורף בעברית'],
					['en_description', 'Winter update in English'],
					['ru_description', 'Зимнее обновление на русском'],
					['contact_hours', 'שני – חמישי: 17:15 – 23:00'],
					['contact_hours', 'שישי: 14:30 – 23:00'],
					['contact_details', 'שדרות בני ברית 1, אשדוד'],
					['contact_details', 'הזמנת מקום מעל 6 אנשים'],
					['tel', '  +972-8-5551234  '],
					['tel_show', ' 08-5551234 '],
				]),
			}
		)
		assert.equal(saveHomeRes.status, 302)
		assert.equal(saveHomeRes.headers.get('location'), '/edit_homepage')

		const heHomeHtml = await (await fetch(`${ctx.baseUrl}/`)).text()
		assert.ok(heHomeHtml.includes('עדכון חורף בעברית'))
		assert.ok(heHomeHtml.includes('שדרות בני ברית 1, אשדוד'))
		assert.ok(heHomeHtml.includes('שני – חמישי: 17:15 – 23:00'))
		assert.ok(heHomeHtml.includes('שישי: 14:30 – 23:00'))
		assert.ok(heHomeHtml.includes('href="tel:+972-8-5551234"'))
		assert.ok(heHomeHtml.includes('08-5551234'))

		const heMenuHtml = await (await fetch(`${ctx.baseUrl}/menu-hebrew`)).text()
		assert.ok(heMenuHtml.includes('שני – חמישי: 17:15 – 23:00'))
		assert.ok(heMenuHtml.includes('חלבי'))

		const enHomeHtml = await (await fetch(`${ctx.baseUrl}/?lang=en`)).text()
		assert.ok(enHomeHtml.includes('Winter update in English'))

		const ruHomeHtml = await (await fetch(`${ctx.baseUrl}/?lang=ru`)).text()
		assert.ok(ruHomeHtml.includes('Зимнее обновление на русском'))

		// 9. Delete via both POST /edit_products/:id/delete AND legacy POST /edit_products (delete_ID)
		const { res: listRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products'
		)
		assert.equal(listRes.status, 200)
		const listHtml = await listRes.text()
		assertNoInlineScripts(listHtml, 'GET /edit_products')
		const listCsrf = extractCsrfToken(listHtml)

		// Delete newly created dish via /edit_products/:id/delete
		const { res: delParamRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			`/edit_products/${createdDish.id}/delete`,
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([['_csrf', listCsrf]]),
			}
		)
		assert.equal(delParamRes.status, 302)
		assert.equal(delParamRes.headers.get('location'), '/edit_products')
		assert.equal(await ctx.repo.getPriceById(createdDish.id), null)

		// Delete another dish via legacy POST /edit_products (delete_ID)
		const { res: delLegacyRes } = await fetchWithJar(
			ctx.baseUrl,
			jar,
			'/edit_products',
			{
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: encodeFormFields([
					['_csrf', listCsrf],
					['delete_ID', V2_DESSERT_ID],
				]),
			}
		)
		assert.equal(delLegacyRes.status, 302)
		assert.equal(delLegacyRes.headers.get('location'), '/edit_products')
		assert.equal(await ctx.repo.getPriceById(V2_DESSERT_ID), null)
	})
})

describe('HTTP Integration: /healthz readiness probe for zero-downtime deploys', () => {
	it('returns 200 when ready, flips to 503 when draining, sets no-store, and leaves flash untouched', async () => {
		let ready = true
		const ctx = await createSeededContext({ isReady: () => ready })
		try {
			const headRes = await fetch(`${ctx.baseUrl}/healthz`, { method: 'HEAD' })
			assert.equal(headRes.status, 200)
			assert.equal(headRes.headers.get('cache-control'), 'no-store')

			const getRes = await fetch(`${ctx.baseUrl}/healthz`)
			assert.equal(getRes.status, 200)
			assert.equal(await getRes.text(), 'ok')
			assert.equal(getRes.headers.get('set-cookie'), null)

			ready = false
			const drainRes = await fetch(`${ctx.baseUrl}/healthz`)
			assert.equal(drainRes.status, 503)
			assert.equal(drainRes.headers.get('cache-control'), 'no-store')
			assert.equal(await drainRes.text(), 'not ready')
		} finally {
			await ctx.close()
		}
	})
})

describe('HTTP Integration: Stacked sub-groups, prefill ?cat=&sub=, and 1-tap toggle API', () => {
	it('renders stacked sub-groups on public menu, keeps standalone desserts separate, and enforces auth/CSRF/RBAC on 1-tap toggle', async () => {
		const ctx = await createSeededContext({
			prices: [
				{
					_id: '65f000000000000000000801',
					category: 'cocktails',
					subcategory: 'vodka',
					price: '50',
					available: true,
					recommended: true,
					sortOrder: 1,
					translations: {
						he: { name: 'רפסודיה', description: ['וודקה, פטל'] },
						en: { name: 'Rhapsody', description: ['Vodka, raspberry'] },
						ru: { name: 'Рапсодия', description: ['Водка, малина'] },
					},
					schemaVersion: 2,
				},
				{
					_id: '65f000000000000000000802',
					category: 'cocktails',
					subcategory: 'rum',
					price: '50',
					available: true,
					recommended: false,
					sortOrder: 1,
					translations: {
						he: { name: 'מוחיטו', description: ['רום, נענע'] },
						en: { name: 'Mojito', description: ['Rum, mint'] },
						ru: { name: 'Мохито', description: ['Ром, мята'] },
					},
					schemaVersion: 2,
				},
				{
					_id: '65f000000000000000000803',
					category: 'desserts',
					subcategory: 'cakes',
					price: '50',
					available: true,
					recommended: false,
					sortOrder: 1,
					translations: {
						he: { name: 'פאי קרם אגוזים', description: [] },
						en: { name: 'Walnut Cream Pie', description: [] },
						ru: { name: 'Ореховый пай', description: [] },
					},
					schemaVersion: 2,
				},
				{
					_id: '65f000000000000000000804',
					category: 'desserts',
					subcategory: '',
					price: '25',
					available: true,
					recommended: false,
					sortOrder: 2,
					translations: {
						he: { name: 'גלידה בן & גריס', description: ['שוקולד בראוניס'] },
						en: { name: "Ben & Jerry's ice cream", description: ['Chocolate Brownies'] },
						ru: { name: "Мороженое Ben & Jerry's", description: ['Chocolate Brownies'] },
					},
					schemaVersion: 2,
				},
			],
		})

		try {
			// Public menu renders stacked cards + sub-group filter pills for cocktails and stacked cakes + standalone ice cream for desserts
			const pubRes = await fetch(`${ctx.baseUrl}/menu-english`)
			assert.equal(pubRes.status, 200)
			assert.equal(pubRes.headers.get('cache-control'), 'no-cache')
			const pubHtml = await pubRes.text()
			const cssMatch = pubHtml.match(/\/css\/public\.css\?v=([a-f0-9]{8})/)
			const jsMatch = pubHtml.match(/\/js\/public\.js\?v=([a-f0-9]{8})/)
			assert.ok(cssMatch, 'Expected content-hashed public.css query param')
			assert.ok(jsMatch, 'Expected content-hashed public.js query param')

			const versionedCss = await fetch(`${ctx.baseUrl}${cssMatch[0]}`)
			assert.equal(versionedCss.status, 200)
			assert.equal(
				versionedCss.headers.get('cache-control'),
				'public, max-age=31536000, immutable'
			)
			await versionedCss.text()

			const unversionedCss = await fetch(`${ctx.baseUrl}/css/public.css`)
			assert.equal(unversionedCss.status, 200)
			assert.equal(
				unversionedCss.headers.get('cache-control'),
				'public, max-age=0'
			)
			await unversionedCss.text()
			assert.ok(pubHtml.includes('data-sub-filter="vodka"'))
			assert.ok(pubHtml.includes('data-sub-filter="rum"'))
			assert.ok(pubHtml.includes('data-subgroup-card="vodka"'))
			assert.ok(pubHtml.includes('data-subgroup-card="cakes"'))
			assert.ok(pubHtml.includes('Walnut Cream Pie'))
			assert.ok(pubHtml.includes('Ben &amp; Jerry&#39;s ice cream'))

			// Unauthenticated toggle is rejected
			const unauthToggle = await fetch(
				`${ctx.baseUrl}/edit_products/65f000000000000000000802/toggle`,
				{
					method: 'POST',
					headers: {
						'content-type': 'application/x-www-form-urlencoded',
						accept: 'application/json',
					},
					body: 'field=recommended',
					redirect: 'manual',
				}
			)
			assert.equal(unauthToggle.status, 401)

			// Viewer role is denied with 403 on 1-tap toggle (RBAC)
			const viewerJar = new CookieJar()
			await loginAs(ctx.baseUrl, viewerJar, VIEWER_USERNAME, VIEWER_PASSWORD)
			const { res: viewerLogoutRes } = await fetchWithJar(
				ctx.baseUrl,
				viewerJar,
				'/logout'
			)
			const viewerCsrf = extractCsrfToken(await viewerLogoutRes.text())
			const { res: viewerToggleRes } = await fetchWithJar(
				ctx.baseUrl,
				viewerJar,
				'/edit_products/65f000000000000000000802/toggle',
				{
					method: 'POST',
					headers: {
						'content-type': 'application/x-www-form-urlencoded',
						accept: 'application/json',
					},
					body: encodeFormFields([
						['_csrf', viewerCsrf],
						['field', 'recommended'],
					]),
				}
			)
			assert.equal(viewerToggleRes.status, 403)

			// Login as admin
			const jar = new CookieJar()
			await loginAs(ctx.baseUrl, jar, ADMIN_USERNAME, ADMIN_PASSWORD)

			// Prefill /add_product?cat=cocktails&sub=vodka
			const { res: addPageRes } = await fetchWithJar(
				ctx.baseUrl,
				jar,
				'/add_product?cat=cocktails&sub=vodka'
			)
			assert.equal(addPageRes.status, 200)
			const addPageHtml = await addPageRes.text()
			assert.ok(addPageHtml.includes('value="cocktails" selected'))
			assert.ok(addPageHtml.includes('value="vodka"'))
			assert.ok(addPageHtml.includes('selected'))

			// Get CSRF token from /edit_products and verify stacked group accordion rendered
			const { res: listRes } = await fetchWithJar(
				ctx.baseUrl,
				jar,
				'/edit_products'
			)
			assert.equal(listRes.status, 200)
			const listHtml = await listRes.text()
			assert.ok(listHtml.includes('data-subgroup-group'))
			assert.ok(listHtml.includes('Vodka Based'))
			assert.ok(listHtml.includes('Cakes &amp; Pies'))
			const csrf = extractCsrfToken(listHtml)

			// 1-tap JSON toggle: recommended false -> true
			const { res: recToggleRes } = await fetchWithJar(
				ctx.baseUrl,
				jar,
				'/edit_products/65f000000000000000000802/toggle',
				{
					method: 'POST',
					headers: {
						'content-type': 'application/x-www-form-urlencoded',
						accept: 'application/json',
					},
					body: encodeFormFields([
						['_csrf', csrf],
						['field', 'recommended'],
					]),
				}
			)
			assert.equal(recToggleRes.status, 200)
			const recJson = await recToggleRes.json()
			assert.equal(recJson.ok, true)
			assert.equal(recJson.field, 'recommended')
			assert.equal(recJson.recommended, true)

			// 1-tap JSON toggle: available true -> false (out of stock, price preserved in DB)
			const { res: availToggleRes } = await fetchWithJar(
				ctx.baseUrl,
				jar,
				'/edit_products/65f000000000000000000802/toggle',
				{
					method: 'POST',
					headers: {
						'content-type': 'application/x-www-form-urlencoded',
						accept: 'application/json',
					},
					body: encodeFormFields([
						['_csrf', csrf],
						['field', 'available'],
					]),
				}
			)
			assert.equal(availToggleRes.status, 200)
			const availJson = await availToggleRes.json()
			assert.equal(availJson.ok, true)
			assert.equal(availJson.available, false)
			assert.equal(availJson.priceText, '')
			const stored = await ctx.repo.getPriceById('65f000000000000000000802')
			assert.equal(stored.available, false)
			assert.equal(stored.price, '50')

			// Invalid field returns 400
			const { res: badFieldRes } = await fetchWithJar(
				ctx.baseUrl,
				jar,
				'/edit_products/65f000000000000000000802/toggle',
				{
					method: 'POST',
					headers: {
						'content-type': 'application/x-www-form-urlencoded',
						accept: 'application/json',
					},
					body: encodeFormFields([
						['_csrf', csrf],
						['field', 'price'],
					]),
				}
			)
			assert.equal(badFieldRes.status, 400)

			// Non-JSON progressive fallback redirects to /edit_products
			const { res: htmlToggleRes } = await fetchWithJar(
				ctx.baseUrl,
				jar,
				'/edit_products/65f000000000000000000802/toggle',
				{
					method: 'POST',
					headers: {
						'content-type': 'application/x-www-form-urlencoded',
						accept: 'text/html',
					},
					body: encodeFormFields([
						['_csrf', csrf],
						['field', 'available'],
					]),
				}
			)
			assert.equal(htmlToggleRes.status, 302)
			assert.equal(htmlToggleRes.headers.get('location'), '/edit_products')
			const restored = await ctx.repo.getPriceById('65f000000000000000000802')
			assert.equal(restored.available, true)
		} finally {
			await ctx.close()
		}
	})
})
