import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import base from '@evo/config/eslint.base.mjs';

export default [
  { files: ['src/**/*.ts', 'src/**/*.tsx'], languageOptions: { parser: tsParser }, plugins: { '@typescript-eslint': tsPlugin } },
  ...base,
];
