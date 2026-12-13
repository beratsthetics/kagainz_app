"""Qt WebEngine ile ekran görüntüsü (Playwright tarayıcısı indirilemeyen ortamlar için).
Kullanım: python3 shoot_qt.py BASE_URL OUT_DIR JOBS_JSON   (env: W, H, WAIT ms)
Gerekenler (Ubuntu): apt install python3-pyqt6.qtwebengine python3-pyqt6.sip xvfb
"""
import json, os, sys
from PyQt6.QtCore import QTimer, QUrl
from PyQt6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile
from PyQt6.QtWebEngineWidgets import QWebEngineView
from PyQt6.QtWidgets import QApplication

base, outdir, jobs = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
W, H, WAIT = int(os.environ.get('W', 440)), int(os.environ.get('H', 956)), int(os.environ.get('WAIT', 5000))
app = QApplication(sys.argv)

class Page(QWebEnginePage):
    def javaScriptConsoleMessage(self, level, msg, line, src):
        if level == QWebEnginePage.JavaScriptConsoleMessageLevel.ErrorMessageLevel:
            print('  console error:', msg[:300], flush=True)

profile = QWebEngineProfile.defaultProfile()
profile.setHttpAcceptLanguage('tr-TR,tr')
view = QWebEngineView()
view.setPage(Page(profile, view))
view.resize(W, H)
view.show()

# Metni verilen en içteki öğeye basılır (React Native Web dokunma olayları için pointer + click).
CLICK_JS = """
(() => {
  const want = %s;
  const all = [...document.querySelectorAll('div,span,button,a')].filter(e => e.offsetParent && (e.innerText || '').trim().startsWith(want));
  const el = all.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
  if (!el) return false;
  const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 1, isPrimary: true, button: 0 };
  for (const t of ['pointerdown', 'mousedown']) el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o));
  for (const t of ['pointerup', 'mouseup', 'click']) el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o));
  return true;
})()
"""

queue = list(jobs)

def run_next():
    if not queue:
        app.quit()
        return
    job = queue.pop(0)
    view.resize(W, job.get('height', H))
    def grab():
        out = os.path.join(outdir, job['name'] + '.png')
        view.grab().save(out)
        print('saved', out, flush=True)
        run_next()
    def after_click(ok):
        if not ok:
            print('  click target not found:', job['click'], flush=True)
        QTimer.singleShot(2000, grab)
    def loaded(_ok):
        view.loadFinished.disconnect()
        # Masaüstü kaydırma çubukları telefonda yok; görüntüde de görünmesin.
        view.page().runJavaScript("const s=document.createElement('style');s.textContent='*::-webkit-scrollbar{display:none}';document.head.append(s)")
        if job.get('click'):
            QTimer.singleShot(WAIT, lambda: view.page().runJavaScript(CLICK_JS % json.dumps(job['click']), after_click))
        else:
            QTimer.singleShot(WAIT, grab)
    view.loadFinished.connect(loaded)
    view.load(QUrl(base + job['path']))

QTimer.singleShot(0, run_next)
app.exec()
