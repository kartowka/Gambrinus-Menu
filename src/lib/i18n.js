const SUPPORTED_LANGS = ['he', 'en', 'ru']
const SUPPORTED_LANG_SET = new Set(SUPPORTED_LANGS)

const CATEGORIES = [
	{
		id: 'starters',
		labels: {
			he: 'חלבי',
			en: 'Starters',
			ru: 'Закуски',
		},
	},
	{
		id: 'seafood',
		labels: {
			he: 'פירות ים',
			en: 'Seafood',
			ru: 'Морепродукты',
		},
	},
	{
		id: 'fish',
		labels: {
			he: 'דגים',
			en: 'Fish',
			ru: 'Рыба',
		},
	},
	{
		id: 'meat',
		labels: {
			he: 'בשרים',
			en: 'Meat',
			ru: 'Мясо',
		},
	},
	{
		id: 'beverage',
		labels: {
			he: 'משקאות',
			en: 'Beverages',
			ru: 'Напитки',
		},
	},
	{
		id: 'cocktails',
		labels: {
			he: 'קוקטיילים',
			en: 'Cocktails',
			ru: 'Коктейли',
		},
	},
	{
		id: 'desserts',
		labels: {
			he: 'קינוחים',
			en: 'Desserts',
			ru: 'Десерты',
		},
	},
]

const CATEGORY_IDS = CATEGORIES.map((c) => c.id)
const CATEGORY_ID_SET = new Set(CATEGORY_IDS)

const SUBCATEGORIES = Object.assign(Object.create(null), {
	cocktails: [
		{
			id: 'vodka',
			labels: {
				he: 'על בסיס וודקה',
				en: 'Vodka Based',
				ru: 'На основе водки',
			},
		},
		{
			id: 'rum',
			labels: {
				he: 'על בסיס רום',
				en: 'Rum Based',
				ru: 'На основе рома',
			},
		},
		{
			id: 'gin',
			labels: {
				he: 'על בסיס ג׳ין',
				en: 'Gin Based',
				ru: 'На основе джина',
			},
		},
		{
			id: 'tequila',
			labels: {
				he: 'על בסיס טקילה',
				en: 'Tequila Based',
				ru: 'На основе текилы',
			},
		},
		{
			id: 'whiskey',
			labels: {
				he: 'על בסיס וויסקי',
				en: 'Whiskey Based',
				ru: 'На основе виски',
			},
		},
		{
			id: 'cream',
			labels: {
				he: 'על בסיס שמנת מתוקה',
				en: 'Cream Based',
				ru: 'На основе сливок',
			},
		},
		{
			id: 'campari',
			labels: {
				he: 'על בסיס קמפרי',
				en: 'Campari Based',
				ru: 'На основе Кампари',
			},
		},
		{
			id: 'non_alcoholic',
			labels: {
				he: 'ללא אלכוהול',
				en: 'Non-Alcoholic',
				ru: 'Без алкоголя',
			},
		},
		{
			id: 'signature',
			labels: {
				he: 'מיוחדים',
				en: 'Signature',
				ru: 'Фирменные',
			},
		},
	],
	desserts: [
		{
			id: 'cakes',
			labels: {
				he: 'עוגות ומאפים',
				en: 'Cakes & Pies',
				ru: 'Торты и пироги',
			},
		},
	],
})

function getSubcategoriesForCategory(category) {
	if (typeof category !== 'string' || !SUBCATEGORIES[category]) {
		return []
	}
	return SUBCATEGORIES[category]
}

function isValidSubcategory(category, subcategory) {
	if (typeof subcategory !== 'string' || !subcategory) {
		return false
	}
	const list = getSubcategoriesForCategory(category)
	return list.some((s) => s.id === subcategory)
}

function getSubcategoryLabel(category, subcategory, lang = 'en') {
	const safeLang = resolveLang(lang, 'en')
	const list = getSubcategoriesForCategory(category)
	const found = list.find((s) => s.id === subcategory)
	return found ? found.labels[safeLang] || found.labels.en : ''
}

const DEFAULT_CONTACT = Object.freeze({
	tel: '+972-8-8655719',
	telDisplay: '08-8655719',
	details: Object.freeze([]),
	directionsUrl:
		'https://showtheway.io/to/31.786268,34.64576?name=Gambrinus',
})

