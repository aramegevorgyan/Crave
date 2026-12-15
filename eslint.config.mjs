import ts from '@typescript-eslint/parser'
export default [
  { ignores: ['node_modules/**', '**/.next/**', '**/out/**', 'build/**', 'cdk.out/**'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: ts, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-constant-condition': 'error',
      'no-debugger': 'error',
      'no-duplicate-case': 'error',
    },
  },
]
