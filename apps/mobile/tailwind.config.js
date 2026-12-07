/** @type {import('tailwindcss').Config} */
module.exports = {
  // O app é sempre escuro; 'class' evita o erro de NativeWind ao Expo forçar o esquema de cor.
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset'), require('@evo/ui-tokens/tailwind.preset')],
  theme: { extend: {} },
  plugins: [],
};