const UI = Object.assign(Object.create(null), {
	he: {
		lang: 'he',
		dir: 'rtl',
		siteName: 'Gambrinus',
		homeTitle: 'גמברינוס — מסעדה ובר באשדוד',
		menuTitle: 'תפריט גמברינוס',
		tagline: 'בירה, בשרים, דגים ופירות ים באשדוד',
		skipToContent: 'דלג לתוכן',
		allFilter: 'הכל',
		recBadge: 'מומלץ',
		recFilter: 'מומלצים',
		outOfStock: 'אזל מהמלאי',
		currency: '₪',
		itemsCountLabel: 'מנות',
		emptyTitle: 'אין מנות תואמות לסינון',
		emptyHint: 'נסו לבחור קטגוריה אחרת או להציג את כל התפריט.',
		emptyReset: 'הצג את כל התפריט',
		updatesHeading: 'עדכונים',
		visitHeading: 'ביקור ויצירת קשר',
		locationHeading: 'מיקום',
		addressLines: ['שדרות בני ברית פינת מנחם בגין', 'אשדוד'],
		hoursHeading: 'שעות פעילות',
		hoursLines: [
			'שני – חמישי: 17:15 – 23:00',
			'שישי: 14:30 – 23:00',
			'שבת: 12:30 – 23:00',
		],
		phoneHeading: 'טלפון',
		callCta: 'התקשרו',
		directionsCta: 'ניווט למסעדה',
		menuCtas: {
			he: 'תפריט בעברית',
			en: 'English Menu',
			ru: 'Меню на русском',
		},
		langShort: {
			he: 'עב',
			en: 'EN',
			ru: 'RU',
		},
		categories: {
			starters: 'חלבי',
			seafood: 'פירות ים',
			fish: 'דגים',
			meat: 'בשרים',
			beverage: 'משקאות',
			cocktails: 'קוקטיילים',
			desserts: 'קינוחים',
		},
		a11y: {
			openButton: 'תפריט נגישות',
			buttonShort: 'נגישות',
			dialogTitle: 'התאמות נגישות',
			closeLabel: 'סגור תפריט נגישות',
			textSizeLabel: 'גודל טקסט',
			textDecrease: 'הקטן טקסט',
			textIncrease: 'הגדל טקסט',
			highContrast: 'ניגודיות גבוהה',
			lightMode: 'מצב בהיר',
			grayscale: 'גווני אפור',
			highlightLinks: 'הדגשת קישורים',
			readableFont: 'גופן קריא',
			stopAnimations: 'עצירת אנימציות',
			bigCursor: 'סמן מוגדל',
			resetAll: 'איפוס הגדרות',
			resetAnnouncement: 'כל הגדרות הנגישות אופסו',
			statementLink: 'הצהרת נגישות',
			statementPageTitle: 'הצהרת נגישות — גמברינוס',
			statementHeading: 'הצהרת נגישות',
			statementSubtitle: 'תקן ישראלי ת״י 5568 (WCAG 2.1 ברמה AA)',
			statementUpdated: 'עודכן לאחרונה: 26/12/2026',
			backToHome: 'חזרה לדף הבית',
			backToMenu: 'לתפריט המסעדה',
			sections: [
				{
					heading: 'מחויבות לנגישות',
					paragraphs: [
						'מסעדת גמברינוס (Gambrinus) באשדוד פועלת להנגשת אתר האינטרנט ושירותיה לכלל הציבור, לרבות אנשים עם מוגבלות, בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, התשנ״ח-1998, ותקנות נגישות השירות, התשע״ג-2013.',
						'האתר הותאם להנחיות הנגישות בתקן הישראלי ת״י 5568 המבוסס על הנחיות WCAG 2.1 ברמה AA.',
					],
				},
				{
					heading: 'התאמות הנגישות שבוצעו באתר',
					bullets: [
						'מבנה סמנטי מלא הכולל כותרות היררכיות, אזורי ניווט (landmarks) וקישור ״דלג לתוכן״ בראש כל עמוד.',
						'תמיכה מלאה בניווט מקלדת (Tab, Shift+Tab, Enter, Escape) עם מסגרות מיקוד ברורות.',
						'התאמה לקוראי מסך כולל תיאורי ARIA, שפת מסמך וכיווניות RTL/LTR מדויקת בעברית, אנגלית ורוסית.',
						'יחס ניגודיות גבוה בין טקסט לרקע העומד בדרישות WCAG 2.1 AA, ותצוגה רספונסיבית מלאה למובייל ללא גלילה אופקית.',
						'סרגל נגישות מובנה בכל עמודי האתר המאפשר הגדלה והקטנה של טקסט, ניגודיות גבוהה, מצב בהיר, גווני אפור, הדגשת קישורים, גופן קריא, עצירת אנימציות, סמן מוגדל ואיפוס הגדרות.',
					],
				},
				{
					heading: 'תאימות לדפדפנים ומכשירים',
					paragraphs: [
						'האתר נבדק ותואם לדפדפנים נפוצים ועדכניים (Chrome, Safari, Firefox, Edge) במכשירי iOS, Android, macOS ו-Windows.',
					],
				},
				{
					heading: 'פניות, שאלות ובקשות בנושא נגישות',
					paragraphs: [
						'אנו ממשיכים לשפר את נגישות האתר והשירות במסעדה. אם נתקלתם בקושי בגלישה באתר, או אם ברצונכם לקבל מידע או סיוע בנושא נגישות המסעדה לפני ביקורכם, נשמח לעמוד לרשותכם בטלפון או בכתובת המסעדה המופיעים מטה.',
					],
				},
			],
		},
	},
	en: {
		lang: 'en',
		dir: 'ltr',
		siteName: 'Gambrinus',
		homeTitle: 'Gambrinus — Restaurant & Bar, Ashdod',
		menuTitle: 'Gambrinus Menu',
		tagline: 'Beer, steaks, seafood & cocktails in Ashdod',
		skipToContent: 'Skip to content',
		allFilter: 'All',
		recBadge: 'Recommended',
		recFilter: 'Recommended',
		outOfStock: 'Out of stock',
		currency: '₪',
		itemsCountLabel: 'items',
		emptyTitle: 'No dishes match this filter',
		emptyHint: 'Try choosing another category or showing the full menu.',
		emptyReset: 'Show all dishes',
		updatesHeading: 'Updates',
		visitHeading: 'Visit & Contact',
		locationHeading: 'Location',
		addressLines: ['Bnei Brit Blvd & Menachem Begin', 'Ashdod'],
		hoursHeading: 'Opening Hours',
		hoursLines: [
			'Mon – Thu: 17:15 – 23:00',
			'Fri: 14:30 – 23:00',
			'Sat: 12:30 – 23:00',
		],
		phoneHeading: 'Phone',
		callCta: 'Call',
		directionsCta: 'Directions',
		menuCtas: {
			he: 'תפריט בעברית',
			en: 'English Menu',
			ru: 'Меню на русском',
		},
		langShort: {
			he: 'עב',
			en: 'EN',
			ru: 'RU',
		},
		categories: {
			starters: 'Starters',
			seafood: 'Seafood',
			fish: 'Fish',
			meat: 'Meat',
			beverage: 'Beverages',
			cocktails: 'Cocktails',
			desserts: 'Desserts',
		},
		a11y: {
			openButton: 'Accessibility menu',
			buttonShort: 'Accessibility',
			dialogTitle: 'Accessibility Settings',
			closeLabel: 'Close accessibility menu',
			textSizeLabel: 'Text Size',
			textDecrease: 'Decrease text size',
			textIncrease: 'Increase text size',
			highContrast: 'High Contrast',
			lightMode: 'Light Mode',
			grayscale: 'Grayscale',
			highlightLinks: 'Highlight Links',
			readableFont: 'Readable Font',
			stopAnimations: 'Stop Animations',
			bigCursor: 'Big Cursor',
			resetAll: 'Reset All',
			resetAnnouncement: 'All accessibility settings have been reset',
			statementLink: 'Accessibility Statement',
			statementPageTitle: 'Accessibility Statement — Gambrinus',
			statementHeading: 'Accessibility Statement',
			statementSubtitle: 'Israeli Standard IS 5568 (WCAG 2.1 Level AA)',
			statementUpdated: 'Last updated: 26/12/2026',
			backToHome: 'Back to Home',
			backToMenu: 'View Restaurant Menu',
			sections: [
				{
					heading: 'Commitment to Accessibility',
					paragraphs: [
						'Gambrinus Restaurant in Ashdod is committed to making our website and services accessible to all guests, including people with disabilities, in accordance with Israel’s Equal Rights for Persons with Disabilities Law (1998) and the Service Accessibility Regulations (2013).',
						'This website has been designed to conform with Israeli Standard IS 5568, based on the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA.',
					],
				},
				{
					heading: 'Website Accessibility Features',
					bullets: [
						'Semantic HTML structure with hierarchical headings, ARIA landmarks, and a "Skip to content" link at the top of every page.',
						'Full keyboard navigation support (Tab, Shift+Tab, Enter, Escape) with visible focus indicators.',
						'Screen reader compatibility with ARIA labels and accurate RTL/LTR language markup in Hebrew, English, and Russian.',
						'High text-to-background contrast meeting WCAG 2.1 AA standards and mobile-first responsive layout without horizontal scrolling.',
						'Built-in Accessibility Toolbar on every page offering text resizing, high contrast, light mode, grayscale, link highlighting, readable sans-serif font, animation pause, big cursor, and one-tap reset.',
					],
				},
				{
					heading: 'Browser & Device Compatibility',
					paragraphs: [
						'This site is tested with current versions of Chrome, Safari, Firefox, and Edge across iOS, Android, macOS, and Windows.',
					],
				},
				{
					heading: 'Accessibility Inquiries & Feedback',
					paragraphs: [
						'We continuously work to improve digital and in-person accessibility. If you encounter any barrier on this website or would like information or assistance regarding physical accessibility at Gambrinus before your visit, please contact us using the phone number or address below.',
					],
				},
			],
		},
	},
	ru: {
		lang: 'ru',
		dir: 'ltr',
		siteName: 'Gambrinus',
		homeTitle: 'Гамбринус — Ресторан и бар в Ашдоде',
		menuTitle: 'Меню Гамбринус',
		tagline: 'Пиво, стейки, морепродукты и коктейли в Ашдоде',
		skipToContent: 'Перейти к содержанию',
		allFilter: 'Все',
		recBadge: 'Рекомендуем',
		recFilter: 'Рекомендуем',
		outOfStock: 'Нет в наличии',
		currency: '₪',
		itemsCountLabel: 'позиций',
		emptyTitle: 'Нет блюд по выбранному фильтру',
		emptyHint: 'Выберите другую категорию или покажите всё меню.',
		emptyReset: 'Показать всё меню',
		updatesHeading: 'Новости',
		visitHeading: 'Как нас найти',
		locationHeading: 'Адрес',
		addressLines: ['Бульвар Бней Брит / Менахем Бегин', 'Ашдод'],
		hoursHeading: 'Часы работы',
		hoursLines: [
			'Пн – Чт: 17:15 – 23:00',
			'Пт: 14:30 – 23:00',
			'Сб: 12:30 – 23:00',
		],
		phoneHeading: 'Телефон',
		callCta: 'Позвонить',
		directionsCta: 'Маршрут',
		menuCtas: {
			he: 'תפריט בעברית',
			en: 'English Menu',
			ru: 'Меню на русском',
		},
		langShort: {
			he: 'עב',
			en: 'EN',
			ru: 'RU',
		},
		categories: {
			starters: 'Закуски',
			seafood: 'Морепродукты',
			fish: 'Рыба',
			meat: 'Мясо',
			beverage: 'Напитки',
			cocktails: 'Коктейли',
			desserts: 'Десерты',
		},
		a11y: {
			openButton: 'Меню доступности',
			buttonShort: 'Доступность',
			dialogTitle: 'Настройки доступности',
			closeLabel: 'Закрыть меню доступности',
			textSizeLabel: 'Размер текста',
			textDecrease: 'Уменьшить текст',
			textIncrease: 'Увеличить текст',
			highContrast: 'Высокий контраст',
			lightMode: 'Светлый режим',
			grayscale: 'Оттенки серого',
			highlightLinks: 'Выделить ссылки',
			readableFont: 'Читаемый шрифт',
			stopAnimations: 'Без анимаций',
			bigCursor: 'Крупный курсор',
			resetAll: 'Сбросить всё',
			resetAnnouncement: 'Все настройки доступности сброшены',
			statementLink: 'Заявление о доступности',
			statementPageTitle: 'Заявление о доступности — Гамбринус',
			statementHeading: 'Заявление о доступности',
			statementSubtitle: 'Израильский стандарт IS 5568 (WCAG 2.1 уровень AA)',
			statementUpdated: 'Последнее обновление: 26/12/2026',
			backToHome: 'На главную',
			backToMenu: 'Перейти к меню',
			sections: [
				{
					heading: 'Приверженность доступности',
					paragraphs: [
						'Ресторан «Гамбринус» (Gambrinus) в Ашдоде стремится обеспечить доступность сайта и услуг для всех гостей, включая людей с ограниченными возможностями, в соответствии с Законом о равных правах людей с инвалидностью (1998) и Положением о доступности услуг (2013).',
						'Сайт соответствует израильскому стандарту IS 5568 на основе рекомендаций WCAG 2.1 уровня AA.',
					],
				},
				{
					heading: 'Реализованные меры доступности',
					bullets: [
						'Семантическая структура HTML с иерархией заголовков, ориентирами ARIA и ссылкой «Перейти к содержанию» вверху каждой страницы.',
						'Полная поддержка навигации с клавиатуры (Tab, Shift+Tab, Enter, Escape) с чёткими индикаторами фокуса.',
						'Совместимость с программами чтения экрана, ARIA-метки и корректная разметка RTL/LTR на иврите, английском и русском языках.',
						'Высокий контраст текста и фона (WCAG 2.1 AA) и адаптивная мобильная вёрстка без горизонтальной прокрутки.',
						'Встроенная панель доступности на каждой странице: изменение размера текста, высокий контраст, светлый режим, оттенки серого, выделение ссылок, читаемый шрифт, отключение анимаций, крупный курсор и сброс настроек.',
					],
				},
				{
					heading: 'Совместимость с браузерами',
					paragraphs: [
						'Сайт проверен в актуальных версиях Chrome, Safari, Firefox и Edge на устройствах iOS, Android, macOS и Windows.',
					],
				},
				{
					heading: 'Обратная связь по вопросам доступности',
					paragraphs: [
						'Мы постоянно работаем над повышением доступности сайта и ресторана. Если вы столкнулись с затруднением на сайте или хотите уточнить информацию о физической доступности ресторана перед визитом, пожалуйста, свяжитесь с нами по телефону или адресу ниже.',
					],
				},
			],
		},
	},
})

