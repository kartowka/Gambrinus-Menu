const js = require('@eslint/js')

module.exports = [
	{
		ignores: ['src/assets/**/*.js', 'node_modules/**', '.worktrees/**'],
	},
	{
		...js.configs.recommended,
		files: ['src/**/*.js', 'scripts/**/*.js'],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'commonjs',
			globals: {
				Buffer: 'readonly',
				URL: 'readonly',
				URLSearchParams: 'readonly',
				__dirname: 'readonly',
				__filename: 'readonly',
				clearInterval: 'readonly',
				clearTimeout: 'readonly',
				console: 'readonly',
				exports: 'readonly',
				module: 'readonly',
				process: 'readonly',
				require: 'readonly',
				setInterval: 'readonly',
				setTimeout: 'readonly',
			},
		},
		rules: {
			...js.configs.recommended.rules,
			quotes: ['error', 'single', { avoidEscape: true }],
			semi: ['error', 'never'],
			'for-direction': 'error',
			'no-dupe-else-if': 'error',
			'no-constant-condition': 'error',
			'no-empty': 'error',
			'block-scoped-var': 'error',
			'default-case': 'error',
			'default-param-last': 'error',
			'no-unused-vars': [
				'error',
				{
					argsIgnorePattern: '^_',
					caughtErrorsIgnorePattern: '^_',
				},
			],
		},
	},
]
