/* ギター相棒：譜面の道具箱（画面に関係しない計算だけ。ブラウザと Node のテストの両方で使う）
 *
 * 譜面（曲）の形
 *   {id, name, bpm, beats, tun, capo, free, steps:[…]}
 *   step = {n:[[弦0〜5, フレット, 技]], p:打音, l:長さ（拍）}
 *     弦：0＝1弦（いちばん細い弦）〜5＝6弦
 *     フレット：カポから数えた番号（0＝開放）
 *     技：''ふつう ／ 'h'ハンマリング・プリング ／ 's'スライド ／ 'o'ハーモニクス
 *     打音：''なし ／ 'd'ドン ／ 'p'パン ／ 'x'ちゃっ
 *   free＝true は「弾いたとおりの長さ」（耳コピから入れた譜面。1拍＝1秒として扱う）
 */
(function (G) {
  'use strict';
  const LENS = [[0.25, '♬', '16分'], [1 / 3, '3連', '3連'], [0.5, '♪', '8分'], [0.75, '♪.', '付点8分'], [1, '♩', '4分'], [1.5, '♩.', '付点4分'], [2, '2拍', '2分'], [3, '3拍', '付点2分'], [4, '4拍', '全音符']];
  const near = (a, b) => Math.abs(a - b) < 0.012;
  const lenGlyph = l => { const h = LENS.find(x => near(x[0], l)); return h ? h[1] : (Math.round(l * 100) / 100) + '拍'; };
  const PERC = { d: 'ドン', p: 'パン', x: 'ちゃっ' };
  const TECH = { h: 'ハンマリング', s: 'スライド', o: 'ハーモニクス' };
  const step = (n, p, l) => ({ n: n || [], p: p || '', l: l == null ? 0.5 : l });
  const clone = s => ({ n: s.n.map(x => x.slice()), p: s.p, l: s.l });

  /* ---------- 文字 → 譜面 ---------- */
  const KAN = { 一: 1, 二: 2, ニ: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const KANA = { いち: 1, に: 2, さん: 3, よん: 4, よ: 4, し: 4, ご: 5, ろく: 6, ろっ: 6, なな: 7, しち: 7, はち: 8, はっ: 8, きゅう: 9, く: 9, じゅう: 10, じゅっ: 10, じゅういち: 11, じゅうに: 12 };
  const kan = s => { if (s === '十') return 10; if (s.length === 2 && s[0] === '十') return 10 + (KAN[s[1]] || 0); return KAN[s]; };
  // 音声入力の聞き間違いを直して、「1弦4フレット」「3弦開放」の形にそろえる
  function normalize(t) {
    let s = String(t).replace(/[\u2460-\u2473]/g, ' ').normalize('NFKC').replace(/\u00d7|\u2715|\u2716/g, '×');
    s = s.replace(/極限|局限/g, '6弦');
    s = s.replace(/([1-6一二ニ三四五六])\s*限界法/g, '$1弦開放');
    s = s.replace(/(いち|に|さん|よん|よ|し|ご|ろく|ろっ)げん/g, (_, a) => KANA[a] + '弦');
    s = s.replace(/([一二ニ三四五六])\s*(?:弦|限|元|現|減|厳|源|原|言|玄|幻|験|絃|舷|眼)/g, (_, a) => KAN[a] + '弦');
    s = s.replace(/([1-6])\s*(?:限|元|現|減|厳|源|原|言|玄|幻|験|絃|舷|眼)/g, '$1弦');
    s = s.replace(/解放|解法|快方|介抱|会報|開門|界法|かいほう|カイホウ|オープン/g, '開放');
    s = s.replace(/フレッド|フレト|ふれっと|フラット|ﾌﾚｯﾄ/g, 'フレット');
    s = s.replace(/弦に(?=\s*フレット)/g, '弦2');                               // 「五弦にフレット」＝5弦2フレット
    s = s.replace(/([一二ニ三四五六七八九十]{1,2})(?=\s*フレット)/g, (_, a) => kan(a) || a);
    s = s.replace(/(じゅういち|じゅうに|じゅう|いち|さん|よん|ろく|なな|しち|はち|きゅう|ご|に)(?=\s*フレット)/g, (_, a) => KANA[a]);
    s = s.replace(/離(?:した|して)\s*(\d)弦(?!\s*(?:開放|\d))/g, '$1弦開放');
    s = s.replace(/次に|つぎに|その後|そのあと|この後|このあと|それから|あとは|続いて|つづいて|そして/g, '、');
    s = s.replace(/プリングオフ|プリング・オフ/g, 'プリング').replace(/ハンマー|ハンマリング・プリング/g, 'ハンマリング').replace(/ハンマリングリング/g, 'ハンマリング');
    s = s.replace(/チャッ|ちゃっ|チャ(?!ン)|ちゃ(?!ん)/g, 'ちゃっ');
    return s;
  }
  const L_WORDS = [['付点8分', 0.75], ['付点4分', 1.5], ['付点2分', 3], ['16分', 0.25], ['8分', 0.5], ['4分', 1], ['2分', 2], ['全音符', 4], ['3連', 1 / 3], ['♪.', 0.75], ['♩.', 1.5], ['♬', 0.25], ['♪', 0.5], ['♩', 1]];
  // 1区切り（「、」や改行で切った1つ分）を読む。返り値：step の配列と、読めなかった理由
  function readSegment(seg, ff, warn, carry) {
    const sim = /同時/.test(seg), out = [];
    let i = 0, join = false, pendStr = [], pendJoin = false, pendLen = null, pendTech = '', rep = 0, repPrev = 0, last = null;
    const put = (s, f, tech) => {
      const note = [s, f, tech || pendTech || '']; pendTech = '';
      const tgt = out[out.length - 1];
      if (tgt && (join || sim) && !tgt.closed) tgt.n.push(note); else out.push(step([note], '', pendLen || 0));
      if (pendLen && out[out.length - 1].l === 0) out[out.length - 1].l = pendLen;
      join = false; pendLen = null; last = note;
    };
    const putPerc = p => {
      const tgt = out[out.length - 1];
      if (tgt && (join || sim) && !tgt.closed) tgt.p = p; else out.push(step([], p, pendLen || 0));
      join = false; pendLen = null; last = null;
    };
    const hold = s => { if (!pendStr.length) { pendJoin = join; join = false; } pendStr.push(s); };
    const flush = f => { const a = pendStr; pendStr = []; a.forEach((s, k) => { join = k ? true : pendJoin; put(s, f); }); };
    const at = re => { re.lastIndex = i; const m = re.exec(seg); return m && m.index === i ? m : null; };
    while (i < seg.length) {
      let m;
      if (ff && (m = at(/(\d{1,2})\s*(?:フレット|[Ff](?![a-z]))\s*(?:の|で|を)?\s*([1-6])弦/g))) { put(+m[2] - 1, +m[1]); i += m[0].length; continue; }
      if ((m = at(/(\d{1,2})\s*(?:フレット|[Ff](?![a-z]))\s*の\s*([1-6])弦(?!\s*(?:開放|の?\s*\d))/g))) { put(+m[2] - 1, +m[1]); i += m[0].length; continue; } // 「4フレットの1弦」
      if ((m = at(/([1-6])弦(?:の|を|は)?\s*開放(?:弦)?/g))) { if (pendStr.length) { hold(+m[1] - 1); flush(0); } else put(+m[1] - 1, 0); i += m[0].length; continue; }
      if ((m = at(/([1-6])弦(?:の|を|は)?\s*(\d{1,2}?)(?=[1-6]弦)/g)) || (m = at(/([1-6])弦(?:の|を|は)?\s*(\d{1,2})(?!\d|\s*弦|\s*回|番)\s*(?:フレット|[Ff](?![a-z]))?/g))) {
        if (pendStr.length) { hold(+m[1] - 1); flush(+m[2]); } else put(+m[1] - 1, +m[2]); i += m[0].length; continue;
      }
      if ((m = at(/([1-6])弦/g))) { hold(+m[1] - 1); i += m[0].length; continue; }
      if ((m = at(/(\d{1,2})\s*(?:フレット|[Ff](?![a-z]))/g))) {
        if (pendStr.length) flush(+m[1]);
        else if (last || carry != null) { const s = last ? last[0] : carry; join = false; // 弦を言わずにフレットだけ：前と同じ弦
          const t = pendTech || (/ハンマ|プリング/.test(seg.slice(i, i + 24)) ? 'h' : /スライド/.test(seg.slice(i, i + 20)) ? 's' : ''); const c = out[out.length - 1]; if (c) c.closed = true; pendTech = ''; put(s, +m[1], t); }
        i += m[0].length; continue;
      }
      if ((m = at(/開放/g))) { if (pendStr.length) flush(0); i += m[0].length; continue; }
      if ((m = at(/ハンマリング|ハンマ|プリング|弾かない|スライド|ハーモニクス/g))) {
        const t = /スライド/.test(m[0]) ? 's' : /ハーモ/.test(m[0]) ? 'o' : 'h';
        const after = seg.slice(i + m[0].length, i + m[0].length + 8);
        if (/^(?:で|して|から)?\s*(?:[1-6]弦|\d{1,2}\s*(?:フレット|[Ff]))/.test(after) && !(last && last[2])) pendTech = t;
        else if (last && !last[2]) last[2] = t;
        i += m[0].length; continue;
      }
      if ((m = at(/ドン/g))) { putPerc('d'); i += m[0].length; continue; }
      if ((m = at(/パン/g))) { putPerc('p'); i += m[0].length; continue; }
      if ((m = at(/ちゃっ|ミュート|×(?!\s*\d)|(?<![A-Za-z])[xX](?![A-Za-z0-9])/g))) { putPerc('x'); i += m[0].length; continue; }
      if ((m = at(/休符|休み/g))) { out.push(step([], '', pendLen || 0)); pendLen = null; last = null; i += m[0].length; continue; }
      if ((m = at(/[×xX]?\s*(\d{1,2})\s*(?:回|連続|連打)/g)) || (m = at(/[×xX]\s*(\d{1,2})(?!\d|弦|\s*(?:フレット|F))/g))) { const k = Math.min(32, +m[1]); if (out.length) rep = k; else repPrev = k; i += m[0].length; continue; }
      const lw = L_WORDS.find(w => seg.startsWith(w[0], i));
      if (lw) { i += lw[0].length; if (/^\s*休/.test(seg.slice(i))) pendLen = lw[1]; else if (out.length && !out[out.length - 1].l) out[out.length - 1].l = lw[1]; else pendLen = lw[1]; continue; }
      if ((m = at(/(\d+(?:\.\d+)?)(?:拍(?!目|子)|秒)/g))) { if (out.length) out[out.length - 1].l = Math.max(0.05, +m[1]); else pendLen = +m[1]; i += m[0].length; continue; }
      if ((m = at(/\+|と|&/g))) { join = true; i += m[0].length; continue; }
      i++;
    }
    if (pendStr.length) warn.push(`${pendStr.map(s => s + 1 + '弦').join('・')}のフレットが分かりません：「${seg.trim().slice(0, 24)}」`);
    // 同じ弦が1つの瞬間に2回出てきたら、続けて弾く形に分ける（例：1弦2F＋1弦4F同時にハンマリング → 2F のあとすぐ 4F）
    const fixed = [];
    for (const st of out) {
      delete st.closed;
      const seen = new Map(), extra = [];
      st.n = st.n.filter(x => { if (seen.has(x[0])) { extra.push(x); return false; } seen.set(x[0], 1); return true; });
      fixed.push(st);
      if (extra.length) { st.short = true; extra.forEach(x => { if (!x[2]) x[2] = 'h'; const e = step([x], '', 0); e.short = true; fixed.push(e); }); }
    }
    const ln = fixed.map(x => x.n[x.n.length - 1]).filter(Boolean).pop();
    return { steps: fixed, rep, repPrev, carry: ln ? ln[0] : carry };
  }
  // 文字のTAB譜の1行か（「e|--0--2--|」「-----0---」など）
  const isAscii = l => { const s = l.replace(/\s+$/, ''), d = (s.match(/-/g) || []).length; return s.length > 5 && d >= 3 && d >= s.length * 0.3 && /^\s*[eEBbGgDdAa1-6]?[#b♯♭]?\s*[|:：｜\-]/.test(s); };
  // 「e|--0--2--|」のような文字のTAB譜を読む
  function parseAscii(lines, beats, warn) {
    const steps = []; let anyBar = false;
    for (let k = 0; k + 5 < lines.length; k += 6) {
      const body = lines.slice(k, k + 6).map(l => l.replace(/^\s*[eEBbGgDdAa1-6]?[#b♯♭]?\s*(?=[|:：｜-])/, '').replace(/[｜:：]/g, '|'));
      const W = Math.max(...body.map(b => b.length)), cells = [], barAt = [];
      for (let c = 0; c < W; c++) if (body.filter(b => b[c] === '|').length >= 5) barAt.push(c);
      body.forEach((b, s) => {
        for (let c = 0; c < b.length; c++) {
          if (/\d/.test(b[c]) && !/\d/.test(b[c - 1] || '')) {
            const m = b.slice(c).match(/^\d{1,2}/)[0], pv = b[c - 1] || '';
            cells.push({ c, e: c + m.length - 1, n: [s, +m, /[hpHP]/.test(pv) ? 'h' : /[\/\\sS]/.test(pv) ? 's' : pv === '<' ? 'o' : ''] });
          } else if (/[xX×]/.test(b[c])) cells.push({ c, e: c, x: true });
        }
      });
      cells.sort((a, b) => a.c - b.c);
      const cols = [];
      for (const q of cells) { const g = cols[cols.length - 1]; if (g && q.c <= g.e) { g.q.push(q); g.e = Math.max(g.e, q.e); } else cols.push({ c: q.c, e: q.e, q: [q] }); }
      const made = cols.map(g => ({ c: g.c, st: step(g.q.filter(q => q.n).map(q => q.n), g.q.some(q => q.x) ? 'x' : '', 0) }));
      if (barAt.length >= 2 && made.length) {
        anyBar = true;
        const bs = barAt[0] <= 1 ? barAt : [-1].concat(barAt);
        for (let j = 0; j + 1 < bs.length + 1; j++) {
          const a = bs[j], z = j + 1 < bs.length ? bs[j + 1] : W, inb = made.filter(m => m.c > a && m.c < z);
          if (!inb.length) continue;
          const w = z - inb[0].c, pos = inb.map(m => Math.round((m.c - inb[0].c) / w * beats * 4) / 4);
          for (let q = 1; q < pos.length; q++) if (pos[q] <= pos[q - 1]) pos[q] = pos[q - 1] + 0.25;
          inb.forEach((m, q) => { m.st.l = Math.max(0.25, (q + 1 < pos.length ? pos[q + 1] : Math.max(beats, pos[q] + 0.25)) - pos[q]); });
        }
      }
      made.forEach(m => steps.push(m.st));
    }
    if (steps.length && !anyBar) warn.push('長さは全部同じにしました（あとから直せます）');
    return steps;
  }
  /* 文字を譜面にする。言葉（「3弦開放、1弦4フレット…」）・表・文字のTAB譜のどれでもよい */
  function parseTab(text, opt) {
    opt = opt || {};
    const warn = [], def = opt.len || 0.5, info = {};
    const raw = String(text || ''), lines = raw.split(/\r?\n/);
    let m;
    const nk = raw.normalize('NFKC');
    if ((m = nk.match(/(?:♩\s*=|BPM\s*[:=]?|テンポ\s*[:=]?)\s*(\d{2,3})/i))) info.bpm = Math.max(30, Math.min(260, +m[1]));
    if ((m = nk.match(/カポ\s*[:=]?\s*(\d{1,2})/))) info.capo = Math.min(12, +m[1]);
    if ((m = nk.match(/(?<!\d)([2-7])\/4(?!\d)/))) info.beats = +m[1];
    if ((m = nk.match(/【譜面】\s*([^|｜\n]+)/))) info.name = m[1].trim();
    if (/【譜面】.*弾いたとおりの長さ/.test(nk)) info.free = true;
    const ascii = /弦/.test(raw) && /[|｜].*弦/.test(raw) ? [] : lines.filter(isAscii);
    if (ascii.length >= 6 && ascii.length % 6 === 0) {
      const st = parseAscii(ascii, opt.beats || info.beats || 4, warn);
      st.forEach(s => { if (!s.l) s.l = def; });
      return { steps: st, warn, info, kind: 'ascii' };
    }
    const steps = [];
    let kind = 'words';
    const cellMode = /弦・フレット|弾き方/.test(raw); // Claudeの表を貼ったもの（1マスずつ改行されて貼られることもある）
    const TECH_OF = h => /ハンマ|プリング|弾かない/.test(h) ? 'h' : /スライド/.test(h) ? 's' : /ハーモニクス/.test(h) ? 'o' : '';
    for (const line of lines) {
      if (!line.trim() || /【譜面】/.test(line)) continue;
      let src = line, hint = '';
      const tabs = (line.match(/\t/g) || []).length >= 2;
      if (tabs || (line.match(/[|｜]/g) || []).length >= 2) { // 表の1行（「|」区切りか、タブ区切り）
        const cells = line.split(tabs ? '\t' : /[|｜]/).map(c => normalize(c).trim());
        const j = cells.findIndex(c => /[1-6]弦\s*(?:の)?\s*(?:開放|\d)|\d{1,2}\s*(?:フレット|F)\s*(?:の)?\s*[1-6]弦|^(?:ドン|パン|ちゃっ)/.test(c));
        if (j < 0) continue;
        src = cells[j]; hint = cells.slice(j + 1).join(' '); kind = 'table';
      }
      let s = normalize(src).replace(/^\s*\d+\s*小節目?\s*[:：]?/, '').replace(/^\s*\d{1,3}\s*[.)、:]\s*/, '');
      if (cellMode && kind !== 'table' && !/[1-6]弦\s*(?:の)?\s*(?:開放|\d)|^\s*(?:ドン|パン|ちゃっ)/.test(s)) { // 「弾き方」のマス：1つ前の音の弾き方として読む
        const q = steps[steps.length - 1], t = TECH_OF(s); if (t && q && q.n.length === 1 && !q.n[0][2]) q.n[0][2] = t;
        continue;
      }
      const pf = s.search(/\d{1,2}\s*(?:フレット|[Ff](?![a-z]))/), ps = s.search(/[1-6]弦/);
      const ff = pf >= 0 && (ps < 0 || pf < ps) && /\d{1,2}\s*(?:フレット|[Ff])\s*(?:の|で|を)?\s*[1-6]弦/.test(s);
      const segs = kind === 'table' && src !== line ? [s] : s.split(/[、,。;\n\/→]|・(?=\s*(?:[1-6]弦|\d{1,2}フレット|ドン|パン|ちゃっ))/);
      let prev = 0, carry = null;
      for (const seg of segs) {
        if (!seg.trim()) continue;
        const r = readSegment(seg, ff, warn, carry); carry = r.carry;
        if (r.steps.length && hint) {
          const n = r.steps[r.steps.length - 1].n, t = TECH_OF(hint);
          if (t && n.length === 1 && !n[0][2]) n[0][2] = t;
        }
        const dup = x => { const c = clone(x); if (x.short) c.short = true; return c; };
        if (r.repPrev > 1 && prev) { const blk = steps.slice(-prev); for (let q = 1; q < r.repPrev; q++) blk.forEach(x => steps.push(dup(x))); }
        if (r.steps.length) { for (let q = 0; q < Math.max(1, r.rep); q++) r.steps.forEach(x => steps.push(dup(x))); prev = r.steps.length; }
        else if (r.repPrev > 1) continue;
        else if (/手順|番/.test(seg) && /繰り返|くり返/.test(seg)) warn.push(`「${seg.trim().slice(0, 20)}」は読めません。くり返す所をそのまま書いてください`);
      }
    }
    steps.forEach(s => { if (!s.l) s.l = s.short ? def / 2 : def; delete s.short; });
    steps.forEach(s => s.n.forEach(x => { if (x[1] > 24) x[1] = 24; }));
    return { steps, warn, info, kind };
  }

  /* ---------- 譜面 → 文字（parseTab で読み戻せる形） ---------- */
  function stepText(s, free) {
    const a = s.n.map(x => `${x[0] + 1}弦${x[1] === 0 ? '開放' : x[1] + 'F'}${x[2] ? TECH[x[2]] : ''}`);
    if (s.p) a.push(PERC[s.p]);
    return (a.join('+') || '休み') + `(${free ? Math.round(s.l * 100) / 100 + '秒' : lenGlyph(s.l)})`;
  }
  function songText(sg, tunName) {
    const B = bars(sg);
    const head = `【譜面】${sg.name}｜${sg.free ? '弾いたとおりの長さ' : `♩=${sg.bpm}｜${sg.beats}/4`}｜${tunName || ''}｜カポ${sg.capo || 0}`;
    return head + '\n' + B.list.map((b, i) => `${i + 1}小節目：` + sg.steps.slice(b[0], b[1]).map(x => stepText(x, sg.free)).join('、')).join('\n');
  }

  /* ---------- 小節 ---------- */
  // 小節の区切り。list：[はじまり, おわり（含まない）] の列、pos：各 step の頭の拍、of：各 step の小節番号
  function bars(sg) {
    const S = sg.steps, list = [], pos = [], of = []; let c = 0, a = 0;
    if (sg.free) { // 弾いたとおりの譜面：長い間（0.9秒以上）か、8個ごとに区切る
      S.forEach((s, i) => { pos.push(c); c += s.l; if (i + 1 < S.length && (s.l >= 0.9 && i - a >= 2 || i + 1 - a >= 8)) { list.push([a, i + 1]); a = i + 1; } });
    } else {
      let next = sg.beats;
      S.forEach((s, i) => { pos.push(c); c += s.l; if (c >= next - 1e-3 && i + 1 < S.length) { list.push([a, i + 1]); a = i + 1; while (next <= c + 1e-3) next += sg.beats; } });
    }
    if (S.length) list.push([a, S.length]);
    list.forEach((b, k) => { for (let i = b[0]; i < b[1]; i++) of[i] = k; });
    return { list, pos, of, total: c };
  }

  /* ---------- 耳コピの結果 → 譜面 ---------- */
  // events：耳コピの出来事の列、path：それぞれの場所（assignTab の結果）、capo：カポ
  function fromEar(events, path, capo) {
    const ev = events.map((e, i) => ({ e, p: path[i] })).filter(x => x.e && x.e.t != null).sort((a, b) => a.e.t - b.e.t), out = [];
    const fr = p => [p.s, p.f === 0 ? 0 : Math.max(0, p.f - capo), p.h ? 'o' : ''];
    for (const { e, p } of ev) {
      let st = null;
      if (e.k === 'p') st = step([], e.lo ? 'd' : 'p', 0);
      else if (e.k === 'n' && p && !Array.isArray(p)) st = step([fr(p)], '', 0);
      else if (e.k === 'g' && p) st = step([].concat(p).map(fr), '', 0);
      if (!st) continue;
      const q = out[out.length - 1];
      // 40ms以内の「音＋打音」は同時（叩きながら弾く）
      if (q && e.t - q.t <= 40 && ((st.p && !q.st.p) || (q.st.p && !st.p && !q.st.n.length))) { if (st.p) q.st.p = st.p; else q.st.n = st.n; continue; }
      if (q && !st.p && !q.st.p && e.t - q.t <= 80 && st.n.length === 1 && q.st.n.length === 1 && st.n[0][0] === q.st.n[0][0] && st.n[0][1] === q.st.n[0][1]) continue; // 80ms以内の同じ音は拾い直し
      out.push({ t: e.t, st });
    }
    out.forEach((o, i) => { o.st.l = i + 1 < out.length ? Math.max(0.05, Math.round(out[i + 1].t - o.t) / 1000) : 1; });
    return out.map(o => o.st);
  }
  // 弾いたとおりの長さ（秒）から、いちばん合うテンポを見つける
  function guessBpm(steps) {
    const iv = steps.slice(0, -1).map(s => s.l).filter(v => v > 0.08 && v < 2.5); if (iv.length < 3) return 80;
    let best = 80, bs = 1e9;
    for (let b = 50; b <= 150; b++) {
      const g = 60 / b / 4; let e = 0;
      for (const v of iv) { const r = v / g, k = Math.max(1, Math.round(r)); e += Math.min(1, Math.abs(r - k)) ** 2 + (k % 2 ? 0.02 : 0); }
      e = e / iv.length + 0.00001 * (b - 90) ** 2;
      if (e < bs) { bs = e; best = b; }
    }
    // 16分音符の長さを最小二乗で合わせ直す（1つずつのずれをならす）
    let vk = 0, kk = 0; const g = 15 / best;
    for (const v of iv) { const k = Math.max(1, Math.round(v / g)); if (Math.abs(v / g - k) < 0.35) { vk += v * k; kk += k * k; } }
    return kk ? Math.max(40, Math.min(180, Math.round(15 / (vk / kk)))) : best;
  }
  // 拍（16分音符の目）にそろえる。1つ前までのずれは半分だけ持ちこす（テンポが少しゆれても、ずれがたまらない）
  function quantize(steps, bpm) {
    let carry = 0;
    return steps.map(s => {
      const x = s.l * bpm / 60 + carry, q = Math.max(0.25, Math.round(x * 4) / 4), c = clone(s);
      carry = Math.max(-0.12, Math.min(0.12, (x - q) * 0.5)); c.l = q; return c;
    });
  }

  /* ---------- 動画の時間メモ ---------- */
  const mmss = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60, r = Math.round(s * 10) / 10; return `${m}:${(r < 10 ? '0' : '') + (r % 1 ? r.toFixed(1) : r)}`; };
  // 「2:31-3:09 1小節目 1拍目｜低音は親指」「■ Aメロ」の形を読む
  function parseMarks(text) {
    const out = []; let g = '';
    for (const l0 of String(text || '').split(/\r?\n/)) {
      const l = l0.trim(); if (!l) continue;
      const h = l.match(/^[■●#＃]+\s*(.+)$/); if (h) { g = h[1].trim(); continue; }
      const T = '(?:(\\d{1,2}):)?(\\d{1,3}):(\\d{2}(?:\\.\\d+)?)';
      let src = l.replace(/[０-９：｜～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)); // 数字と区切りだけ半角に（メモの文字はそのまま）
      if ((src.match(/\|/g) || []).length >= 3) { // 「| 1小節目 | 2:31 | 低音は親指 |」の表の行
        const c = src.replace(/^\||\|$/g, '').split('|').map(x => x.trim()), j = c.findIndex(x => /^\d{1,3}:\d{2}/.test(x));
        if (j < 0) continue;
        src = c[j] + ' ' + c.filter((_, k) => k !== j).join(' | ');
      }
      const m = src.match(new RegExp('^[|\\s・*-]*' + T + '\\s*(?:(?:-|~|〜|–|—|から)\\s*' + T + ')?[\\s|:]*(.*)$'));
      if (!m) continue;
      const sec = (a, b, c) => (a ? +a * 3600 : 0) + +b * 60 + +c, t = sec(m[1], m[2], m[3]), e = m[5] != null ? sec(m[4], m[5], m[6]) : null;
      const [n, ...r] = m[7].split(/\s*\|\s*/), nm = (n || '').trim(), me = r.join(' ').trim();
      out.push({ t, e: e != null && e > t ? e : null, n: nm || mmss(t), m: me, g });
    }
    out.sort((a, b) => a.t - b.t);
    return out;
  }
  const marksText = marks => { let g = null, s = ''; for (const k of marks) { if ((k.g || '') !== g) { g = k.g || ''; if (g) s += `■ ${g}\n`; } s += `${mmss(k.t)}${k.e ? '-' + mmss(k.e) : ''} ${k.n}${k.m ? '｜' + k.m : ''}\n`; } return s; };
  // 終わりの時間が書いていない印は、次の印まで（最後は15秒）
  const markEnd = (marks, i) => { const k = marks[i]; if (k.e) return k.e; const nx = marks.find(q => q.t > k.t + 0.5); return nx ? nx.t : k.t + 15; };
  function ytId(u) {
    const s = String(u || '').trim(); let m;
    if (/^[\w-]{11}$/.test(s)) return s;
    if ((m = s.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([\w-]{11})/))) return m[1];
    return null;
  }

  G.SongKit = { LENS, PERC, TECH, lenGlyph, step, clone, normalize, parseTab, stepText, songText, bars, fromEar, guessBpm, quantize, mmss, parseMarks, marksText, markEnd, ytId };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.SongKit;
})(typeof self !== 'undefined' ? self : globalThis);
