// Web önizlemesinin geniş ekran sayfası (yalnız web, EXPO_PUBLIC_DEMO=1). Kaydırma yoktur: tek bir sahne.
// Ortada ışıklı bir zeminde duran 3D telefon; içinde gerçek uygulama çalışır (aynı adres, ?embed=1 ile iframe),
// ziyaretçi doğrudan dokunup kullanır. Fare telefonun dışındayken telefon imlece doğru hafifçe döner,
// telefonun üstüne gelince düzleşir ki kullanırken yamuk durmasın. Solda kısa açıklama ve tur, sağda ekranlar.
// Görünüm ham CSS ile yazıldı: react-native stilleri 3D dönüşüm ve perspektif zincirini taşımıyor.
import { useEffect, useRef, useState } from 'react';

import { Emoji } from '@/components/Emoji';
import { LOGO_BLUE, LOGO_LEG, LOGO_SLASH, LOGO_STEM } from '@/components/Logo';
import { appPath, DEMO_TIERS, demoTier, GUIDE, onDemoMessage, postToApp, type GuideStop } from '@/lib/demo';
import { translate } from '@/lib/i18n';
import { TIER_INFO, type Tier } from '@/lib/tiers';

// Telefonun içindeki uygulamanın mantıksal boyutu (iPhone 15 ekranı) ve çerçeve kalınlığı.
const SCREEN_W = 390;
const SCREEN_H = 844;
const BEZEL = 12;
// Üstte saat ve Dynamic Island, altta ana ekran çizgisi: uygulama aradaki alanı görür.
const STATUS_H = 50;
const HOME_H = 22;
const BODY_W = SCREEN_W + BEZEL * 2;
const BODY_H = SCREEN_H + BEZEL * 2;
// Gövdenin kalınlığı: arka arkaya dizilen katmanlar yan yüzeyi oluşturur.
const DEPTH_LAYERS = 20;
// Fare hareket ederken telefon imlece doğru döner; fare durunca bu süre sonra düzleşir.
// Eğik duran bir ekranı tarayıcı keskin çizemiyor (yazılar bulanıklaşıyor), düz duruş hep keskindir.
const SETTLE_MS = 900;
const FLAT = { x: 0, y: 0 };

const t = (s: string) => translate(s);

function isActive(stop: GuideStop, at: string) {
  if (stop.path === '/') return at === '/';
  return at === stop.path || at.startsWith(stop.path + '/');
}

// İframe'e verilecek sayfa adresi. Sayfa başka bir klasöre konduysa (önizleme bağlantısı) açılış adresi
// sayfanın başında saklanır; yönlendirici adres satırını değiştirse de aynı dosya yüklenir.
function pagePath() {
  return (globalThis as { __KZSRC?: string }).__KZSRC ?? location.pathname;
}

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

