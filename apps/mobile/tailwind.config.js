/** @type {import('tailwindcss').Config} */
module.exports = {
  // O app é sempre escuro; 'class' evita o erro de NativeWind ao Expo forçar o esquema de cor.
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset'), require('@evo/ui-tokens/tailwind.preset')],
  // NativeWind usa 1rem = 14 px no app, então h-11 virava 38,5 dp e h-12 virava 42 dp. A regra do app é alvo de
  // toque de 44 dp; fixamos 11 e 12 em px para que o botão renderize no tamanho que o desenho pede.
  theme: { extend: { spacing: { 11: '44px', 12: '48px' } } },
  plugins: [],
};
