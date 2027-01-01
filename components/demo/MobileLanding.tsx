// Web önizlemesi, telefon tarayıcısı (yalnız web, EXPO_PUBLIC_DEMO=1): önce bir açılış sayfası görünür.
// Üstte "İndirmeden dene" ve kısa açıklama; aşağı kaydırdıkça ortadaki telefon yatık duruşundan doğrulup
// büyür. Telefonun ekranında gerçek uygulama çalışır (aynı uygulama, küçültülmüş); telefona dokununca
// ekranı kaplayarak açılır ve uygulama tam ekran kullanılır. Altta ekranlar ve "Fikrini yaz" bölümü var.
// Görünüm ham CSS ile yazıldı: kaydırmaya bağlı büyüme ve 3D dönüş react-native stilleriyle yapılamıyor.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { Emoji } from '@/components/Emoji';
import { LOGO_BLUE, LOGO_LEG, LOGO_SLASH, LOGO_STEM } from '@/components/Logo';
import { DEMO_TIERS, demoTier, GUIDE } from '@/lib/demo';
import { FEEDBACK_KINDS, type FeedbackKind } from '@/lib/feedback';
import { translate } from '@/lib/i18n';
import { TIER_INFO, type Tier } from '@/lib/tiers';

import { STATUS_CSS, StatusBar } from './DemoStage';

// Telefon ekranının üst çubuğu (saat, Dynamic Island) ve çerçeve kalınlığı, mantıksal piksel.
const SB = 50;
const BEZ = 12;
// Açılış kaydırma payı: sahne bu kadar ekran boyu sürer, telefon bu sürede büyür.
const STAGE_VH = 2.2;
const ENTER_MS = 560;

const t = (s: string) => translate(s);

const FEEDBACK_EMOJI: Record<FeedbackKind, string> = { oneri: '💡', hata: '🐞', sikayet: '😕' };

type Mode = 'landing' | 'entering' | 'app';

// Telefonun üst kenarı ortadan döner (geriye yatık duruş), sonra ölçeklenir. Her durumda aynı işlem
// sırası kullanılır ki açılış geçişi yumuşak olsun.
const rigTransform = (cx: number, y: number, tilt: number, half: number, s: number) =>
  `translate(${cx}px, ${y}px) perspective(1400px) rotateX(${tilt}deg) scale(${s}) translateX(${-half}px)`;

const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