export function DemoStage() {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const rig = useRef<HTMLDivElement | null>(null);
  const glare = useRef<HTMLDivElement | null>(null);
  const { w, h } = useViewport();
  const [at, setAt] = useState(() => appPath(location.pathname));
  const [tier, setTier] = useState<Tier>(demoTier);
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);
  const [src] = useState(() => {
    const q = new URLSearchParams(location.search);
    q.set('embed', '1');
    return `${pagePath()}?${q.toString()}`;
  });

  // Telefon pencereye sığacak kadar küçültülür (CSS zoom: tarayıcı ekranı bu boyutta keskin çizer);
  // içindeki uygulama yine 390 genişlik görür.
  const scale = Math.min(1, (h - 72 - 44 - 48) / BODY_H, (w * 0.34) / BODY_W);

  // Uygulama içindeki her geçiş adres satırına yazılır: sayfa yenilenince aynı ekran açılır.
  useEffect(
    () =>
      onDemoMessage((m) => {
        if (!m.at) return;
        setAt(m.at);
        const q = new URLSearchParams(location.search);
        q.delete('embed');
        const s = q.toString();
        const base = location.pathname.slice(0, location.pathname.length - appPath(location.pathname).length);
        history.replaceState(null, '', `${base}${m.at === '/' ? '/' : m.at}${s ? `?${s}` : ''}`);
      }),
    [],
  );

  // Eğim: hedef açıya yumuşakça yaklaşır. Telefonun üstündeyken hedef düz duruştur.
  const target = useRef({ ...FLAT });
  const over = useRef(false);
  const kickRef = useRef(() => undefined as void);
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cur = { ...FLAT };
    let settle = 0;
    let raf = 0;
    // Açı hedefe varınca döngü durur. Düz duruşa varınca dönüşüm tamamen kaldırılır:
    // tarayıcı ekranı yeniden keskin çizer, kullanırken yazılar bulanık görünmez.
    const tick = () => {
      const goal = over.current ? { x: 0, y: 0 } : target.current;
      cur.x += (goal.x - cur.x) * 0.1;
      cur.y += (goal.y - cur.y) * 0.1;
      const done = Math.abs(goal.x - cur.x) < 0.02 && Math.abs(goal.y - cur.y) < 0.02;
      if (done) Object.assign(cur, goal);
      const flat = done && cur.x === 0 && cur.y === 0;
      if (rig.current)
        rig.current.style.transform = flat ? 'none' : `rotateX(${cur.x.toFixed(2)}deg) rotateY(${cur.y.toFixed(2)}deg)`;
      if (glare.current) glare.current.style.opacity = flat ? '0' : '1';
      if (glare.current) glare.current.style.backgroundPosition = `${50 + cur.y * 2.2}% ${50 - cur.x * 2.2}%`;
      raf = done ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!still && !raf) raf = requestAnimationFrame(tick);
    };
    kickRef.current = kick;
    const move = (e: MouseEvent) => {
      if (still || over.current) return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      target.current = { x: -ny * 8, y: nx * 22 };
      kick();
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        target.current = { ...FLAT };
        kick();
      }, SETTLE_MS);
    };
    if (!still) tick();
    window.addEventListener('mousemove', move);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      window.removeEventListener('mousemove', move);
    };
  }, []);

  const go = (path: string) => {
    setTouched(true);
    postToApp(frame.current, { go: path });
  };
  const tour = () => {
    setTouched(true);
    postToApp(frame.current, { tour: true });
  };
  const pickTier = (next: Tier) => {
    setTier(next);
    setReady(false);
    const q = new URLSearchParams(location.search);
    q.set('previewTier', next);
    history.replaceState(null, '', `${location.pathname}?${q.toString()}`);
    q.set('embed', '1');
    if (frame.current) frame.current.src = `${pagePath()}?${q.toString()}`;
  };
  const active = GUIDE.find((s) => isActive(s, at));

  return (
    <div className="kz-stage">
      <style>{CSS}</style>
      <div className="kz-glow" />
      <svg className="kz-slash" viewBox="190 -4 172 100" aria-hidden>
        <polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
      </svg>
      <div className="kz-floor" />

      <header className="kz-top">
        <svg className="kz-logo" viewBox="0 0 358 423" aria-label="Kagainz">
          <polygon points={LOGO_STEM} fill="#F5F5F6" />
          <polygon points={LOGO_LEG} fill="#F5F5F6" />
          <polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
        </svg>
        <span className="kz-word">KAGAINZ</span>
        <span className="kz-tag">{t('Önizleme')}</span>
        <span className="kz-soon">{t('Yakında App Store ve Google Play’de')}</span>
      </header>

      <section className="kz-intro">
        <h1 className="kz-h1">{t('İNDİRMEDEN DENE')}</h1>
        <p className="kz-lead">
          {t('Ortadaki telefon gerçek uygulama. Dokun, yemek ekle, antrenmana başla, ligine bak.')}
        </p>
        <p className="kz-fine">
          {t('Örnek verilerle çalışır. Hesap açılmaz, yazdıkların yalnız bu tarayıcıda kalır.')}
        </p>
        <button type="button" className="kz-cta" onClick={tour}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
          </svg>
          {t('Kısa turu başlat')}
        </button>
        <div className="kz-tiers" role="group" aria-label={t('Paket')}>
          <span className="kz-tiers-label">{t('Hangi paketle bakılsın?')}</span>
          <div className="kz-seg">
            {DEMO_TIERS.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={x === tier}
                className={x === tier ? 'kz-seg-on' : undefined}
                onClick={() => pickTier(x)}>
                {TIER_INFO[x].name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="kz-center" style={{ width: BODY_W * scale, height: BODY_H * scale }}>
        <div className="kz-scale" style={{ zoom: scale }}>
          <div className="kz-enter">
            <div
              ref={rig}
              className="kz-rig"
              onMouseEnter={() => {
                over.current = true;
                setTouched(true);
                kickRef.current();
              }}
              onMouseLeave={() => {
                over.current = false;
                kickRef.current();
              }}>
              {Array.from({ length: DEPTH_LAYERS }, (_, i) => (
                <div key={i} className="kz-layer" style={{ transform: `translateZ(${-(i + 1) * 1.25}px)` }} />
              ))}
              <div className="kz-btn kz-btn-a" />
              <div className="kz-btn kz-btn-b" />
              <div className="kz-btn kz-btn-c" />
              <div className="kz-front">
                <div className="kz-screen">
                  <StatusBar />
                  <iframe
                    ref={frame}
                    src={src}
                    title={t('Kagainz önizleme')}
                    onLoad={() => setTimeout(() => setReady(true), 700)}
                  />
                  <div className="kz-home" aria-hidden />
                  <div className={ready ? 'kz-boot kz-boot-off' : 'kz-boot'}>
                    <svg viewBox="0 0 358 423" width="56" aria-hidden>
                      <polygon points={LOGO_STEM} fill="#F5F5F6" />
                      <polygon points={LOGO_LEG} fill="#F5F5F6" />
                      <polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
                    </svg>
                  </div>
                </div>
                <div ref={glare} className="kz-glare" />
              </div>
            </div>
          </div>
          <div className="kz-shadow" />
        </div>
        <div className={touched ? 'kz-hint kz-hint-off' : 'kz-hint'} aria-hidden>
          {t('Dokun, gerçekten çalışıyor')}
        </div>
      </div>

      <nav className="kz-dock" aria-label={t('Ekranlar')}>
        {GUIDE.map((stop) => {
          const on = isActive(stop, at);
          return (
            <button
              key={stop.path}
              type="button"
              className={on ? 'kz-stop kz-stop-on' : 'kz-stop'}
              onClick={() => go(stop.path)}>
              <span className="kz-emoji">
                <Emoji char={stop.emoji} size={22} />
              </span>
              <span className="kz-stop-title">{t(stop.title)}</span>
            </button>
          );
        })}
        <p className="kz-note">{active ? t(active.body) : ' '}</p>
        <button
          type="button"
          className={at.startsWith('/feedback') ? 'kz-ask kz-ask-on' : 'kz-ask'}
          onClick={() => go('/feedback')}>
          <span className="kz-emoji">
            <Emoji char="💬" size={20} />
          </span>
          <span>
            <span className="kz-ask-title">{t('Fikrini yaz')}</span>
            <span className="kz-ask-sub">{t('Neyi değiştirelim, neyi düzeltelim?')}</span>
          </span>
        </button>
      </nav>

      <footer className="kz-foot">{t('Satın alma, kamera ve bildirimler telefondaki uygulamada çalışır.')}</footer>
    </div>
  );
}

// Telefonun üst çubuğu: saat, Dynamic Island, sinyal, Wi-Fi ve pil. Saat ziyaretçinin saatidir.
export function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);
  const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
  return (
    <div className="kz-status" aria-hidden>
      <span className="kz-time">{time}</span>
      <span className="kz-island">
        <span className="kz-lens" />
      </span>
      <span className="kz-icons">
        <svg viewBox="0 0 18 12" width="18" height="12">
          <rect x="0" y="8" width="3" height="4" rx="1" fill="#fff" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#fff" />
          <rect x="10" y="3" width="3" height="9" rx="1" fill="#fff" />
          <rect x="15" y="0" width="3" height="12" rx="1" fill="#fff" />
        </svg>
        <svg viewBox="0 0 16 12" width="16" height="12">
          <path d="M8 11.5 5.6 9.1a3.4 3.4 0 0 1 4.8 0z" fill="#fff" />
          <path d="M3.5 7a6.4 6.4 0 0 1 9 0l-1.4 1.4a4.4 4.4 0 0 0-6.2 0z" fill="#fff" />
          <path d="M1.4 4.9a9.4 9.4 0 0 1 13.2 0L13.2 6.3a7.4 7.4 0 0 0-10.4 0z" fill="#fff" />
        </svg>
        <svg viewBox="0 0 27 13" width="27" height="13">
          <rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="rgba(255,255,255,.45)" />
          <rect x="2.5" y="2.5" width="17" height="8" rx="2" fill="#fff" />
          <path d="M25 4.5v4a2 2 0 0 0 0-4z" fill="rgba(255,255,255,.45)" />
        </svg>
      </span>
    </div>
  );
}

