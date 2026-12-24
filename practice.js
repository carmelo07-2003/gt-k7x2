/* ギター相棒：曲練習タブ（譜面でくり返す・動画でくり返す）
 *
 * ・譜面と動画の印は、このスマホのブラウザの中だけに保存する（localStorage の gb_songs / gb_vids）。
 *   このリポジトリは公開なので、曲の譜面はここに書かない。入っているのは練習用のオリジナルだけ。
 * ・譜面の計算（文字の読み取り・小節・耳コピからの変換）は songkit.js。
 * ・音や設定は index.html の window.GB から借りる。
 */
(function () {
  'use strict';
  const K = window.SongKit, GB = window.GB;
  if (!K || !GB) return;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = GB.store;
  const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>', stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg>' };

  /* ---------- 最初から入っている練習（すべてオリジナル） ---------- */
  const DRILLS = [
    ['d1', '打音1：ドン・パン', 60, 'ドン(♩)、パン(♩)、ドン(♩)、パン(♩)', 2,
      'ドン＝手のひらの付け根か肘で、胴の低く鳴る所を軽く。パン＝指先で、弦か胴のふちを軽く。力はいりません。手が痛くなったらそこで終わりです。'],
    ['d2', '打音2：ドンドン・パン', 60, 'ドン(♪)、ドン(♪)、パン(♩)、ドン(♪)、ドン(♪)、パン(♩)', 2,
      '2つ続くドンは、手首をゆるめて小さく2回。大きさより、間がそろうことを大事に。'],
    ['d3', '打音3：低音と「ちゃっ」', 60, '6弦開放(♩)、ちゃっ(♩)、6弦開放(♩)、ちゃっ(♩)', 2,
      'ちゃっ＝親指を6弦に当てて止めながら鳴らす打音。弾いた6弦の響きがピタッと止まれば成功です。'],
    ['d4', '打音4：ドンと低音を同時に', 60, '6弦開放＋ドン(♩)、3弦開放(♪)、2弦開放(♪)、6弦開放＋ドン(♩)、3弦開放(♪)、2弦開放(♪)', 2,
      '親指で6弦を弾くのと同時に、手のひらの付け根が胴に落ちる形。最初は音が小さくてOKです。'],
    ['d5', '打音5：Emで「ちゃっ」を混ぜる', 60, '6弦開放(♪)、3弦開放(♪)、ちゃっ(♪)、2弦開放(♪)、4弦2F(♪)、3弦開放(♪)、ちゃっ(♪)、1弦開放(♪)', 2,
      '左手はEmのまま動かしません。ちゃっの直前に、右手の親指を6弦へ戻しておくのがコツです。'],
    ['d6', '打音6：弾きながらドン・パン', 60, '6弦開放＋ドン(♪)、3弦開放(♪)、2弦開放＋パン(♪)、3弦開放(♪)、5弦2F＋ドン(♪)、3弦開放(♪)、1弦開放＋パン(♪)、3弦開放(♪)', 2,
      'これができれば、覚えた曲に打音を足す準備は完了。50%から始めて、だんだん速くを使ってください。'],
    ['d7', '左手：ハンマリングとプリング', 60, '4弦開放(♪)、4弦2Fハンマリング(♪)、3弦開放(♪)、3弦2Fハンマリング(♪)、2弦3F(♪)、2弦開放プリング(♪)、1弦3F(♪)、1弦開放プリング(♪)', 2,
      'H＝弾かずに指でたたいて鳴らす（ハンマリング）。P＝押さえた指を少し下に引っかけて離す（プリング）。右手で弾くのは1つおきです。'],
  ].map(([id, name, bpm, txt, times, tip]) => {
    const one = K.parseTab(txt).steps, steps = [];
    for (let i = 0; i < times; i++) one.forEach(s => steps.push(K.clone(s)));
    return { id, name, bpm, beats: 4, tun: null, capo: null, steps, tip, drill: true };
  });

  /* ---------- 最初から入っている動画の印（時間と指のメモ。譜面は入れていない） ---------- */
  const SEED_VIDS = [{
    id: 'memorii', yt: 'pU3hlq7j9dI', name: 'メモリー（MOROHA「memorii」）',
    by: 'こむぎたろう ギターチャンネル', note: 'テンポ110・4/4。チューニングは2通りで、音の高さは同じです。',
    tunes: [['全音下げ＋カポ4', 'whole', 4], ['レギュラー＋カポ2', 'std', 2]],
    marks: K.parseMarks(`
■ 準備
0:00-1:00 お手本の演奏（通し）
1:17-1:38 チューニングの話
1:38-2:02 「ちゃっ」の出し方｜6弦を親指に当てて鳴らす打音
2:02-2:29 「ちゃっ」と同時に2弦を止める｜できなくてもOK
■ Aメロ（1〜8小節目）
2:31-3:09 1小節目 1拍目｜低音は親指、上の2音は人差し指・中指。そのあと3弦開放→薬指
3:09-3:21 1小節目 2拍目｜ちゃっ→開放からのハンマリング（左手だけで鳴らす）
3:21-3:33 1小節目 3拍目｜次の和音。上の音は小指
3:33-3:51 1小節目 4拍目｜プリング（指を少し下にずらして離す）
3:51-5:07 2小節目 全体｜親指＋人差し指から。左手は人差し指と薬指だけ。余裕があれば2弦をミュート（4:42）
5:07-5:25 3小節目 1拍目｜人差し指・中指
5:25-5:39 3小節目 2拍目｜薬指を足してハンマリング＆プリング。1弦を鳴らさない
5:39-6:13 3小節目 3拍目〜4小節目 1拍目｜人差し指・薬指＋小指→もう一度ハンマリング＆プリング。4小節目は左手の移動が大きい
6:13-6:49 4小節目 2拍目｜小指のスライド（行って戻る）。着地するフレットだけ意識
6:49-7:07 4小節目 3〜4拍目｜親指で低音→開放→人差し指。人差し指を隣にずらして中指を足し2回
7:07-7:31 5〜8小節目｜1〜4小節目のくり返し
■ サビ（9〜15小節目）
8:14-8:26 9小節目 1〜2拍目｜低音は親指、上は小指（離さない）。開放→人差し指→ちゃっ→中指で押さえてスライド
8:26-8:44 9小節目 3〜4拍目｜1弦開放2回→ちゃっ→小指のスライド
8:44-8:51 10小節目 1拍目｜人差し指でベース。小指は離さずメロディを伸ばす
8:51-9:16 10小節目 2拍目｜3弦のメロディへ。1弦開放はミュート（左手の人差し指で軽く触れる）
9:16-9:42 10小節目 3〜4拍目｜スライド→ちゃっ→最後の2音
9:42-9:54 11小節目 1拍目｜人差し指で5弦の低音→3弦開放→上の2音は中指・薬指
9:54-10:12 11小節目 2拍目｜ちゃっ→開放からハンマリング→開放
10:12-10:19 11小節目 3拍目｜中指は押さえたまま、人差し指を足してアルペジオ
10:19-10:28 11小節目 4拍目｜ちゃっ→薬指→小指→次の小節の開放へ
10:28-10:37 練習のしかた｜音が多いので、細かく分けてひたすらくり返す
10:37-10:42 12小節目 1〜2拍目｜開放→ちゃっ→小指のまま高いフレットへ
10:42-11:00 12小節目 3拍目｜人差し指で6弦の低音。メロディを途切れさせない
11:19-11:38 13〜15小節目の前半｜9〜11小節目のくり返し
11:38-12:08 15小節目の後半（締め）｜中指はそのまま小指を足して順に→薬指で1弦2回→6弦→最後はジャラン（少しずらす）
`),
  }];

  /* ---------- 保存 ---------- */
  let SONGS = store.get('songs', []); if (!Array.isArray(SONGS)) SONGS = [];
  let VIDS = store.get('vids', null); if (!Array.isArray(VIDS)) { VIDS = SEED_VIDS.map(v => JSON.parse(JSON.stringify(v))); store.set('vids', VIDS); }
  const saveSongs = () => store.set('songs', SONGS), saveVids = () => store.set('vids', VIDS);
  const O = Object.assign({ mode: 'tab', cur: 'd1', vid: 'memorii', ramp: false, every: 2, to: 1, snd: true, prc: true, clk: true, cnt: 'first', vrate: 0.5, vloop: true }, store.get('sgo', {}));
  const RATES = store.get('sgRates', {});
  const saveO = () => { store.set('sgo', O); store.set('sgRates', RATES); };
  const all = () => SONGS.concat(DRILLS);
  const cur = () => all().find(s => s.id === O.cur) || DRILLS[0];
  const rateOf = s => RATES[s.id] || (s.drill ? 1 : 0.6);

  /* 曲のチューニング（空ならアプリの設定のまま） */
  const tunOf = s => Array.isArray(s.tun) ? s.tun : s.tun && GB.PRESETS[s.tun] && GB.PRESETS[s.tun].t ? GB.PRESETS[s.tun].t : GB.tuning();
  const capoOf = s => s.capo == null ? GB.S.capo : s.capo;
  const tunName = s => {
    const t = tunOf(s).join(); for (const [k, v] of Object.entries(GB.PRESETS)) if (v.t && v.t.join() === t) return v.name;
    return [...tunOf(s)].reverse().map(m => GB.EN[GB.pc(m)]).join(' ');
  };
  const sameTun = s => tunOf(s).join() === GB.tuning().join() && capoOf(s) === GB.S.capo;
  function applyTun(t, capo) {
    const S = GB.S, k = typeof t === 'string' ? t : (Object.entries(GB.PRESETS).find(([, v]) => v.t && v.t.join() === t.join()) || [])[0];
    if (k) S.preset = k; else { S.preset = 'custom'; S.custom = [...t]; store.set('customSet', true); }
    S.capo = capo; GB.refresh(); renderSong(); renderVideo();
  }

  /* ---------- 音 ---------- */
  let bus = null; const voice = [null, null, null, null, null, null];
  function newBus() { const a = GB.ctx(); bus = a.createGain(); bus.connect(GB.master()); voice.fill(null); return a; }
  function killBus() { if (!bus) return; const b = bus, a = GB.ctx(); bus = null; b.gain.setTargetAtTime(0, a.currentTime, 0.03); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 400); }
  function damp(s, t) { const v = voice[s]; if (v) { v.gain.setTargetAtTime(0, t, 0.012); voice[s] = null; } }
  const HARM_UP = { 12: 12, 7: 19, 5: 24, 19: 19, 4: 28, 9: 28 };
  function noteAt(sg, x, t, vol) {
    const a = GB.ctx(), [s, f, tech] = x, open = tunOf(sg)[s] + capoOf(sg);
    const m = tech === 'o' && HARM_UP[f] != null ? open + HARM_UP[f] : open + f;
    const src = a.createBufferSource(), g = a.createGain(); src.buffer = GB.pluckBuf(m);
    damp(s, Math.max(a.currentTime, t - 0.004)); // 同じ弦の前の音は止まる
    let v = vol, off = 0, up = 0.002, out = g;
    if (tech === 'h') { v *= 0.62; off = 0.03; up = 0.01; } else if (tech === 's') { v *= 0.75; off = 0.02; up = 0.02; }
    else if (tech === 'o') { const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 440 * Math.pow(2, (m - 69) / 12) * 2.2; g.connect(lp); out = lp; }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + up);
    src.connect(g); out.connect(bus); src.start(t, off); voice[s] = g;
  }
  function percAt(kind, t) {
    const a = GB.ctx(), g = a.createGain();
    if (kind === 'd') {
      const o = a.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.16);
      g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3); return;
    }
    const x = kind === 'x', len = Math.floor(a.sampleRate * (x ? 0.05 : 0.12)), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, x ? 2 : 3);
    const s = a.createBufferSource(), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = x ? 3800 : 1700; f.Q.value = x ? 1.4 : 0.8;
    g.gain.value = x ? 1.1 : 0.9; s.buffer = b; s.connect(f); f.connect(g); g.connect(bus); s.start(t);
    if (x) for (let i = 0; i < 6; i++) damp(i, t); // ちゃっ：弦の響きも止まる
  }
  function clickAt(t, strong) {
    const a = GB.ctx(), o = a.createOscillator(), g = a.createGain(), v = strong ? 0.5 : 0.3; o.type = 'triangle'; o.frequency.value = strong ? 1760 : 1175;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.06);
  }
  function stepAt(sg, st, t, o) {
    if (o.snd) st.n.forEach((x, i) => noteAt(sg, x, t + (st.n.length > 3 ? i * 0.012 : 0), st.n.length > 2 ? 0.4 : 0.5));
    if (o.prc && st.p) percAt(st.p, t);
  }
  function preview(i) { const sg = cur(), st = sg.steps[i]; if (!st || PL.on) return; if (!bus) newBus(); stepAt(sg, st, GB.ctx().currentTime + 0.03, { snd: true, prc: true }); }

  /* ---------- くり返す範囲 ---------- */
  let B = K.bars(cur()), range = null, nudge = [0, 0]; // range：[はじめの小節, おわりの小節]（null＝全部）
  function loopRange() {
    const n = cur().steps.length; if (!range || !B.list.length) return [0, n];
    const a = Math.max(0, Math.min(n - 1, B.list[range[0]][0] + nudge[0])), b = Math.max(a + 1, Math.min(n, B.list[range[1]][1] + nudge[1]));
    return [a, b];
  }
  function tapBar(k) {
    nudge = [0, 0];
    if (k < 0) range = null;
    else if (!range) range = [k, k];
    else if (k < range[0]) range = [k, range[1]];
    else if (k > range[1]) range = [range[0], k];
    else if (range[0] === range[1]) range = null;
    else range = [k, k];
    if (PL.on) restart();
    renderRange();
  }

  /* ---------- 再生 ---------- */
  const PL = { on: false, rate: 1, i: 0, next: 0, a: 0, b: 0, lap: 1, laps: 0, q: [], timer: 0, raf: 0, shown: -1, wl: null, reached: 0 };
  const spb = sg => 60 / (sg.free ? 60 : sg.bpm) / PL.rate; // 1拍の秒数
  function countIn(t, sg) { const n = sg.free ? 3 : sg.beats, d = sg.free ? 0.6 / Math.min(1, PL.rate + 0.2) : spb(sg); for (let i = 0; i < n; i++) { clickAt(t + i * d, i === 0); PL.q.push({ t: t + i * d, cnt: n - i }); } return t + n * d; }
  function pump() {
    const a = GB.ctx(), sg = cur();
    while (PL.on && PL.next < a.currentTime + 0.18) {
      const st = sg.steps[PL.i]; if (!st) { stop(); return; }
      const d = spb(sg); stepAt(sg, st, PL.next, O); PL.q.push({ t: PL.next, i: PL.i, lap: PL.lap });
      if (O.clk && !sg.free) { const p = B.pos[PL.i]; for (let k = Math.ceil(p - 1e-3); k < p + st.l - 1e-3; k++) clickAt(PL.next + Math.max(0, k - p) * d, k % sg.beats === 0); }
      PL.next += st.l * d; PL.i++;
      if (PL.i >= PL.b) {
        PL.i = PL.a; PL.lap++; PL.laps++;
        if (O.ramp && PL.laps % O.every === 0 && PL.rate < O.to - 1e-3) { PL.rate = Math.min(O.to, Math.round((PL.rate + 0.05) * 100) / 100); PL.q.push({ t: PL.next, rate: true }); }
        PL.reached = Math.max(PL.reached, PL.rate);
        if (O.cnt === 'every') PL.next = countIn(PL.next, sg);
      }
    }
  }
  function follow() {
    PL.raf = requestAnimationFrame(follow);
    const a = GB.ctx(), now = a.currentTime - (a.outputLatency || 0);
    let it = null, cnt = null;
    while (PL.q.length && PL.q[0].t <= now) { const e = PL.q.shift(); if (e.i != null) { it = e; cnt = 0; } else if (e.cnt) cnt = e.cnt; else if (e.rate) renderBar(); }
    if (it) { mark(it.i, true); $('#sbLap').textContent = `${it.lap}周目`; }
    if (cnt) $('#sbLap').textContent = `あと${cnt}…`;
  }
  function start(from) {
    const sg = cur(); if (!sg.steps.length) return;
    GB.mStop(); GB.micStop(); killBus(); const a = newBus();
    [PL.a, PL.b] = loopRange(); PL.i = from != null && from >= PL.a && from < PL.b ? from : PL.a;
    PL.rate = rateOf(sg); PL.reached = PL.rate; PL.lap = 1; PL.laps = 0; PL.q = []; PL.on = true; PL.next = a.currentTime + 0.12;
    if (O.cnt !== 'none') PL.next = countIn(PL.next, sg);
    mark(PL.i, true); pump(); PL.timer = setInterval(pump, 25); follow(); renderBar(); wake(true);
    $('#sgView').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function stop() {
    if (!PL.on) return; PL.on = false; clearInterval(PL.timer); cancelAnimationFrame(PL.raf); PL.q = []; killBus(); wake(false);
    const up = PL.reached > rateOf(cur()) + 1e-3 ? `${Math.round(PL.reached * 100)}%まで上がりました` : '';
    renderBar(); $('#sbLap').textContent = up;
  }
  function restart() { const l = PL.laps; if (!PL.on) return; stop(); start(); PL.laps = l; }
  async function wake(on) { try { if (on) { if (navigator.wakeLock && !PL.wl) PL.wl = await navigator.wakeLock.request('screen'); } else if (PL.wl) { const w = PL.wl; PL.wl = null; await w.release(); } } catch (e) { PL.wl = null; } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') { stop(); PL.wl = null; } });

  /* ---------- 譜面の表示 ---------- */
  let cols = [], sel = -1, editing = false;
  const UNDO = [];
  function techMark(sg, i, x) { // ハンマリングは H、下がる時は P（プリング）
    if (x[2] === 's') return 'S'; if (x[2] !== 'h') return '';
    for (let j = i - 1; j >= 0; j--) { const q = sg.steps[j].n.find(y => y[0] === x[0]); if (q) return q[1] > x[1] ? 'P' : 'H'; } return x[1] ? 'H' : 'P';
  }
  function renderSong() {
    const sg = cur(); B = K.bars(sg); if (range && range[1] >= B.list.length) { range = null; nudge = [0, 0]; }
    if (sel >= sg.steps.length) sel = sg.steps.length - 1;
    // 選ぶところ
    const opt = s => `<option value="${esc(s.id)}"${s.id === sg.id ? ' selected' : ''}>${esc(s.name)}</option>`;
    $('#sgSel').innerHTML = (SONGS.length ? `<optgroup label="自分の譜面">${SONGS.map(opt).join('')}</optgroup>` : '') + `<optgroup label="打音と左手の練習">${DRILLS.map(opt).join('')}</optgroup>`;
    const capo = capoOf(sg);
    $('#sgMeta').innerHTML = `<span>${sg.free ? '弾いたとおりの長さ' : `${sg.beats}/4・♩=${sg.bpm}`}・${esc(tunName(sg))}・カポ${capo || 'なし'}</span>` + (sg.tun || sg.capo != null ? (sameTun(sg) ? '' : '<button class="chip" id="sgTun">チューナーもこの曲に合わせる</button>') : '');
    $('#sgTip').textContent = sg.tip || '';
    // TAB譜
    let h = '<div class="tlabels"><div></div>' + [1, 2, 3, 4, 5, 6].map(s => `<div class="ln"><span>${s}</span></div>`).join('') + '<div></div><div></div></div>';
    sg.steps.forEach((st, i) => {
      const b = B.of[i], first = B.list[b][0] === i, w = Math.round(Math.max(38, Math.min(84, 26 + st.l * (sg.free ? 40 : 30))));
      h += `<button class="tcol${first ? ' bar' : ''}" data-i="${i}" style="width:${w}px" aria-label="${b + 1}小節目 ${i - B.list[b][0] + 1}番目 ${esc(K.stepText(st, sg.free))}"><div class="bn"${first ? ` data-b="${b}"` : ''}>${first ? b + 1 : ''}</div>`;
      for (let s = 0; s < 6; s++) { const x = st.n.find(q => q[0] === s); h += `<div class="ln">${x ? `<span>${x[2] === 'o' ? `&lt;${x[1]}&gt;` : x[1]}${x[2] && x[2] !== 'o' ? `<i>${techMark(sg, i, x)}</i>` : ''}</span>` : ''}</div>`; }
      h += `<div class="pc ${st.p}">${st.p ? K.PERC[st.p] : ''}</div><div class="rl">${sg.free ? '' : (!st.n.length && !st.p ? '休 ' : '') + K.lenGlyph(st.l)}</div></button>`;
    });
    $('#sgView').innerHTML = sg.steps.length ? h : '<p class="sub" style="padding:8px">まだ音がありません。「直す」を押して足してください。</p>';
    cols = $$('#sgView .tcol');
    renderRange(); renderOpts(); renderEdit(); renderSet(); renderBar();
    $('#sgEditBtn').textContent = sg.drill ? 'コピーして直す' : editing ? '直し終わる' : '直す';
    $('#sgEditBtn').setAttribute('aria-pressed', String(editing && !sg.drill)); $('#sgUndo').hidden = !UNDO.length;
    if (sel >= 0) mark(sel, false);
  }
  function mark(i, scroll) {
    if (cols[PL.shown]) cols[PL.shown].classList.remove('on'); PL.shown = i; if (editing) sel = i;
    const c = cols[i]; if (!c) return; c.classList.add('on');
    if (scroll) { const v = $('#sgView'), x = c.offsetLeft - v.scrollLeft; if (x < 40 || x + c.offsetWidth > v.clientWidth * 0.72) v.scrollTo({ left: Math.max(0, c.offsetLeft - 60), behavior: Math.abs(x) > v.clientWidth * 1.5 ? 'auto' : 'smooth' }); }
  }
  function renderRange() {
    const [a, b] = loopRange(), n = B.list.length;
    cols.forEach((c, i) => c.classList.toggle('out', !!range && (i < a || i >= b)));
    $('#sgBars').innerHTML = `<button class="chip${range ? '' : ' on'}" data-b="-1" aria-pressed="${!range}">全部</button>` + B.list.map((_, k) => `<button class="chip${range && k >= range[0] && k <= range[1] ? ' on' : ''}" data-b="${k}" aria-pressed="${!!(range && k >= range[0] && k <= range[1])}">${k + 1}</button>`).join('');
    $('#sgNudge').innerHTML = range ? '<span class="ng">頭<button class="chip" data-n="0,-1" aria-label="はじまりを1つ前へ">‹</button><button class="chip" data-n="0,1" aria-label="はじまりを1つ後ろへ">›</button></span><span class="ng">終わり<button class="chip" data-n="1,-1" aria-label="終わりを1つ前へ">‹</button><button class="chip" data-n="1,1" aria-label="終わりを1つ後ろへ">›</button></span>' : n > 1 ? '<span class="sub">番号＝小節。2つ押すとその間</span>' : '';
  }
  const CNT = { first: '最初だけ', every: '毎回', none: 'なし' };
  function renderOpts() {
    const c = (k, t) => `<button class="chip${O[k] ? ' on' : ''}" data-o="${k}" aria-pressed="${!!O[k]}">${t}</button>`;
    $('#sgOpts').innerHTML = c('ramp', 'だんだん速く') + c('snd', 'お手本の音') + c('prc', '打音の音') + c('clk', 'クリック') + `<button class="chip" data-o="cnt">カウント：${CNT[O.cnt]}</button>`;
    $('#sgRamp').hidden = !O.ramp; $('#sgEvery').value = String(O.every); $('#sgTo').value = String(O.to);
  }
  function renderBar() {
    const vis = !$('#tab-song').hidden, tab = O.mode === 'tab', sg = cur(), r = PL.on ? PL.rate : rateOf(sg);
    $('#sbar').hidden = !vis; document.body.classList.toggle('hassbar', vis); $('#sbTab').hidden = !tab; $('#sbVid').hidden = tab;
    $('#sbPlay').innerHTML = PL.on ? ICON.stop + '止める' : ICON.play + 'くり返す';
    $('#sbRate').textContent = `${Math.round(r * 100)}%`; $('#sbBpm').textContent = sg.free ? '速さ' : `♩=${Math.round(sg.bpm * r)}`;
    if (!tab) renderVBar();
  }
  function setRate(d) { const sg = cur(), r = Math.max(0.3, Math.min(1.2, Math.round(((PL.on ? PL.rate : rateOf(sg)) + d) * 20) / 20)); RATES[sg.id] = r; if (PL.on) { PL.rate = r; PL.reached = r; } saveO(); renderBar(); }

  /* ---------- 直す ---------- */
  const FR = Array.from({ length: 20 }, (_, v) => `<option value="${v}">${v ? v + 'F' : '開放'}</option>`).join('');
  function renderEdit() {
    const el = $('#sgEdit'), sg = cur(); if (!editing || sg.drill) { el.innerHTML = ''; return; }
    const st = sg.steps[sel];
    if (!st) { el.innerHTML = `<div class="card edit"><p class="sub">${sg.steps.length ? '直したい所を譜面でタップしてください。' : ''}</p><button class="chip" data-e="after">＋音を入れる所を足す</button></div>`; return; }
    const one = (x, i) => `<span class="chip on">${x[0] + 1}弦 ${x[1] ? x[1] + 'F' : '開放'}<button data-e="rm" data-k="${i}" aria-label="${x[0] + 1}弦の音を消す">×</button></span>`;
    const T = [['', 'ふつう'], ['h', 'ハンマリング・プリング'], ['s', 'スライド'], ['o', 'ハーモニクス']], tc = st.n.length ? st.n[0][2] : '';
    const P = [['', 'なし'], ['d', 'ドン'], ['p', 'パン'], ['x', 'ちゃっ']];
    const chip = (on, a, v, t) => `<button class="chip${on ? ' on' : ''}" data-e="${a}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
    el.innerHTML = `<div class="card edit"><div class="sel">${B.of[sel] + 1}小節目の${sel - B.list[B.of[sel]][0] + 1}番目</div>
      <div class="er"><span class="lab">音</span>${st.n.map(one).join('') || '<span class="sub">なし</span>'}</div>
      <div class="er"><span class="lab">足す</span><select id="edS" aria-label="弦">${[1, 2, 3, 4, 5, 6].map(v => `<option value="${v}">${v}弦</option>`).join('')}</select><select id="edF" aria-label="フレット">${FR}</select><button class="chip" data-e="add">この音を足す</button></div>
      ${st.n.length ? `<div class="er"><span class="lab">技</span>${T.map(([v, t]) => chip(tc === v, 'tech', v, t)).join('')}</div>` : ''}
      <div class="er"><span class="lab">打音</span>${P.map(([v, t]) => chip(st.p === v, 'perc', v, t)).join('')}</div>
      ${sg.free ? '' : `<div class="er"><span class="lab">長さ</span>${K.LENS.map(([l, g, n]) => `<button class="chip${Math.abs(l - st.l) < 0.012 ? ' on' : ''}" data-e="len" data-v="${l}" aria-label="${n}">${g}</button>`).join('')}</div>`}
      <div class="er"><span class="lab">並び</span><button class="chip" data-e="before">前に足す</button><button class="chip" data-e="after">後ろに足す</button><button class="chip" data-e="dup">同じものを足す</button><button class="chip warn" data-e="del">ここを消す</button></div></div>`;
    const last = st.n[st.n.length - 1]; if (last) $('#edS').value = String(last[0] + 1);
  }
  function snap() { const s = cur(); UNDO.push(JSON.stringify({ id: O.cur, steps: s.steps, bpm: s.bpm, free: s.free, sel })); if (UNDO.length > 50) UNDO.shift(); }
  function changed(play) { const sg = cur(); sg.at = Date.now(); saveSongs(); const v = $('#sgView'), x = v.scrollLeft; renderSong(); v.scrollLeft = x; if (play) preview(sel); }
  function onEdit(e) {
    const b = e.target.closest('[data-e]'); if (!b) return; const sg = cur(), a = b.dataset.e, v = b.dataset.v, st = sg.steps[sel]; if (sg.drill) return;
    stop(); snap();
    if (a === 'rm') st.n.splice(+b.dataset.k, 1);
    else if (a === 'add') { const s = +$('#edS').value - 1, f = +$('#edF').value; st.n = st.n.filter(x => x[0] !== s); st.n.push([s, f, '']); }
    else if (a === 'tech') st.n.forEach(x => { x[2] = v; });
    else if (a === 'perc') st.p = v;
    else if (a === 'len') st.l = +v;
    else if (a === 'before') sg.steps.splice(sel, 0, K.step([], '', st.l));
    else if (a === 'after') { sg.steps.splice(sel + 1, 0, K.step([], '', st ? st.l : 0.5)); sel++; }
    else if (a === 'dup') { sg.steps.splice(sel + 1, 0, K.clone(st)); sel++; }
    else if (a === 'del') { sg.steps.splice(sel, 1); sel = Math.min(sel, sg.steps.length - 1); }
    changed(a !== 'len' && a !== 'del' && a !== 'before');
  }

  /* ---------- 新しい譜面 ---------- */
  const newId = () => 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  function addSong(o) {
    const sg = Object.assign({ id: newId(), name: '新しい譜面', bpm: 80, beats: 4, tun: GB.S.preset === 'custom' ? [...GB.tuning()] : GB.S.preset, capo: GB.S.capo, steps: [], at: Date.now() }, o);
    SONGS.unshift(sg); saveSongs(); pickSong(sg.id); return sg;
  }
  function pickSong(id) { stop(); O.cur = id; saveO(); range = null; nudge = [0, 0]; sel = -1; PL.shown = -1; UNDO.length = 0; editing = false; renderSong(); $('#sgView').scrollLeft = 0; }
  let parsed = null;
  function previewText() {
    const t = $('#mkText').value; parsed = t.trim() ? K.parseTab(t) : null; const el = $('#mkInfo'), go = $('#mkGo');
    if (!parsed) { el.textContent = ''; go.disabled = true; return; }
    const s = parsed.steps, nn = s.filter(x => x.n.length).length, np = s.filter(x => x.p).length; go.disabled = !s.length;
    el.innerHTML = (s.length ? `<b>音${nn}・打音${np}</b>：${esc(s.slice(0, 8).map(x => K.stepText(x)).join('、').replace(/\([^)]*\)/g, ''))}${s.length > 8 ? '…' : ''}` : '弦とフレットが見つかりません。「1弦4フレット、3弦開放」のように入れてください。') + parsed.warn.slice(0, 3).map(w => `<br>・${esc(w)}`).join('');
  }
  function toggleMake(on) { const m = $('#sgMake'); m.hidden = on == null ? !m.hidden : !on; $('#sgNew').setAttribute('aria-expanded', String(!m.hidden)); $('#mkEar').disabled = !GB.EAR.hist.length; if (!m.hidden) previewText(); }
  function fromEar() {
    const E = GB.EAR; if (!E.hist.length) return;
    const path = GB.tabPath(), hist = E.hist.map((e, i) => { if (e.k !== 'c') return e; const c = GB.chordShape(e.name); return c ? { k: 'g', ms: c.map(() => 0), t: e.t, _c: c } : e; });
    const pth = path.map((p, i) => hist[i]._c || p), steps = K.fromEar(hist, pth, GB.S.capo); if (!steps.length) return;
    const d = new Date(); addSong({ name: `耳コピ ${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, free: true, steps });
    setMode('tab'); GB.showTab('song'); say('耳コピのTAB譜を入れました。名前や拍の合わせ方は「この譜面の設定」で変えられます。');
  }

  /* ---------- 譜面の設定 ---------- */
  function renderSet() {
    const sg = cur(), el = $('#sgSet'); el.hidden = !!sg.drill; if (sg.drill) return;
    const pk = Array.isArray(sg.tun) ? 'custom' : sg.tun || 'std';
    $('#stName').value = sg.name; $('#stBpm').value = sg.bpm; $('#stBeats').value = String(sg.beats); $('#stCapo').value = String(sg.capo || 0);
    $('#stTun').innerHTML = Object.entries(GB.PRESETS).filter(([k]) => k !== 'custom').map(([k, v]) => `<option value="${k}"${k === pk ? ' selected' : ''}>${v.name}</option>`).join('') + (pk === 'custom' ? `<option value="custom" selected>${esc(tunName(sg))}</option>` : '');
    $('#stFree').hidden = !sg.free; $('#stBpmRow').hidden = !!sg.free; const q = $('#stQ'); if (sg.free && q.dataset.id !== sg.id) { q.dataset.id = sg.id; q.value = K.guessBpm(sg.steps); }
  }
  let sayT = 0; const say = t => { const el = $('#sgSay'); el.textContent = t; clearTimeout(sayT); sayT = setTimeout(() => { el.textContent = ''; }, 6000); };
  async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} a.remove(); return ok; } }
  const arm = (b, label, fn) => { if (b.dataset.arm === '1') { b.dataset.arm = ''; b.textContent = label; fn(); return; } b.dataset.arm = '1'; b.textContent = 'もう一度押すと消します'; setTimeout(() => { if (b.dataset.arm === '1') { b.dataset.arm = ''; b.textContent = label; } }, 4000); };

  /* ---------- 動画 ---------- */
  const VD = { p: null, ready: false, id: null, t: 0, e: 0, k: -1, timer: 0, err: '', want: false };
  const vid = () => VIDS.find(v => v.id === O.vid) || VIDS[0] || null;
  let ytLoad = null;
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    return ytLoad || (ytLoad = new Promise((res, rej) => {
      const fail = () => { ytLoad = null; rej(new Error('動画の再生部品を読み込めませんでした。通信できる場所で、もう一度開いてください。')); }, to = setTimeout(fail, 20000), old = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { clearTimeout(to); if (old) old(); res(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { clearTimeout(to); fail(); }; document.head.appendChild(s);
    }));
  }
  const YTNO = 'ここでは再生できませんでした（動画の設定か、見ている場所・ブラウザの制限です）。';
  const YTERR = { 2: '動画の番号が正しくありません。', 5: 'このブラウザでは再生できませんでした。', 100: 'この動画は見つかりません（消されたか、非公開です）。', 101: YTNO, 150: YTNO, 153: YTNO };
  async function openVid() {
    const v = vid(); if (!v || O.mode !== 'video' || $('#tab-song').hidden) return;
    if (VD.p && VD.id === v.yt) return; VD.err = ''; renderVideo();
    try {
      await loadYT(); if (vid() !== v) return;
      if (VD.p && VD.ready) { VD.id = v.yt; VD.p.cueVideoById({ videoId: v.yt, startSeconds: VD.t || 0 }); return; }
      if (VD.p) return; VD.id = v.yt;
      VD.p = new window.YT.Player('vdBox', { width: '100%', height: '100%', videoId: v.yt, playerVars: { playsinline: 1, rel: 0, hl: 'ja', origin: location.origin, start: Math.floor(VD.t || 0) },
        events: { onReady: () => { VD.ready = true; setVRate(O.vrate); if (VD.want) { VD.want = false; VD.p.seekTo(VD.t, true); VD.p.playVideo(); } renderVBar(); }, onStateChange: e => { if (e.data === 1) { setVRate(O.vrate); vTick(true); } else vTick(false); renderVBar(); }, onError: e => { VD.err = YTERR[e.data] || `再生できませんでした（番号${e.data}）。`; renderNow(); } } });
    } catch (e) { VD.err = e.message; renderNow(); }
  }
  const vNow = () => { try { return VD.p && VD.p.getCurrentTime ? VD.p.getCurrentTime() || 0 : 0; } catch (e) { return 0; } };
  const vOn = () => { try { return !!(VD.p && VD.p.getPlayerState && VD.p.getPlayerState() === 1); } catch (e) { return false; } };
  function vSeek(t) { if (VD.ready) VD.p.seekTo(Math.max(0, t), true); }
  function vPlay() { if (!VD.ready) { VD.want = true; openVid(); return; } VD.p.playVideo(); }
  function vPause() { try { if (VD.p && VD.p.pauseVideo) VD.p.pauseVideo(); } catch (e) {} VD.want = false; }
  function setVRate(r) { O.vrate = r; saveO(); try { if (VD.ready) VD.p.setPlaybackRate(r); } catch (e) {} renderVBar(); }
  function vTick(on) { clearInterval(VD.timer); VD.timer = 0; if (on) VD.timer = setInterval(() => { const t = vNow(); $('#vbTime').textContent = K.mmss(t); if (O.vloop && VD.e > VD.t && (t >= VD.e - 0.05 || t < VD.t - 1.5)) vSeek(VD.t); }, 100); }
  function pickMark(k, play) { const v = vid(), m = v && v.marks[k]; if (!m) return; VD.k = k; VD.t = m.t; VD.e = K.markEnd(v.marks, k); renderNow(); if (play) { if (VD.ready) { vSeek(VD.t); vPlay(); } else vPlay(); } }
  function renderVideo() {
    const v = vid(); $('#vdSel').innerHTML = VIDS.map(x => `<option value="${esc(x.id)}"${v && x.id === v.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('') || '<option>まだありません</option>';
    $('#vdBody').hidden = !v; if (!v) return;
    const here = (p, c) => GB.S.preset === p && GB.S.capo === c;
    $('#vdMeta').innerHTML = `<span>${v.by ? esc(v.by) + '。' : ''}${esc(v.note || '')}</span>` + (v.tunes || []).map(([n, p, c], i) => `<button class="chip${here(p, c) ? ' on' : ''}" data-tu="${i}">${esc(n)}${here(p, c) ? '（設定中）' : 'に合わせる'}</button>`).join('');
    let g = null, h = '';
    v.marks.forEach((m, k) => { if ((m.g || '') !== g) { g = m.g || ''; if (g) h += `<div class="lvh">${esc(g)}</div>`; } h += `<button class="vm" data-k="${k}"><b>${esc(m.n)}</b><time>${K.mmss(m.t)}〜${K.mmss(K.markEnd(v.marks, k))}</time>${m.m ? `<span>${esc(m.m)}</span>` : ''}</button>`; });
    $('#vdList').innerHTML = h || '<p class="sub">まだ印がありません。動画を見ながら「ここから」「ここまで」で場所を決めて、「印に残す」を押してください。</p>';
    if (document.activeElement !== $('#vdText')) $('#vdText').value = K.marksText(v.marks); $('#vdName').value = v.name; renderNow(); renderVBar();
  }
  function renderNow() {
    const v = vid(); if (!v) return; const m = v.marks[VD.k], has = VD.e > VD.t;
    $('#vdErr').innerHTML = VD.err ? `${esc(VD.err)} <a href="https://www.youtube.com/watch?v=${esc(v.yt)}&t=${Math.floor(VD.t)}s" target="_blank" rel="noopener">YouTubeで開く</a>` : '';
    $('#vdNow').innerHTML = has ? `<div class="sel">${m ? esc(m.n) : '決めた区間'}　${K.mmss(VD.t)}〜${K.mmss(VD.e)}</div>${m && m.m ? `<p class="memo">${esc(m.m)}</p>` : ''}` : '<p class="sub">下の一覧から選ぶと、そこだけをくり返します。</p>';
    $('#vdAdj').innerHTML = `<button class="chip" data-a="from">ここから</button><button class="chip" data-a="to">ここまで</button>` + (has ? `${m ? '' : '<button class="chip" data-a="keep">印に残す</button>'}<span class="ng">頭<button class="chip" data-a="t-">−1秒</button><button class="chip" data-a="t+">＋1秒</button></span><span class="ng">終わり<button class="chip" data-a="e-">−1秒</button><button class="chip" data-a="e+">＋1秒</button></span>` : '');
    $$('#vdList .vm').forEach(b => b.classList.toggle('on', +b.dataset.k === VD.k));
  }
  function renderVBar() {
    if (O.mode !== 'video') return; $('#vbPlay').innerHTML = vOn() ? ICON.pause : ICON.play; $('#vbPlay').setAttribute('aria-label', vOn() ? '止める' : '再生'); $$('#vbRates .chip').forEach(c => c.setAttribute('aria-pressed', String(+c.dataset.r === O.vrate)));
    const l = $('#vbLoop'); l.classList.toggle('on', O.vloop); l.setAttribute('aria-pressed', String(O.vloop)); $('#vbTime').textContent = K.mmss(vNow());
  }
  function adj(a) {
    const v = vid(); if (!v) return; const m = v.marks[VD.k];
    if (a === 'from') { VD.k = -1; VD.t = Math.max(0, Math.round(vNow() * 10) / 10); if (VD.e <= VD.t) VD.e = VD.t + 10; }
    else if (a === 'to') { const n = Math.round(vNow() * 10) / 10; VD.k = -1; if (n > VD.t + 0.3) { VD.e = n; vSeek(VD.t); } }
    else if (a === 'keep') { v.marks.push({ t: VD.t, e: VD.e, n: `印 ${K.mmss(VD.t)}`, m: '', g: '自分の印' }); v.marks.sort((x, y) => x.t - y.t); VD.k = v.marks.findIndex(x => x.t === VD.t && x.e === VD.e); saveVids(); renderVideo(); return; }
    else { const d = a[1] === '+' ? 1 : -1; if (a[0] === 't') VD.t = Math.max(0, Math.min(VD.e - 0.5, VD.t + d)); else VD.e = Math.max(VD.t + 0.5, VD.e + d); if (m) { m.t = VD.t; m.e = VD.e; saveVids(); const b = $(`#vdList .vm[data-k="${VD.k}"] time`); if (b) b.textContent = `${K.mmss(VD.t)}〜${K.mmss(VD.e)}`; } if (a[0] === 't') vSeek(VD.t); }
    renderNow();
  }

  /* ---------- 切り替え ---------- */
  function setMode(m) { O.mode = m === 'video' ? 'video' : 'tab'; saveO(); if (O.mode === 'video') stop(); else vPause(); $('#sgTab').hidden = O.mode !== 'tab'; $('#sgVideo').hidden = O.mode !== 'video'; $$('#sgMode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === O.mode))); renderBar(); if (O.mode === 'video') { renderVideo(); openVid(); } }
  window.Practice = {
    onTab(t) { if (t === 'song') { renderSong(); setMode(O.mode); } else { stop(); vPause(); $('#sbar').hidden = true; document.body.classList.remove('hassbar'); } },
    refresh() { if (!$('#tab-song').hidden) { renderSong(); if (O.mode === 'video') renderVideo(); } },
    fromEar, reload() { SONGS = store.get('songs', []); VIDS = store.get('vids', VIDS); renderSong(); renderVideo(); },
    _t: { PL, VD, O, cur, loopRange, start, stop },
  };

  /* ---------- ボタン ---------- */
  $('#stCapo').innerHTML = Array.from({ length: 13 }, (_, i) => `<option value="${i}">${i ? i + 'フレット' : 'なし'}</option>`).join('');
  $('#sgMode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); });
  $('#sgSel').addEventListener('change', e => pickSong(e.target.value));
  $('#sgNew').addEventListener('click', () => toggleMake());
  $('#sgMeta').addEventListener('click', e => { if (e.target.id === 'sgTun') { const s = cur(); applyTun(typeof s.tun === 'string' ? s.tun : tunOf(s), capoOf(s)); say('チューナー・指板の設定を、この曲に合わせました。'); } });
  $('#mkText').addEventListener('input', previewText);
  $('#mkGo').addEventListener('click', () => { if (!parsed || !parsed.steps.length) return; const i = parsed.info, o = { name: $('#mkName').value.trim() || i.name || '新しい譜面', steps: parsed.steps }; if (i.bpm) o.bpm = i.bpm; if (i.beats) o.beats = i.beats; if (i.capo != null) o.capo = i.capo; if (i.free) o.free = true; addSong(o); $('#mkText').value = ''; $('#mkName').value = ''; toggleMake(false); say('作りました。長さは「直す」で1つずつ変えられます。'); });
  $('#mkEar').addEventListener('click', () => { toggleMake(false); fromEar(); });
  $('#mkBlank').addEventListener('click', () => { addSong({ name: $('#mkName').value.trim() || '新しい譜面', steps: [K.step([], '', 0.5)] }); $('#mkName').value = ''; toggleMake(false); editing = true; sel = 0; renderSong(); });
  $('#sgView').addEventListener('click', e => {
    const h = e.target.closest('.bn[data-b]'); if (h && !editing) { tapBar(+h.dataset.b); return; }
    const c = e.target.closest('.tcol'); if (!c) return; const i = +c.dataset.i;
    if (PL.on && !editing) { const [a, b] = loopRange(); if (i >= a && i < b) { stop(); start(i); } return; }
    stop(); sel = i; mark(i, false); preview(i); if (editing) renderEdit();
  });
  $('#sgBars').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) tapBar(+b.dataset.b); });
  $('#sgNudge').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; const [k, d] = b.dataset.n.split(',').map(Number), old = loopRange().join(); nudge[k] += d; if (loopRange().join() === old) nudge[k] -= d; renderRange(); if (PL.on) restart(); });
  $('#sgOpts').addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (!b) return; const k = b.dataset.o; if (k === 'cnt') O.cnt = { first: 'every', every: 'none', none: 'first' }[O.cnt] || 'first'; else O[k] = !O[k]; saveO(); renderOpts(); });
  $('#sgEvery').addEventListener('change', e => { O.every = +e.target.value; saveO(); }); $('#sgTo').addEventListener('change', e => { O.to = +e.target.value; saveO(); });
  $('#sgEditBtn').addEventListener('click', () => { const sg = cur(); stop(); if (sg.drill) { const r = rateOf(sg), n = addSong({ name: sg.name.replace(/^.*?：/, '') + '（コピー）', bpm: sg.bpm, beats: sg.beats, steps: sg.steps.map(K.clone) }); RATES[n.id] = r; saveO(); editing = true; sel = 0; renderSong(); return; } editing = !editing; if (editing && sel < 0) sel = 0; renderSong(); });
  $('#sgUndo').addEventListener('click', () => { const u = UNDO.pop(); if (!u) return; const o = JSON.parse(u); if (o.id !== O.cur) return; const s = cur(); s.steps = o.steps; s.bpm = o.bpm; s.free = o.free; sel = o.sel; changed(false); });
  $('#sgEdit').addEventListener('click', onEdit);
  $('#sbPlay').addEventListener('click', () => { if (PL.on) { stop(); return; } const f = editing ? null : sel; if (!editing) sel = -1; start(f); }); // 列をタップしてあれば、そこから
  $('#sbTop').addEventListener('click', () => { if (PL.on) { stop(); start(); return; } const i = loopRange()[0]; if (!editing) sel = -1; mark(i, true); if (editing) renderEdit(); });
  $('#sbDn').addEventListener('click', () => setRate(-0.05)); $('#sbUp').addEventListener('click', () => setRate(0.05));
  $('#sgSet').addEventListener('change', e => {
    const sg = cur(); if (sg.drill) return; const id = e.target.id;
    if (id === 'stName') sg.name = e.target.value.trim() || sg.name; else if (id === 'stBpm') sg.bpm = Math.max(30, Math.min(260, Math.round(+e.target.value) || sg.bpm)); else if (id === 'stBeats') sg.beats = +e.target.value; else if (id === 'stCapo') sg.capo = +e.target.value; else if (id === 'stTun' && e.target.value !== 'custom') sg.tun = e.target.value; else return;
    stop(); changed(false);
  });
  $('#stQGo').addEventListener('click', () => { const sg = cur(), b = Math.max(30, Math.min(260, Math.round(+$('#stQ').value) || 80)); stop(); snap(); sg.steps = K.quantize(sg.steps, b); sg.bpm = b; sg.free = false; range = null; changed(false); say(`♩=${b}の16分音符の目にそろえました。合わない時は「元に戻す」を押して、テンポを変えてもう一度どうぞ。`); });
  $('#stCopy').addEventListener('click', async () => { const sg = cur(); say(await copyText(K.songText(sg, tunName(sg))) ? 'コピーしました。Claudeとのチャットに貼れば、この譜面について相談できます。' : 'コピーできませんでした。'); });
  $('#stDup').addEventListener('click', () => { const sg = cur(), r = rateOf(sg), n = addSong({ name: sg.name + '（コピー）', bpm: sg.bpm, beats: sg.beats, tun: sg.tun, capo: sg.capo, free: sg.free, steps: sg.steps.map(K.clone) }); RATES[n.id] = r; saveO(); renderBar(); });
  $('#stDel').addEventListener('click', e => arm(e.currentTarget, 'この譜面を消す', () => { const id = O.cur; SONGS = SONGS.filter(s => s.id !== id); delete RATES[id]; saveSongs(); pickSong(SONGS[0] ? SONGS[0].id : 'd1'); }));

  $('#vdSel').addEventListener('change', e => { vPause(); O.vid = e.target.value; saveO(); VD.k = -1; VD.t = VD.e = 0; renderVideo(); openVid(); });
  $('#vdNew').addEventListener('click', () => { const m = $('#vdMake'); m.hidden = !m.hidden; });
  $('#vnGo').addEventListener('click', () => {
    const y = K.ytId($('#vnUrl').value); if (!y) { $('#vnErr').textContent = 'YouTubeのURLを貼ってください（共有ボタン→コピー）。'; return; } $('#vnErr').textContent = '';
    const v = { id: 'v' + Date.now().toString(36), yt: y, name: $('#vnName').value.trim() || '動画', marks: K.parseMarks($('#vnMarks').value) }; VIDS.unshift(v); saveVids(); O.vid = v.id; saveO(); VD.k = -1; VD.t = VD.e = 0;
    $('#vnUrl').value = $('#vnName').value = $('#vnMarks').value = ''; $('#vdMake').hidden = true; renderVideo(); openVid();
  });
  $('#vdMeta').addEventListener('click', e => { const b = e.target.closest('[data-tu]'); if (!b) return; const t = vid().tunes[+b.dataset.tu]; applyTun(t[1], t[2]); });
  $('#vdList').addEventListener('click', e => { const b = e.target.closest('.vm'); if (b) { pickMark(+b.dataset.k, true); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
  $('#vdAdj').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) adj(b.dataset.a); });
  $('#vdSave').addEventListener('click', () => { const v = vid(), m = K.parseMarks($('#vdText').value); if (!m.length && $('#vdText').value.trim()) { $('#vdSaid').textContent = '時間が読めませんでした。「2:31 1小節目」の形で書いてください。'; return; } v.marks = m; v.name = $('#vdName').value.trim() || v.name; VD.k = -1; saveVids(); renderVideo(); $('#vdSaid').textContent = `印を${m.length}個にしました。`; });
  $('#vdDel').addEventListener('click', e => arm(e.currentTarget, 'この動画を消す', () => { const v = vid(); vPause(); VIDS = VIDS.filter(x => x !== v); saveVids(); O.vid = VIDS[0] ? VIDS[0].id : ''; saveO(); VD.k = -1; VD.t = VD.e = 0; renderVideo(); openVid(); }));
  $('#vbPlay').addEventListener('click', () => vOn() ? vPause() : vPlay());
  $('#vbTop').addEventListener('click', () => { vSeek(VD.t); vPlay(); }); $('#vbBack').addEventListener('click', () => { const t = vNow() - 3; vSeek(O.vloop && VD.e > VD.t ? Math.max(VD.t, t) : t); });
  $('#vbRates').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) setVRate(+b.dataset.r); });
  $('#vbLoop').addEventListener('click', () => { O.vloop = !O.vloop; saveO(); renderVBar(); });

  if (!$('#tab-song').hidden) window.Practice.onTab('song');
})();
