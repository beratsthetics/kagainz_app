// Sentry, hata raporlarının hangi satırdan geldiğini gösterebilmek için kaynak haritalarını işaretler.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
