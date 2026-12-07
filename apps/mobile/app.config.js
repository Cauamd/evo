// Ajustes que dependem do tipo de build. O resto está em app.json.
// APP_VARIANT=development (perfil "development" do eas.json): o app pode falar por HTTP com o
// Supabase local. Builds de loja não permitem HTTP.
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'development') return config;
  return {
    ...config,
    name: `${config.name} (dev)`,
    plugins: [...config.plugins, ['expo-build-properties', { android: { usesCleartextTraffic: true } }]],
  };
};
