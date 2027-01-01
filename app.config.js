// app.json'daki ayarların üstüne derleme anında eklenenler.
// Web önizlemesi kagainz.com/app altında yayınlanır: EXPO_PUBLIC_DEMO=1 ile derlenince bütün
// dosya ve sayfa adresleri /app ile başlar. Başka bir yola koymak için KAGAINZ_WEB_BASE=/yol ver.
module.exports = ({ config }) => {
  const base = process.env.KAGAINZ_WEB_BASE ?? (process.env.EXPO_PUBLIC_DEMO === '1' ? '/app' : undefined);
  if (!base) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl: base } };
};
