// Regras comuns a todo o monorepo. Cada app acrescenta as suas (Next.js, Expo).
export default [
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
];
