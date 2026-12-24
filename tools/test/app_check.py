"""アプリ全体の動作確認（ヘッドレス Chrome）。変更したら反映する前に動かす。

  node tools/test/songkit.test.js      # 譜面の計算だけ（すぐ終わる）
  python3 tools/test/app_check.py      # 画面の操作ひととおり（1分くらい）

確かめること：前の版のデータの引き継ぎ・耳コピから曲練習・譜面を直す・コピー・範囲と速さ・
だんだん速く・カポを付けたチューナー・動画のくり返し（YouTube の代わりの部品で）・控え・オフライン・
ほぼ無音の録音・録音中に画面が重くても音が途切れないこと
"""
import functools, http.server, json, os, tempfile, threading, wave
import numpy as np
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TMP = tempfile.mkdtemp()
SR = 48000
ok = ng = 0


def eq(name, got, want):
    global ok, ng
    if got == want:
        ok += 1
    else:
        ng += 1
        print('✗', name, '\n   結果', json.dumps(got, ensure_ascii=False), '\n   期待', json.dumps(want, ensure_ascii=False))


def tr(name, cond, info=''):
    eq(name + ('' if cond else f' {info}'), bool(cond), True)


def wav(name, y):
    p = os.path.join(TMP, name)
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
    return p


t = np.arange(SR * 30) / SR
f0 = 440 * 2 ** ((42 - 69) / 12)  # ファ♯2（6弦の開放＋カポ2）
TUNE = wav('tune.wav', sum(np.sin(2 * np.pi * f0 * k * t) / k for k in (1, 2, 3, 4)) * 0.12)
r = np.random.default_rng(3)
X = np.fft.rfft(r.normal(0, 1, SR * 8)); f = np.fft.rfftfreq(SR * 8, 1 / SR); X *= np.exp(-((f - 300) / 250) ** 2); q = np.fft.irfft(X)
QUIET = wav('quiet.wav', q / np.sqrt(np.mean(q ** 2)) * 0.001)  # 部屋の音くらい（約-60dB）


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_port}/'
ARGS = ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
YT = '''window.YT={Player:class{constructor(id,o){this.o=o;this.t=0;this.st=-1;this.r=1;this.seeks=0;window.__yt=this;let l=performance.now();setInterval(()=>{const n=performance.now();if(this.st===1)this.t+=(n-l)/1000*this.r*(window.__fast||1);l=n},20);setTimeout(()=>o.events.onReady({target:this}),50)}
seekTo(t){this.seeks++;this.t=t}playVideo(){this.st=1;this.o.events.onStateChange({data:1})}pauseVideo(){this.st=2;this.o.events.onStateChange({data:2})}getCurrentTime(){return this.t}getPlayerState(){return this.st}setPlaybackRate(r){this.r=r}cueVideoById(o){this.t=o.startSeconds;this.st=5}}};window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();'''


def launch(p, mic):
    return p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=ARGS + [f'--use-file-for-fake-audio-capture={mic}'])


