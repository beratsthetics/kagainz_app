// node --test için: uzantısız göreli importları .ts dosyasına çözer (uygulama kodu Metro ile aynı kalır).
import { registerHooks } from 'node:module';

// lib/i18n telefonun dilini okuyan yerel modülü ister; testte Türkçe metin olduğu gibi döner.
const I18N = `data:text/javascript,${encodeURIComponent(
  "export const locale = () => 'tr-TR'; export const tx = (s, a = []) => s.replace(/\\{(\\d+)\\}/g, (_, i) => a[i]);",
)}`;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './i18n') return { url: I18N, shortCircuit: true };
    try {
      return next(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier)) return next(specifier + '.ts', context);
      throw e;
    }
  },
});