export function MobileLanding({
  onGo,
  onTour,
  children,
  mode,
  setMode,
}: {
  onGo: (path: string) => void;
  onTour: () => void;
  // Uygulamanın kendisi (çubuğuyla birlikte). Açılış sayfasında telefonun içinde küçük görünür.
  children: ReactNode;
  mode: Mode;
  setMode: (m: Mode) => void;
}) {
  const { w, h } = useViewport();
  const scroller = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const rig = useRef<HTMLDivElement | null>(null);
  const hint = useRef<HTMLDivElement | null>(null);
  const phoneRect = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const [tier] = useState<Tier>(demoTier);

  // Telefonun mantıksal boyutu: ekran = tarayıcının kendisi, üstte saat çubuğu, çevresinde çerçeve.
  const bodyW = w + BEZ * 2;
  const bodyH = h + SB + BEZ * 2;
  // Başta küçük, sonunda ekrana neredeyse sığacak kadar; üstte "Dokun" etiketine yer kalır.
  const sMax = Math.min((h * 0.84) / bodyH, (w * 0.9) / bodyW);
  const sMin = sMax * 0.62;

  const layout = useCallback(() => {
    const el = rig.current;
    const st = stage.current;
    if (!el || !st || mode !== 'landing') return;
    const r = st.getBoundingClientRect();
    const p = ease(clamp(-r.top / Math.max(1, r.height - h)));
    const s = sMin + (sMax - sMin) * p;
    const tilt = (1 - p) * 24;
    // Sahne ekrana yapışmadan önce telefon sahneyle birlikte yukarı kayar.
    const cy = Math.max(r.top, Math.min(0, r.top + r.height - h)) + h / 2 + h * 0.035 + (1 - p) * h * 0.04;
    const x = w / 2 - (bodyW * s) / 2;
    const y = cy - (bodyH * s) / 2;
    el.style.transform = rigTransform(x + (bodyW * s) / 2, y, tilt, bodyW / 2, s);
    phoneRect.current = { x, y, w: bodyW * s, h: bodyH * s };
    if (hint.current) hint.current.style.opacity = String(clamp((p - 0.55) / 0.3));
  }, [mode, h, w, bodyW, bodyH, sMin, sMax]);

  useEffect(() => {
    if (mode !== 'landing') return;
    const sc = scroller.current;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(layout);
    };
    layout();
    sc?.addEventListener('scroll', on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sc?.removeEventListener('scroll', on);
    };
  }, [mode, layout]);

  // Telefona dokununca ekranı kaplayarak açılır: çerçeve ve saat çubuğu ekranın dışına taşınır.
  const enter = useCallback(
    (path?: string) => {
      if (mode !== 'landing') return;
      if (path) onGo(path);
      const el = rig.current;
      if (el) {
        el.style.transition = `transform ${ENTER_MS}ms cubic-bezier(.2,.8,.2,1)`;
        el.style.transform = rigTransform(-BEZ + bodyW / 2, -(BEZ + SB), 0, bodyW / 2, 1);
      }
      setMode('entering');
      setTimeout(() => {
        if (el) {
          el.style.transition = '';
          el.style.transform = '';
        }
        setMode('app');
      }, ENTER_MS);
    },
    [mode, onGo, setMode, bodyW],
  );

  const tapStage = (e: { clientX: number; clientY: number }) => {
    const r = phoneRect.current;
    if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) enter();
  };

  const pickTier = (x: Tier) => {
    const q = new URLSearchParams(location.search);
    q.set('previewTier', x);
    location.search = q.toString();
  };

  return (
    <div className={`ml-root ml-${mode}`}>
      <style>{CSS + STATUS_CSS}</style>

      <div className="ml-scroll" ref={scroller} aria-hidden={mode === 'app'}>
        <header className="ml-top">
          <svg className="ml-logo" viewBox="0 0 358 423" aria-label="Kagainz">
            <polygon points={LOGO_STEM} fill="#F5F5F6" />
            <polygon points={LOGO_LEG} fill="#F5F5F6" />
            <polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
          </svg>
          <span className="ml-word">KAGAINZ</span>
          <span className="ml-tag">{t('Önizleme')}</span>
        </header>

        <section className="ml-hero">
          <h1 className="ml-h1">{t('İNDİRMEDEN DENE')}</h1>
          <p className="ml-lead">
            {t('Aşağıdaki telefon gerçek uygulama. Dokun, yemek ekle, antrenmana başla, ligine bak.')}
          </p>
          <p className="ml-fine">
            {t('Örnek verilerle çalışır. Hesap açılmaz, yazdıkların yalnız bu tarayıcıda kalır.')}
          </p>
          <div className="ml-actions">
            <button type="button" className="ml-cta" onClick={() => enter()}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
              </svg>
              {t('Hemen dene')}
            </button>
            <button
              type="button"
              className="ml-ghost"
              onClick={() => {
                onTour();
                enter();
              }}>
              {t('Kısa turu başlat')}
            </button>
          </div>
          <div className="ml-scrollhint" aria-hidden>
            <span>{t('Kaydır, telefon büyüsün')}</span>
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path
                d="M6 9l6 6 6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </section>

        <section className="ml-stage" ref={stage} style={{ height: h * STAGE_VH }} onClick={tapStage}>
          <div className="ml-sticky">
            <div className="ml-glow" />
            <div className="ml-hint" ref={hint}>
              {t('Dokun, uygulamayı aç')}
            </div>
          </div>
        </section>

        <section className="ml-section">
          <h2 className="ml-h2">{t('Neler yapabilirsin?')}</h2>
          <div className="ml-list">
            {GUIDE.map((stop) => (
              <button key={stop.path} type="button" className="ml-row" onClick={() => enter(stop.path)}>
                <span className="ml-emoji">
                  <Emoji char={stop.emoji} size={26} />
                </span>
                <span className="ml-row-text">
                  <span className="ml-row-title">{t(stop.title)}</span>
                  <span className="ml-row-sub">{t(stop.body)}</span>
                </span>
                <svg className="ml-chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                  <path
                    d="M9 6l6 6-6 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ))}
          </div>
        </section>

        <section className="ml-section">
          <div className="ml-card">
            <h2 className="ml-h2">{t('Fikrini yaz')}</h2>
            <p className="ml-body">
              {t(
                'Neyi değiştirelim, neyi düzeltelim, seni ne rahatsız ediyor? Yazdığın doğrudan Kagainz ekibine gelir.',
              )}
            </p>
            <div className="ml-kinds">
              {FEEDBACK_KINDS.map((k) => (
                <button key={k.id} type="button" className="ml-kind" onClick={() => enter(`/feedback?kind=${k.id}`)}>
                  <Emoji char={FEEDBACK_EMOJI[k.id]} size={26} />
                  <span className="ml-kind-title">{t(k.label)}</span>
                  <span className="ml-kind-sub">{t(k.sub)}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="ml-section">
          <h2 className="ml-h3">{t('Hangi paketle bakılsın?')}</h2>
          <div className="ml-seg" role="group" aria-label={t('Paket')}>
            {DEMO_TIERS.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={x === tier}
                className={x === tier ? 'ml-seg-on' : undefined}
                onClick={() => pickTier(x)}>
                {TIER_INFO[x].name}
              </button>
            ))}
          </div>
        </section>

        <footer className="ml-foot">
          <p>{t('Kagainz yakında App Store ve Google Play’de.')}</p>
          <p className="ml-foot-fine">{t('Satın alma, kamera ve bildirimler telefondaki uygulamada çalışır.')}</p>
        </footer>
      </div>

      {/* Telefon: çerçeve, saat çubuğu ve içinde uygulamanın kendisi. Açılışta dokunuşlar alttaki sayfaya geçer. */}
      <div className="ml-rig" ref={rig} style={{ width: bodyW, height: bodyH }}>
        <div className="ml-body-frame" />
        <div className="ml-screen" style={{ width: w, height: h + SB }}>
          <StatusBar />
          <div className="ml-inner" style={{ top: SB, width: w, height: h }}>
            {children}
          </div>
          <div className="kz-home" aria-hidden />
        </div>
      </div>
    </div>
  );
}

const CSS = `
.ml-root{position:fixed;inset:0;background:#08090B;color:#F5F5F6;font-family:Inter_400Regular,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.ml-scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;z-index:1;transition:opacity .35s ease}
.ml-entering .ml-scroll{opacity:0}
.ml-root.ml-app .ml-scroll{visibility:hidden}

.ml-top{display:flex;align-items:center;gap:10px;padding:18px 20px 0}
.ml-logo{height:24px;width:auto}
.ml-word{font-family:Oswald_700Bold,sans-serif;font-size:20px;letter-spacing:.5px}
.ml-tag{font-family:Inter_600SemiBold,sans-serif;font-size:12px;color:#60A5FA;background:rgba(59,130,246,.16);padding:4px 10px;border-radius:999px}

.ml-hero{padding:34px 22px 8px;position:relative;z-index:3}
.ml-h1{font-family:Oswald_700Bold,sans-serif;font-weight:700;font-size:clamp(46px,14vw,64px);line-height:.92;margin:0 0 16px;letter-spacing:.5px;
  background:linear-gradient(180deg,#FFFFFF 30%,#9EA3AE);-webkit-background-clip:text;background-clip:text;color:transparent}
.ml-lead{font-size:17px;line-height:1.5;margin:0 0 8px;color:#E4E5E9}
.ml-fine{font-size:14px;line-height:1.5;margin:0 0 22px;color:#8E8F98}
.ml-actions{display:flex;flex-direction:column;gap:10px}
.ml-cta,.ml-ghost{display:flex;align-items:center;justify-content:center;gap:10px;height:54px;border-radius:999px;cursor:pointer;
  font-family:Inter_600SemiBold,sans-serif;font-size:16px;-webkit-tap-highlight-color:transparent}
.ml-cta{border:0;background:#F5F5F6;color:#08090B;box-shadow:0 10px 40px rgba(0,115,249,.35)}
.ml-ghost{border:1px solid #34353D;background:transparent;color:#F5F5F6}
.ml-cta:active,.ml-ghost:active{transform:scale(.98)}
.ml-scrollhint{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:26px;font-size:13px;color:#8E8F98;animation:ml-bob 1.8s ease-in-out infinite}

.ml-stage{position:relative;cursor:pointer}
.ml-sticky{position:sticky;top:0;height:100vh;height:100dvh;overflow:hidden;pointer-events:none}
.ml-glow{position:absolute;left:50%;top:50%;width:160vw;height:120vh;transform:translate(-50%,-50%);
  background:radial-gradient(closest-side,rgba(0,115,249,.30),rgba(0,115,249,.08) 55%,transparent 75%)}
.ml-hint{position:absolute;left:50%;top:max(10px,1.6vh);transform:translateX(-50%);opacity:0;white-space:nowrap;z-index:3;
  font-family:Inter_600SemiBold,sans-serif;font-size:14px;color:#fff;background:#0073F9;padding:9px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(0,115,249,.45)}

.ml-section{padding:28px 18px 4px;position:relative;z-index:3}
.ml-h2{font-family:Oswald_700Bold,sans-serif;font-size:30px;line-height:1;margin:0 0 14px;letter-spacing:.3px}
.ml-h3{font-family:Inter_600SemiBold,sans-serif;font-size:14px;color:#8E8F98;margin:0 0 10px}
.ml-body{font-size:15px;line-height:1.5;color:#A9AAB2;margin:0 0 16px}
.ml-list{border:1px solid #24252B;border-radius:20px;background:#111215;overflow:hidden}
.ml-row{display:flex;align-items:center;gap:14px;width:100%;padding:14px 14px 14px 16px;border:0;background:transparent;color:#F5F5F6;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ml-row+.ml-row{border-top:1px solid #1F2026}
.ml-row:active{background:#17181C}
.ml-emoji{display:inline-flex;width:26px;height:26px;flex:none}
.ml-row-text{flex:1;min-width:0}
.ml-row-title{display:block;font-family:Inter_600SemiBold,sans-serif;font-size:16px}
.ml-row-sub{display:block;margin-top:2px;font-size:13px;line-height:1.4;color:#8E8F98}
.ml-chev{color:#656771;flex:none}

.ml-card{padding:22px 18px 18px;border-radius:24px;border:1px solid #24304A;background:linear-gradient(180deg,rgba(59,130,246,.12),rgba(59,130,246,.03))}
.ml-kinds{display:grid;gap:10px}
.ml-kind{display:grid;grid-template-columns:26px 1fr;column-gap:14px;row-gap:2px;align-items:center;padding:14px 16px;border-radius:18px;border:1px solid #2A2B31;
  background:#111215;color:#F5F5F6;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ml-kind>:first-child{grid-row:1 / span 2}
.ml-kind:active{border-color:#3B82F6}
.ml-kind-title{font-family:Inter_600SemiBold,sans-serif;font-size:16px}
.ml-kind-sub{font-size:13px;line-height:1.4;color:#8E8F98}

.ml-seg{display:flex;padding:4px;border-radius:999px;background:rgba(255,255,255,.04);border:1px solid #24252B}
.ml-seg button{flex:1;border:0;background:transparent;color:#8E8F98;font-family:Inter_600SemiBold,sans-serif;font-size:14px;height:38px;border-radius:999px;cursor:pointer}
.ml-seg .ml-seg-on{background:#1F2026;color:#F5F5F6}

.ml-foot{padding:34px 22px calc(40px + env(safe-area-inset-bottom));text-align:center;font-size:14px;color:#A9AAB2}
.ml-foot p{margin:0 0 6px}
.ml-foot-fine{font-size:12.5px;color:#656771}

/* Telefon: kaydırmaya göre konumu ve boyutu her karede JS ile verilir (transform). */
.ml-rig{position:fixed;left:0;top:0;z-index:2;transform-origin:0 0;pointer-events:none;will-change:transform}
.ml-body-frame{position:absolute;inset:0;border-radius:64px;background:#000;transition:opacity .3s ease;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),inset 0 0 0 3px #9A9EA8,inset 0 0 0 4px #3A3D44,inset 0 0 0 6px #000,0 50px 90px -20px rgba(0,0,0,.9),0 0 120px rgba(0,115,249,.18)}
.ml-screen{position:absolute;left:${BEZ}px;top:${BEZ}px;border-radius:52px;overflow:hidden;background:#08090B;transition:border-radius .4s ease}
.ml-inner{position:absolute;left:0;overflow:hidden;display:flex;flex-direction:column}
.ml-entering .ml-body-frame,.ml-root.ml-app .ml-body-frame{opacity:0}
.ml-entering .ml-screen{border-radius:0}

/* Uygulama açıkken: telefon çerçevesi yok, uygulama ekranın tamamı. */
.ml-root.ml-app .ml-rig{position:fixed;inset:0;width:auto !important;height:auto !important;transform:none;pointer-events:auto}
.ml-root.ml-app .ml-screen{position:absolute;inset:0;width:auto !important;height:auto !important;border-radius:0}
.ml-root.ml-app .ml-inner{inset:0;top:0 !important;width:auto !important;height:auto !important}
.ml-root.ml-app .kz-status,.ml-root.ml-app .kz-home{display:none}

@keyframes ml-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}
@media (prefers-reduced-motion:reduce){.ml-scrollhint{animation:none}}
`;
