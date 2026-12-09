// node --test için: uzantısız göreli importları .ts dosyasına çözer (uygulama kodu Metro ile aynı kalır).
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier)) return next(specifier + '.ts', context);
      throw e;
    }
  },
});
