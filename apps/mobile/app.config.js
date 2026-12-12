// Ajustes que dependem do tipo de build. O resto está em app.json.
// APP_VARIANT=development (perfil "development" do eas.json): o app pode falar por HTTP com o
// Supabase local. Builds de loja não permitem HTTP. Essa variante tem outro pacote (com.evo.app.dev)
// e outro nome, para instalar no mesmo aparelho ao lado do app final.
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'development') return config;
  return {
    ...config,
    name: `${config.name} (dev)`,
    android: { ...config.android, package: 'com.evo.app.dev' },
    plugins: [...config.plugins, ['expo-build-properties', { android: { usesCleartextTraffic: true } }]],
  };
};