with sync_playwright() as p:
    b = launch(p, TUNE)
    c = b.new_context(viewport={'width': 412, 'height': 860}, locale='ja-JP', permissions=['microphone', 'clipboard-read', 'clipboard-write'], accept_downloads=True)
    c.route('https://www.youtube.com/iframe_api', lambda r: r.fulfill(content_type='text/javascript', body=YT))
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    J = pg.evaluate

    # 前の版のデータで開く
    pg.goto(U + 'manifest.webmanifest')
    J('o=>{for(const k in o)localStorage.setItem(k,JSON.stringify(o[k]))}', {
        'gb_preset': 'custom', 'gb_custom': [64, 59, 54, 49, 45, 40], 'gb_capo': 2, 'gb_bpm': 92,
        'gb_earHist': [{'k': 'n', 'm': 42, 't': 0, 'end': 300}, {'k': 'p', 'lo': True, 't': 10}, {'k': 'g', 'ms': [56, 66], 'ends': [900, 900], 't': 500}, {'k': 'c', 'name': 'Em', 'r': 4, 'iv': [0, 3, 7], 'alts': [['Em', 90]], 't': 1000}],
        'gb_learn': [{'id': 'r1', 'mode': 'note', 'd': '11/21', 'note': [{'z': 1, 'y': 1, 'v': [0] * 37}], 'perc': []}],
        'gb_corr': {'note': {'w': [0] * 37, 'a': 0, 'b': -1}, 'perc': None, 'harm': None, 'info': '11/21 学習'}})
    pg.goto(U); pg.wait_for_timeout(500)
    eq('前の設定が残る', pg.inner_text('#status'), 'カスタム・カポ2・ドレミ')
    eq('前の学習が残る', J("[TabEngine.getCorr().note.b,JSON.parse(localStorage.gb_learn).length]"), [-1, 1])
    eq('最初は指板・いちばん上', J("!document.querySelector('#tab-board').hidden&&scrollY"), 0)
    pg.click('#setBtn'); pg.select_option('#preset', 'std'); pg.select_option('#preset', 'custom')
    eq('カスタムのチューニングが消えない', J('GB.S.custom'), [64, 59, 54, 49, 45, 40])
    pg.select_option('#preset', 'half34')

    # 耳コピ → 曲練習、直す、コピー
    pg.click('nav [data-t="ear"]'); pg.click('#earToSong'); pg.wait_for_timeout(150)
    eq('低音＋ドンは同時・和音', J('Practice._t.cur().steps.map(s=>[s.n.length,s.p])'), [[1, 'd'], [2, '']])
    eq('曲のチューニングとカポ', J('[Practice._t.cur().tun,Practice._t.cur().capo]'), ['half34', 2])
    pg.click('#sgEditBtn'); pg.click('#sgView .tcol[data-i="0"]'); pg.click('#sgEdit [data-e="perc"][data-v="x"]'); pg.click('#sgUndo')
    eq('打音を変えて元に戻す', J('Practice._t.cur().steps[0].p'), 'd')
    pg.select_option('#edS', '1'); pg.select_option('#edF', '3'); pg.click('#sgEdit [data-e="add"]'); pg.click('#sgEdit [data-e="after"]')
    eq('音と場所を足す', J('Practice._t.cur().steps.map(s=>s.n.length)'), [2, 0, 2]); pg.click('#sgEdit [data-e="del"]')
    J("document.querySelector('#sgSet').open=true"); pg.click('#stCopy'); pg.wait_for_timeout(150); txt = J('navigator.clipboard.readText()')
    sig = 'JSON.stringify(Practice._t.cur().steps.map(s=>[s.n.map(x=>x.slice(0,2)).sort(),s.p,s.l]))'; before = J(sig)
    pg.click('#sgNew'); pg.fill('#mkText', txt); pg.click('#mkGo'); pg.wait_for_timeout(100); eq('コピーを貼り付けて同じ譜面', J(sig), before)
    J("document.querySelector('#sgSet').open=true"); pg.click('#stDel'); n1 = J('JSON.parse(localStorage.gb_songs).length'); pg.click('#stDel'); eq('2回押しで消える', [n1, J('JSON.parse(localStorage.gb_songs).length')], [2, 1])

    # くり返し・速さ
    pg.select_option('#sgSel', 'd5'); R = 'Practice._t.loopRange()'
    pg.click('#sgBars [data-b="0"]'); a = J(R); pg.click('#sgBars [data-b="1"]'); a2 = J(R); pg.click('#sgBars [data-b="1"]'); pg.click('#sgNudge [data-n="0,1"]'); a3 = J(R); pg.click('#sgBars [data-b="-1"]')
    eq('範囲', [a, a2, a3, J(R)], [[0, 8], [0, 16], [9, 16], [0, 16]])
    J("()=>{const o=Practice._t.O;o.cnt='none';o.ramp=true;o.every=1}"); pg.select_option('#sgSel', 'd1'); pg.click('#sgBars [data-b="0"]')
    for _ in range(4): pg.click('#sbUp')
    for _ in range(5): pg.click('#sbDn')
    eq('速さ', pg.inner_text('#sbRate'), '95%')
    pg.click('#sbPlay'); pg.wait_for_timeout(4700); eq('だんだん速く（1周で+5%）', J('Practice._t.PL.rate'), 1)
    pg.click('nav [data-t="metro"]'); eq('タブを変えたら止まる', J("[Practice._t.PL.on,document.querySelector('#sbar').hidden]"), [False, True])
    J("()=>{const s=document.querySelector('#bpmR');s.value=240;s.dispatchEvent(new Event('input'))}"); pg.select_option('#mUp', '5,4'); pg.click('#mStart'); pg.wait_for_timeout(4700); pg.click('#mStart'); eq('メトロノームが上がる', pg.inner_text('#bpmV'), '245')

    # チューナー（カポを付けたまま）
    pg.click('nav [data-t="tuner"]'); pg.check('#tuCapo'); pg.click('#tuBtn'); pg.wait_for_timeout(1500)
    eq('カポ2で6弦ファ♯がぴったり', [pg.inner_text('#tuNote'), pg.inner_text('#tuMsg')[:4]], ['ファ♯', 'ぴったり']); pg.click('#tuBtn'); pg.uncheck('#tuCapo')

    # 動画
    pg.click('nav [data-t="song"]'); pg.click('#sgMode [data-v="video"]'); pg.wait_for_timeout(300); pg.click('#vdMeta [data-tu="0"]'); eq('曲に合わせる', pg.inner_text('#status'), '全音下げ・カポ4・ドレミ')
    pg.click('#vdList .vm[data-k="5"]'); pg.wait_for_timeout(300); J('window.__fast=40'); pg.wait_for_timeout(1500)
    s = J('[__yt.seeks,__yt.t,__yt.r,Practice._t.VD.t,Practice._t.VD.e]'); tr('区間をくり返す', s[0] >= 3 and s[3] - 0.5 <= s[1] <= s[4] + 5 and s[2] == 0.5, s); J('window.__fast=1')
    pg.click('#sgMode [data-v="tab"]'); eq('譜面に切り替えると動画は止まる', J('__yt.st'), 2)

    # 控え
    pg.click('#setBtn') if not pg.is_visible('#settings') else None
    with pg.expect_download() as d: pg.click('#bkOut')
    bk = os.path.join(TMP, 'bk.json'); d.value.save_as(bk); J('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
    pg.click('#setBtn'); pg.set_input_files('#bkFile', bk); pg.wait_for_timeout(1800)
    eq('控えから戻る', J("[GB.store.get('songs',[]).length,GB.store.get('learn',[]).length,GB.S.preset,GB.S.capo]"), [1, 1, 'whole', 4])
    J("localStorage.setItem('gb_corr',JSON.stringify({note:{w:[],a:0,b:-3},ver:'2020-01-01'}))"); pg.reload(); pg.wait_for_timeout(400); eq('古い判定器の補正は捨てる', J("[localStorage.getItem('gb_corr'),TabEngine.getCorr().note]"), [None, None])

    # オフライン
    pg.wait_for_function('navigator.serviceWorker.controller!=null', timeout=8000); pg.reload(); pg.wait_for_timeout(600); c.set_offline(True); pg.goto(U + '#song'); pg.reload(); pg.wait_for_timeout(700)
    eq('オフラインでも開く', J("!!window.Practice&&document.querySelectorAll('#sgView .tcol').length>0"), True); c.set_offline(False)
    eq('エラーなし', errs, []); b.close()

    # 録音：ほぼ無音なら解析しない／画面が重くても途切れない
    b = launch(p, QUIET); pg = b.new_context(permissions=['microphone'], service_workers='block').new_page(); pg.goto(U + '#ear'); pg.wait_for_timeout(300)
    pg.click('#recBtn'); pg.wait_for_timeout(2500); pg.click('#recBtn'); pg.wait_for_timeout(700); tr('ほぼ無音は知らせる', '小さすぎ' in pg.inner_text('#recLab'), pg.inner_text('#recLab')); b.close()
    b = launch(p, TUNE); pg = b.new_context(permissions=['microphone'], service_workers='block').new_page(); pg.goto(U + '#ear'); pg.wait_for_timeout(300); pg.click('#recBtn'); pg.wait_for_timeout(400)
    for _ in range(4): pg.evaluate('()=>{const t=performance.now();while(performance.now()-t<450);}'); pg.wait_for_timeout(300)
    pg.click('#recBtn'); pg.wait_for_function("()=>/解析完了/.test(document.querySelector('#recLab').textContent)", timeout=180000)
    x = np.array(pg.evaluate("()=>new Promise(r=>{const q=indexedDB.open('guitar-aibo',1);q.onsuccess=()=>{const g=q.result.transaction('kv').objectStore('kv').get('session');g.onsuccess=()=>r(Array.from(g.result.raw))}})"))
    x = x[int(SR * 0.4):-2000]; jump = np.abs(np.diff(x)).max(); tr('音の途切れがない', jump < 0.02, jump); b.close()
print(f'合格 {ok} ／ 不合格 {ng}')
raise SystemExit(1 if ng else 0)
