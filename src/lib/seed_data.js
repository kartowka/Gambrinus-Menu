const SEED_HOMEPAGE = {
	_id: '65f000000000000000000100',
	announcements: {
		he: [
			'ברוכים הבאים לגמברינוס אשדוד — בירות מהחבית, בשרים, דגים ופירות ים טריים.',
			'לשמירת מקום או בירור שעות פתיחה בחגים ניתן ליצור קשר בטלפון.',
		],
		en: [
			'Welcome to Gambrinus Ashdod — draft beers, steaks, fresh seafood, and cocktails.',
			'Call us for group seating or holiday hours.',
		],
		ru: [
			'Добро пожаловать в Гамбринус Ашдод — разливное пиво, стейки, морепродукты и коктейли.',
			'Для уточнения часов работы в праздники звоните по телефону.',
		],
	},
	contact: {
		tel: '+972-8-8655719',
		telDisplay: '08-8655719',
		hours: [
			'שני – חמישי: 17:15 – 23:00',
			'שישי: 14:30 – 23:00',
			'שבת: 12:30 – 23:00',
		],
		details: ['הזמנת מקומות נעשית דרך הטלפון', 'הזמנת מקום מעל 6 אנשים'],
	},
	schemaVersion: 2,
}

const SEED_PRICES = [
	{
		_id: '65f000000000000000000201',
		category: 'starters',
		price: '50',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'סלט גמברינוס',
				description: ['מלפפון, עגבניה, חסה, בצל וגבינה בולגרית מעל'],
			},
			en: {
				name: 'Gambrinus Salad',
				description: [
					'Cucumber, tomato, lettuce, onion and feta cheese on top',
				],
			},
			ru: {
				name: 'Салат Гамбринус',
				description: ['Огурец, помидор, листья салата, лук и болгарский сыр'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000202',
		category: 'starters',
		price: '25/30',
		available: true,
		recommended: false,
		sortOrder: 2,
		translations: {
			he: {
				name: 'צ׳יפס גמברינוס',
				description: [
					'קוביות תפוח אדמה עם גבינה בולגרית מעל',
					'אופציות: גבינה מעל, גבינה בצד, גבינה רק על חצי',
				],
			},
			en: {
				name: 'Gambrinus Chips',
				description: [
					'Diced potatoes with feta cheese on top',
					'Options: cheese on top, cheese on the side, cheese only on half',
				],
			},
			ru: {
				name: 'Чипс Гамбринус',
				description: [
					'Картофель нарезанный кубиками с болгарским сыром сверху',
					'Варианты: сыр сверху, сыр отдельно, сыр только на половину',
				],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000203',
		category: 'starters',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 3,
		translations: {
			he: {
				name: 'תפוח אדמה ברוטב שמנת פטריות מוקרם',
				description: ['תפוח אדמה אפוי פרוס עם רוטב שמנת פטריות מוקרם'],
			},
			en: {
				name: 'Boiled potato (skin-on) with creamy mushroom sauce',
				description: [],
			},
			ru: {
				name: 'Картофель в "мундире" с грибным соусом в печи',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000204',
		category: 'starters',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 4,
		translations: {
			he: {
				name: 'פטריות ברוטב שמנת עם גבינה',
				description: ['פטריות טריות שמפניון ברוטב שמנת עם גבינה'],
			},
			en: {
				name: 'Mushrooms with creamy cheese sauce',
				description: [],
			},
			ru: {
				name: 'Грибы в сливочном соусе с сыром',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000205',
		category: 'starters',
		price: '35',
		available: true,
		recommended: false,
		sortOrder: 5,
		translations: {
			he: {
				name: 'טוסט גמברינוס / טוסט עם מבחר תוספות',
				description: [
					'טוסט גבינה ומעל רוטב שמנת פטריות, טוסט עם תוספות לבחירה',
					'עגבניה, בצל, בולגרית, פטריות',
					'עד 3 תוספות לבחירה *',
				],
			},
			en: {
				name: 'Gambrinus Toast / Toast with toppings',
				description: [
					'Optional toppings: tomato, feta cheese, mushroom, onion',
					'*up to 3 toppings',
				],
			},
			ru: {
				name: 'Тост Гамбринус / Тост с добавками',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000206',
		category: 'seafood',
		price: '130',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'מיקס שרימפס וקלמרי',
				description: ['מוגש מטוגן בשמן עמוק עם רוטב בית בצד'],
			},
			en: {
				name: 'Fried breaded shrimp & calamari mix',
				description: [],
			},
			ru: {
				name: 'Микс креветки и кальмары',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000207',
		category: 'seafood',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 2,
		translations: {
			he: {
				name: 'שרימפס מבושל 500גר׳',
				description: ['מבושל במים, שלמים לא מקולפים, מוגש עם רוטב בית'],
			},
			en: {
				name: 'Cooked shrimp (shell on) 500g',
				description: [],
			},
			ru: {
				name: 'Креветки варёные 500г',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000208',
		category: 'seafood',
		price: '75',
		available: true,
		recommended: true,
		sortOrder: 3,
		translations: {
			he: {
				name: 'שרימפס בחמאה ושום',
				description: ['מוגש עם לחם'],
			},
			en: {
				name: 'Garlic butter shrimps',
				description: [],
			},
			ru: {
				name: 'Креветки в чесночном соусе',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000209',
		category: 'seafood',
		price: '75',
		available: true,
		recommended: false,
		sortOrder: 4,
		translations: {
			he: {
				name: 'שרימפס / קלמרי ״על האש״ פיקנטי',
				description: ['שתי שיפודים לבחירה, אופציות: חריף, לא חריף'],
			},
			en: {
				name: 'Grilled spicy shrimp / calamari',
				description: [],
			},
			ru: {
				name: 'Креветки / кальмары на вертеле ״острые״',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000210',
		category: 'seafood',
		price: '75',
		available: true,
		recommended: false,
		sortOrder: 5,
		translations: {
			he: {
				name: 'שרימפס מטוגן',
				description: ['שרימפס מצופה בפירורי לחם מטוגן בשמן עמוק'],
			},
			en: {
				name: 'Fried breaded shrimps',
				description: [],
			},
			ru: {
				name: 'Креветки в сухарях жареные во фритюре',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000211',
		category: 'seafood',
		price: '75',
		available: true,
		recommended: false,
		sortOrder: 6,
		translations: {
			he: {
				name: 'קלמרי מטוגן',
				description: ['קלמרי חצוי מצופה בפירורי לחם ומטוגן בשמן עמוק'],
			},
			en: {
				name: 'Fried breaded calamari',
				description: [],
			},
			ru: {
				name: 'Кальмары в сухарях жареные во фритюре',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000212',
		category: 'seafood',
		price: '',
		available: false,
		recommended: false,
		sortOrder: 7,
		translations: {
			he: {
				name: 'סרטן הים 1ק״ג',
				description: ['סרטנים שלמים חצויים לא מקולפים'],
			},
			en: {
				name: 'Boiled crab 1kg',
				description: [],
			},
			ru: {
				name: 'Крабы морские варёные 1кг',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000213',
		category: 'seafood',
		price: '',
		available: false,
		recommended: false,
		sortOrder: 8,
		translations: {
			he: {
				name: 'סרטן הנהרות 1ק״ג',
				description: [],
			},
			en: {
				name: 'Crayfish 1kg',
				description: [],
			},
			ru: {
				name: 'Раки 1кг',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000214',
		category: 'fish',
		price: '95',
		available: true,
		recommended: false,
		sortOrder: 1,
		translations: {
			he: {
				name: 'דניס מטוגן בשמן עמוק',
				description: ['מוגש עם סלט וצ׳יפס קוביות (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Fried sea bream',
				description: ['Served with salad & diced potatoes (butter on the side)'],
			},
			ru: {
				name: 'Дэнис во фритюре',
				description: ['Подаётся с чипсами, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000215',
		category: 'fish',
		price: '95',
		available: true,
		recommended: true,
		sortOrder: 2,
		translations: {
			he: {
				name: 'דניס בתנור',
				description: ['מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Oven baked sea bream',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Дэнис в печи',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000216',
		category: 'fish',
		price: '125',
		available: true,
		recommended: false,
		sortOrder: 3,
		translations: {
			he: {
				name: 'לברק בתנור',
				description: ['מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Oven baked seabass',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Сибас в печи',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000217',
		category: 'fish',
		price: '125',
		available: true,
		recommended: false,
		sortOrder: 4,
		translations: {
			he: {
				name: 'לברק מטוגן בשמן עמוק',
				description: ['מוגש עם סלט וצ׳יפס (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Fried seabass',
				description: ['Served with salad & fries (butter on the side)'],
			},
			ru: {
				name: 'Сибас во фритюре',
				description: ['Подаётся с чипсами, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000218',
		category: 'fish',
		price: '95',
		available: true,
		recommended: false,
		sortOrder: 5,
		translations: {
			he: {
				name: 'דגי ים מטוגנים 500גר׳',
				description: ['מוגשים עם סלט וצ׳יפס קוביות (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Fried small sea fish 500g',
				description: ['Served with salad & diced potatoes (butter on the side)'],
			},
			ru: {
				name: 'Жареные морские рыбки 500г',
				description: ['Подаётся с чипсами, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000219',
		category: 'fish',
		price: '95',
		available: true,
		recommended: false,
		sortOrder: 6,
		translations: {
			he: {
				name: 'פורל מעושן בתנור',
				description: ['מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Oven baked smoked trout',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Форель копчёная в печи 500г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000220',
		category: 'meat',
		price: '150',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'נתח קצבים עד 500גר׳',
				description: ['מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: "Butcher's steak 500g",
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Телятина вырезка 500г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000221',
		category: 'meat',
		price: '100/170',
		available: true,
		recommended: true,
		sortOrder: 2,
		translations: {
			he: {
				name: 'אנטריקוט מיושן 350/650גר׳',
				description: ['מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Aged Argentinian Entrecote 350/650g',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Телятина Антрекот 350/650г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000222',
		category: 'meat',
		price: '100/170',
		available: true,
		recommended: false,
		sortOrder: 3,
		translations: {
			he: {
				name: 'אנטריקוט בתנור 350/650גר׳',
				description: ['אנטריקוט ברוטב עם בצל ושמיר מעל, מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Oven roasted Entrecote 350/650g',
				description: ['Entrecote in sauce topped with onion & dill, served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Антрекот в печи 350/650г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000223',
		category: 'meat',
		price: '',
		available: false,
		recommended: false,
		sortOrder: 4,
		translations: {
			he: {
				name: 'צלעות לבן – ספריבס 900גר׳',
				description: ['מוגשות עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Grilled Spareribs 900g',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Рёбрышки свиные сперибс 900г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000224',
		category: 'meat',
		price: '100',
		available: true,
		recommended: false,
		sortOrder: 5,
		translations: {
			he: {
				name: 'סטייק צוואר לבן 700גר׳',
				description: ['מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Pork shoulder steak 700g',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Свиная шейная часть 700г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000225',
		category: 'meat',
		price: '100/150',
		available: true,
		recommended: false,
		sortOrder: 6,
		translations: {
			he: {
				name: 'פילה לבן בתנור 450/950גר׳',
				description: ['פילה ברוטב עם בצל ושמיר מעל, מוגש עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Oven roasted pork fillet 450/950g',
				description: ['Pork fillet in sauce topped with onion & dill, served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Филе свиное в печи 450/950г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000226',
		category: 'meat',
		price: '100',
		available: true,
		recommended: false,
		sortOrder: 7,
		translations: {
			he: {
				name: 'צלעות טלה 500גר׳',
				description: ['מוגשות עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Lamb chops 500g',
				description: ['Served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Рёбрышки бараньи 500г',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000227',
		category: 'meat',
		price: '70',
		available: true,
		recommended: false,
		sortOrder: 8,
		translations: {
			he: {
				name: 'נקניקיות טלה ״על האש״',
				description: ['שתי נקניקיות לא חריפות, מוגשות עם סלט ותפו״א (חמאה מוגשת בצד)'],
			},
			en: {
				name: 'Grilled lamb Irish sausages',
				description: ['Two non-spicy lamb sausages, served with salad & potato (butter on the side)'],
			},
			ru: {
				name: 'Колбаски из баранины "На гриле"',
				description: ['Подаётся с картофелем, салатом и соусом (сливочное масло отдельно)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000228',
		category: 'beverage',
		price: '12',
		available: true,
		recommended: false,
		sortOrder: 1,
		translations: {
			he: {
				name: 'צייסר הבית - ג׳ימסון',
				description: [],
			},
			en: {
				name: 'House Chaser - JAMESON',
				description: [],
			},
			ru: {
				name: 'Чейсер JAMESON',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000229',
		category: 'beverage',
		price: '28/30',
		available: true,
		recommended: false,
		sortOrder: 2,
		translations: {
			he: {
				name: 'בירה 0.3/0.5',
				description: [],
			},
			en: {
				name: 'Beer 0.3/0.5',
				description: [],
			},
			ru: {
				name: 'Пиво 0.3/0.5',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000230',
		category: 'beverage',
		price: '20',
		available: true,
		recommended: false,
		sortOrder: 3,
		translations: {
			he: {
				name: 'בירה 0%',
				description: ['הייניקן 0%'],
			},
			en: {
				name: 'Beer 0%',
				description: ['Heineken 0%'],
			},
			ru: {
				name: 'Пиво 0%',
				description: ['Heineken 0%'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000231',
		category: 'beverage',
		price: '35/120',
		available: true,
		recommended: false,
		sortOrder: 4,
		translations: {
			he: {
				name: 'יין',
				description: [
					'VillaWolf יין לבן - גוורצטרמינר',
					'RECANATI Yasmin Red יין אדום - קברנה סובניון ומרלו',
				],
			},
			en: {
				name: 'Wine',
				description: [
					'White wine - Gewurztraminer VillaWolf',
					'Red wine - Cabernet Sauvignon and Merlot RECANATI Yasmin Red',
				],
			},
			ru: {
				name: 'Вино',
				description: [
					'Белое вино - Gewurztraminer VillaWolf',
					'Красное вино - Каберне Совиньон и Мерло RECANATI Yasmin Red',
				],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000232',
		category: 'beverage',
		price: '15',
		available: true,
		recommended: false,
		sortOrder: 5,
		translations: {
			he: {
				name: 'שתייה קלה',
				description: [
					'קוקה קולה, קוקה קולה זירו, ספרייט',
					'ספרייט זירו, מירנדה, סודה, מי טוניק',
					'לא מוגז: תפוזים (פריגת), לימונענע (פריגת), חמוציות, עגבניות. לא סחוט, מוגש בכוס',
				],
			},
			en: {
				name: 'Cold Drinks',
				description: [
					'Coca-Cola, Coca-Cola Zero, 7up, 7up Zero, Miranda, Soda, Tonic',
					'Mineral water, Orange (Prigat), Lemonade (Prigat), Cranberry, Tomato',
				],
			},
			ru: {
				name: 'Холодные напитки',
				description: [
					'Coca-Cola, Coca-Cola Zero, Sprite, Sprite Zero, Miranda, содовая, Tonic',
					'Без газа: Апельсиновый (Пригат), клюквенный, лимонад (Пригат), томатный, минеральная вода',
					'Все соки не свежевыжатые и подаются в стакане',
				],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000233',
		category: 'beverage',
		price: '12',
		available: true,
		recommended: false,
		sortOrder: 6,
		translations: {
			he: {
				name: 'שתייה חמה',
				description: ['אספרסו / תה נענע, לימון'],
			},
			en: {
				name: 'Hot Drinks',
				description: ['Espresso, Tea (lemon, mint)'],
			},
			ru: {
				name: 'Горячие напитки',
				description: ['Эспрессо, Чай (мята, лимон)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000234',
		category: 'beverage',
		price: '20',
		available: true,
		recommended: false,
		sortOrder: 7,
		translations: {
			he: {
				name: 'אייריש קפה',
				description: ['אספרסו עם תמצית אייריש'],
			},
			en: {
				name: 'Irish Coffee',
				description: ['Espresso with Irish liqueur'],
			},
			ru: {
				name: 'Айриш кофе',
				description: ['Эспрессо с ирландским ликёром'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000235',
		category: 'cocktails',
		subcategory: 'tequila',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 1,
		translations: {
			he: {
				name: 'מרגריטה בטעמים (לא קפואה, לא גרוסה)',
				description: ['טקילה, טריפל סאק, לימון, (פטל / תות)'],
			},
			en: {
				name: 'Flavored Margarita (Not frozen, not blended)',
				description: ['Tequila, Triple sec, Lemon, (Strawberry / Raspberry)'],
			},
			ru: {
				name: 'Маргарита со вкусом',
				description: ['Текила, трипл сек, лимон, (клубника / малина)'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000236',
		category: 'cocktails',
		subcategory: 'tequila',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 2,
		translations: {
			he: {
				name: 'טקילה סאן ראיס',
				description: ['טקילה, תפוז'],
			},
			en: {
				name: 'Tequila Sunrise',
				description: ['Tequila, Orange'],
			},
			ru: {
				name: 'Текила Сан Райс',
				description: ['Текила, апельсин'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000237',
		category: 'cocktails',
		subcategory: 'vodka',
		price: '50',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'רפסודיה',
				description: ['וודקה, שנאפס אפרסק, פטל, תפוז, לימון'],
			},
			en: {
				name: 'Rhapsody',
				description: ['Vodka, peach schnapps, raspberry, orange, lemon'],
			},
			ru: {
				name: 'Рапсодия',
				description: ['Водка, персиковый шнапс, малина, апельсин, лимон'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000238',
		category: 'cocktails',
		subcategory: 'vodka',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 2,
		translations: {
			he: {
				name: 'לונג-איילנד',
				description: ['וודקה, רום, ג׳ין, טקילה, קולה'],
			},
			en: {
				name: 'Long Island',
				description: ['Vodka, rum, gin, tequila, cola'],
			},
			ru: {
				name: 'Лонг-Айленд',
				description: ['Водка, ром, джин, текила, кола'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000239',
		category: 'cocktails',
		subcategory: 'gin',
		price: '50',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'נגרוני',
				description: ['ג׳ין, וורמוט, קמפרי'],
			},
			en: {
				name: 'Negroni',
				description: ['Gin, vermouth, Campari'],
			},
			ru: {
				name: 'Негрони',
				description: ['Джин, вермут, Кампари'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000240',
		category: 'cocktails',
		subcategory: 'rum',
		price: '50',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'מוחיטו',
				description: ['רום, נענע, לימון'],
			},
			en: {
				name: 'Mojito',
				description: ['Rum, mint, lemon'],
			},
			ru: {
				name: 'Мохито',
				description: ['Ром, мята, лимон'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000241',
		category: 'cocktails',
		subcategory: 'non_alcoholic',
		price: '35',
		available: true,
		recommended: false,
		sortOrder: 1,
		translations: {
			he: {
				name: 'וירג׳ין מוחיטו',
				description: ['על בסיס ספרייט'],
			},
			en: {
				name: 'Virgin Mojito',
				description: ['Based on Sprite'],
			},
			ru: {
				name: 'Верджин Мохито',
				description: ['На основе спрайта'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000244',
		category: 'cocktails',
		subcategory: 'signature',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 1,
		translations: {
			he: {
				name: 'אורנג׳ Passoa',
				description: ['ליקר פסיפלורה, מיץ תפוזים'],
			},
			en: {
				name: 'Orange Passoa',
				description: ['Passion fruit liqueur, orange juice'],
			},
			ru: {
				name: 'Апельсиновый Пассоа',
				description: ['Ликёр маракуйя, апельсиновый сок'],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000242',
		category: 'desserts',
		subcategory: 'cakes',
		price: '50',
		available: true,
		recommended: true,
		sortOrder: 1,
		translations: {
			he: {
				name: 'פאי קרם אגוזים',
				description: [],
			},
			en: {
				name: 'Walnut Cream Pie',
				description: [],
			},
			ru: {
				name: 'Ореховый пай',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000245',
		category: 'desserts',
		subcategory: 'cakes',
		price: '50',
		available: true,
		recommended: false,
		sortOrder: 2,
		translations: {
			he: {
				name: 'עוגת שוקולד נוטלה',
				description: [],
			},
			en: {
				name: 'Nutella Sponge Cake',
				description: [],
			},
			ru: {
				name: 'Нутелла торт',
				description: [],
			},
		},
		schemaVersion: 2,
	},
	{
		_id: '65f000000000000000000243',
		category: 'desserts',
		subcategory: '',
		price: '25',
		available: true,
		recommended: false,
		sortOrder: 3,
		translations: {
			he: {
				name: 'גלידה ״בן & גריס״',
				description: [
					'שוקולד בראוניס - גלידת שוקולד עם חתיכות בראוניס',
					'בצק עוגיות - גלידת וניל עם בצק עוגיות שוקולד צ׳יפס',
					'קרם עוגיות - גלידת שמנת משובחת עם עוגיות במילוי קרם וניל',
					'צ׳אנקי מנקי - גלידת שמנת משובחת עם בננות, חתיכות פאדג׳ ואגוזי מלך',
					'דולצ׳ה דה לצ׳ה - גלידת שמנת משובחת עם ריבת חלב ופאדג׳',
				],
			},
			en: {
				name: "Ben & Jerry's ice cream",
				description: [
					'Chocolate Brownies - Chocolate ice cream with pieces of brownies',
					'Cookie Dough - Vanilla ice cream with chocolate chip cookie dough',
					'Cookie Cream - Cream ice cream with vanilla cream-filled cookies',
					'Chunky Monkey - Cream ice cream with bananas, fudge chunks and walnuts',
					'Dulce de Leche - Cream ice cream with caramel swirl and fudge',
				],
			},
			ru: {
				name: "Мороженое Ben & Jerry's",
				description: [
					'Chocolate Brownies - шоколадное мороженое с кусочками брауни',
					'Cookie Dough - ванильное мороженое с кусочками теста для печенья',
					'Cookie Cream - сливочное мороженое с печеньем и ванильным кремом',
					'Chunky Monkey - сливочное мороженое с бананами, фаджем и грецкими орехами',
					'Dulce de Leche - сливочное мороженое с варёной сгущёнкой и фаджем',
				],
			},
		},
		schemaVersion: 2,
	},
]

module.exports = {
	SEED_HOMEPAGE,
	SEED_PRICES,
}