const ICONS = Object.freeze({
	accessibility: '<svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="4.5" r="2.1"/><path d="M19.5 8.5h-15a1 1 0 0 0 0 2h5v3.2l-2.6 6.4a1 1 0 1 0 1.85.75L11 15.6h2l2.25 5.25a1 1 0 1 0 1.85-.75l-2.6-6.4V10.5h5a1 1 0 1 0 0-2z"/></svg>',
	close: '<svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
	reset: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
	star: '<svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.5.94-4.7 4.58 1.11 6.47L12 17.32l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.94L12 2.5z"/></svg>',
	phone: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
	mapPin: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
	clock: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
	externalLink: '<svg class="icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
	search: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
	plus: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
	edit: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
	trash: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
	alert: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
	check: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
	logout: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
	arrowLeft: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
})

function resolveLang(raw, fallback = 'he') {
	if (typeof raw === 'string') {
		const trimmed = raw.trim().toLowerCase()
		if (SUPPORTED_LANG_SET.has(trimmed)) {
			return trimmed
		}
	}
	return fallback
}

module.exports = {
	SUPPORTED_LANGS,
	SUPPORTED_LANG_SET,
	CATEGORIES,
	CATEGORY_IDS,
	CATEGORY_ID_SET,
	SUBCATEGORIES,
	getSubcategoriesForCategory,
	isValidSubcategory,
	getSubcategoryLabel,
	DEFAULT_CONTACT,
	UI,
	ICONS,
	resolveLang,
}