// Telefonun üst çubuğu ve ana ekran çizgisi; telefon tarayıcısındaki açılış sayfası da kullanır.
export const STATUS_CSS = `
.kz-status{position:absolute;left:0;right:0;top:0;height:${STATUS_H}px;display:flex;align-items:center;justify-content:space-between;padding:4px 30px 0 44px;color:#fff;font-family:Inter_600SemiBold,sans-serif;font-size:16px;letter-spacing:-.2px}
.kz-time{width:64px}
.kz-island{position:absolute;left:50%;top:11px;width:122px;height:35px;margin-left:-61px;border-radius:20px;background:#000;box-shadow:0 0 0 1px rgba(255,255,255,.04)}
.kz-lens{position:absolute;right:13px;top:11px;width:13px;height:13px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#3b4a7a,#0b0f1e 55%,#000)}
.kz-icons{display:flex;align-items:center;gap:6px}
.kz-home{position:absolute;left:50%;bottom:8px;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:#F5F5F6;opacity:.9;pointer-events:none}
`;

const CSS = `
${STATUS_CSS}
.kz-stage{position:fixed;inset:0;overflow:hidden;background:#08090B;color:#F5F5F6;font-family:Inter_400Regular,system-ui,sans-serif;
  display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);grid-template-rows:72px 1fr 44px;align-items:center;
  -webkit-font-smoothing:antialiased}
.kz-glow{position:absolute;left:50%;top:46%;width:1100px;height:900px;transform:translate(-50%,-50%);pointer-events:none;
  background:radial-gradient(closest-side,rgba(0,115,249,.30),rgba(0,115,249,.08) 55%,transparent 75%)}
.kz-slash{position:absolute;left:50%;top:40%;width:min(110vw,1500px);transform:translate(-38%,-58%) rotate(-4deg);opacity:.07;pointer-events:none;filter:blur(1px)}
.kz-floor{position:absolute;left:-25%;right:-25%;bottom:-38%;height:78%;pointer-events:none;transform:perspective(900px) rotateX(74deg);transform-origin:50% 0;
  background-image:linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px);
  background-size:64px 64px;-webkit-mask-image:radial-gradient(ellipse 50% 60% at 50% 0%,#000 0%,transparent 75%);mask-image:radial-gradient(ellipse 50% 60% at 50% 0%,#000 0%,transparent 75%)}

.kz-top{grid-column:1 / -1;grid-row:1;display:flex;align-items:center;gap:12px;padding:0 40px;position:relative;z-index:2}
.kz-logo{height:26px;width:auto}
.kz-word{font-family:Oswald_700Bold,sans-serif;font-size:22px;letter-spacing:.5px}
.kz-tag{font-family:Inter_600SemiBold,sans-serif;font-size:12px;color:#60A5FA;background:rgba(59,130,246,.16);padding:4px 10px;border-radius:999px}
.kz-soon{margin-left:auto;font-size:14px;color:#A9AAB2}

.kz-intro{grid-column:1;grid-row:2;justify-self:end;width:min(380px,100%);margin-right:clamp(32px,5vw,88px);position:relative;z-index:2;
  animation:kz-fade .9s .55s both}
.kz-h1{font-family:Oswald_700Bold,sans-serif;font-weight:700;font-size:clamp(44px,4.4vw,64px);line-height:.92;margin:0 0 20px;letter-spacing:.5px;
  background:linear-gradient(180deg,#FFFFFF 30%,#9EA3AE);-webkit-background-clip:text;background-clip:text;color:transparent}
.kz-lead{font-size:17px;line-height:1.5;margin:0 0 10px;color:#E4E5E9}
.kz-fine{font-size:14px;line-height:1.5;margin:0 0 26px;color:#8E8F98}
.kz-cta{display:inline-flex;align-items:center;gap:10px;height:54px;padding:0 26px;border-radius:999px;border:0;cursor:pointer;
  background:#F5F5F6;color:#08090B;font-family:Inter_600SemiBold,sans-serif;font-size:16px;
  box-shadow:0 10px 40px rgba(0,115,249,.35);transition:transform .15s ease,box-shadow .15s ease}
.kz-cta:hover{transform:translateY(-1px);box-shadow:0 14px 48px rgba(0,115,249,.5)}
.kz-cta:active{transform:translateY(1px)}
.kz-tiers{margin-top:34px}
.kz-tiers-label{display:block;font-size:13px;color:#8E8F98;margin-bottom:8px}
.kz-seg{display:inline-flex;padding:4px;border-radius:999px;background:rgba(255,255,255,.04);border:1px solid #24252B}
.kz-seg button{border:0;background:transparent;color:#8E8F98;font-family:Inter_600SemiBold,sans-serif;font-size:14px;height:34px;padding:0 16px;border-radius:999px;cursor:pointer}
.kz-seg button:hover{color:#F5F5F6}
.kz-seg .kz-seg-on{background:#1F2026;color:#F5F5F6}

.kz-center{grid-column:2;grid-row:2;position:relative;z-index:1;justify-self:center}
/* Küçültme zoom ile: transform: scale ekranı önce küçük çizip büyüttüğü için yazılar bulanıklaşıyordu. */
.kz-scale{width:${BODY_W}px;height:${BODY_H}px;perspective:2200px}
.kz-enter{width:100%;height:100%;transform-style:preserve-3d;animation:kz-rise 1.4s cubic-bezier(.16,1,.3,1) both}
.kz-rig{position:relative;width:100%;height:100%;transform-style:preserve-3d}
.kz-layer{position:absolute;inset:0;border-radius:64px;background:linear-gradient(90deg,#2C2E34,#8A8E98 12%,#4A4D55 30%,#23252B 50%,#4A4D55 70%,#8A8E98 88%,#2C2E34)}
.kz-btn{position:absolute;width:4px;border-radius:3px;background:linear-gradient(90deg,#2A2C33,#6B6F79);transform:translateZ(-9px)}
.kz-btn-a{left:-3px;top:170px;height:34px}.kz-btn-b{left:-3px;top:230px;height:64px}.kz-btn-c{right:-3px;top:250px;height:96px}
.kz-front{position:absolute;inset:0;border-radius:64px;background:#000;padding:${BEZEL}px;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),inset 0 0 0 3px #9A9EA8,inset 0 0 0 4px #3A3D44,inset 0 0 0 6px #000,0 0 0 1px rgba(0,0,0,.6),0 40px 80px -20px rgba(0,0,0,.8)}
.kz-screen{position:relative;width:${SCREEN_W}px;height:${SCREEN_H}px;border-radius:52px;overflow:hidden;background:#08090B;transform:translateZ(0)}
.kz-screen iframe{position:absolute;left:0;top:${STATUS_H}px;border:0;width:100%;height:${SCREEN_H - STATUS_H - HOME_H}px;display:block;background:#08090B}
.kz-boot{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#08090B;transition:opacity .5s ease}
.kz-boot-off{opacity:0;pointer-events:none}
.kz-glare{position:absolute;inset:0;border-radius:64px;pointer-events:none;mix-blend-mode:screen;transition:opacity .3s ease;
  background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.10) 45%,rgba(255,255,255,.02) 52%,transparent 60%);background-size:260% 260%}
.kz-shadow{position:absolute;left:12%;right:12%;bottom:-46px;height:60px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.85),transparent);
  filter:blur(8px)}
.kz-hint{position:absolute;left:50%;top:-12px;transform:translate(-50%,-100%);white-space:nowrap;font-family:Inter_600SemiBold,sans-serif;font-size:14px;
  color:#F5F5F6;padding:8px 14px;border-radius:999px;background:rgba(0,115,249,.9);box-shadow:0 8px 30px rgba(0,115,249,.45);
  animation:kz-fade .6s 1.8s both;transition:opacity .4s ease}
.kz-hint::after{content:"";position:absolute;left:50%;bottom:-6px;width:12px;height:12px;background:rgba(0,115,249,.9);transform:translateX(-50%) rotate(45deg)}
.kz-hint-off{opacity:0 !important}

.kz-dock{grid-column:3;grid-row:2;justify-self:start;margin-left:clamp(32px,5vw,88px);width:240px;display:flex;flex-direction:column;gap:2px;position:relative;z-index:2;
  animation:kz-fade .9s .7s both}
.kz-stop{display:flex;align-items:center;gap:14px;height:46px;padding:0 14px 0 12px;border:0;border-radius:14px;background:transparent;color:#A9AAB2;
  font-family:Inter_600SemiBold,sans-serif;font-size:15px;cursor:pointer;text-align:left;position:relative;transition:background .15s ease,color .15s ease}
.kz-stop:hover{background:rgba(255,255,255,.05);color:#F5F5F6}
.kz-stop-on{color:#F5F5F6;background:rgba(59,130,246,.14)}
.kz-stop-on::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:2px;background:#3B82F6}
.kz-emoji{display:inline-flex;width:22px;height:22px}
.kz-note{margin:14px 0 0 14px;min-height:42px;font-size:14px;line-height:1.5;color:#8E8F98}
.kz-ask{display:flex;align-items:center;gap:12px;margin-top:22px;padding:12px 14px;border:1px solid #2A2B31;border-radius:16px;background:rgba(255,255,255,.02);
  color:#F5F5F6;cursor:pointer;text-align:left;font-family:Inter_400Regular,sans-serif;transition:border-color .15s ease,background .15s ease}
.kz-ask:hover,.kz-ask-on{border-color:#3B82F6;background:rgba(59,130,246,.10)}
.kz-ask-title{display:block;font-family:Inter_600SemiBold,sans-serif;font-size:15px}
.kz-ask-sub{display:block;margin-top:2px;font-size:12.5px;color:#8E8F98}

.kz-foot{grid-column:1 / -1;grid-row:3;text-align:center;font-size:13px;color:#80818B;position:relative;z-index:2}

.kz-stage button:focus-visible{outline:2px solid #60A5FA;outline-offset:3px}

@keyframes kz-rise{from{opacity:0;transform:translateY(120px) rotateX(38deg) rotateY(-40deg) rotateZ(6deg) scale(.86)}to{opacity:1;transform:none}}
@keyframes kz-fade{from{opacity:0}to{opacity:1}}

@media (max-width:1240px){.kz-dock{width:200px}.kz-note{display:none}.kz-lead{font-size:16px}}
@media (max-height:760px){.kz-tiers{margin-top:22px}.kz-fine{margin-bottom:18px}.kz-stop{height:40px}}
@media (prefers-reduced-motion:reduce){.kz-enter,.kz-intro,.kz-dock,.kz-hint{animation:none}}
`;
