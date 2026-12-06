// Preset do Tailwind/NativeWind com os tokens do Evo. Usado por apps/mobile (e pode ser usado na web).
const tokens = require('./tokens.json');

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

module.exports = {
  theme: {
    extend: {
      colors: Object.fromEntries(Object.entries(tokens.colors).map(([k, v]) => [kebab(k), v])),
      borderRadius: Object.fromEntries(Object.entries(tokens.radius).map(([k, v]) => [k, `${v}px`])),
      minHeight: { touch: `${tokens.minTouchTarget}px` },
      minWidth: { touch: `${tokens.minTouchTarget}px` },
    },
  },
};
