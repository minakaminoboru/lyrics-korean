// ハングル → 発音 → カタカナ。発音変化は1つの語（空白区切り）の中だけで計算する。
const Kana = (() => {
  const L = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
  const V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const T = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
  const SPLIT = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
  const ASP = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
  const TENSE = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };
  const END = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㅍ: 'ㅂ', ㅄ: 'ㅂ', ㄿ: 'ㅂ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㄻ: 'ㅁ' };
  const isH = c => c >= '가' && c <= '힣';

  function sound(word) {
    const a = [...word].map(c => {
      if (!isH(c)) return { raw: c };
      const n = c.charCodeAt(0) - 0xac00;
      return { l: L[Math.floor(n / 588)], v: V[Math.floor(n % 588 / 28)], t: T[n % 28] };
    });
    // ㄹ + 게/걸/까 などの語尾は濃音
    const last = a.length - 1;
    a.forEach((s, i) => {
      const n = a[i + 1];
      if (s.raw || !n || n.raw) return;
      if (s.t === 'ㄹ' && n.l === 'ㄱ' && n.v === 'ㅔ' && !n.t && (i + 1 === last || word.endsWith('게요'))) n.l = 'ㄲ';
      if (s.t === 'ㄹ' && n.l === 'ㄱ' && n.v === 'ㅓ' && (n.t === 'ㄹ' || /거야$|거예요$|거니까$/.test(word))) n.l = 'ㄲ';
    });
    for (let i = 0; i < last; i++) {
      const s = a[i], n = a[i + 1];
      if (s.raw || n.raw || !s.t) continue;
      const sp = SPLIT[s.t];
      const tail = sp ? sp[1] : s.t, head = sp ? sp[0] : '';
      if ('ㅣㅕ'.includes(n.v) && n.l === 'ㅇ' && (tail === 'ㄷ' || tail === 'ㅌ')) { n.l = tail === 'ㄷ' ? 'ㅈ' : 'ㅊ'; s.t = head; continue; }
      if ('ㅣㅕ'.includes(n.v) && n.l === 'ㅎ' && tail === 'ㄷ') { n.l = 'ㅊ'; s.t = head; continue; }
      if (tail === 'ㅎ') {
        s.t = head;
        if (ASP[n.l]) n.l = ASP[n.l];
        else if (n.l === 'ㅅ') n.l = 'ㅆ';
        else if (n.l === 'ㅇ') { if (head) { n.l = head; s.t = ''; } }
        else if (n.l === 'ㄴ' && !head) s.t = 'ㄴ';
        else if (n.l === 'ㅎ' && !head) s.t = 'ㄷ';
        if (s.t === 'ㄹ' && n.l === 'ㄴ') n.l = 'ㄹ';
        continue;
      }
      if (n.l === 'ㅎ') {
        const e = ASP[tail] ? tail : END[s.t] || s.t;
        if (ASP[e]) { n.l = ASP[e]; s.t = ASP[tail] ? head : ''; continue; }
      }
      if (n.l === 'ㅇ') {
        if (s.t === 'ㅇ') continue;
        n.l = sp && tail === 'ㅅ' ? 'ㅆ' : tail; s.t = head;
        if (s.t === 'ㄱ' || s.t === 'ㅂ') n.l = TENSE[n.l] || n.l;
        continue;
      }
      let e = END[s.t] || s.t;
      if (s.t === 'ㄺ' && n.l === 'ㄱ') { e = 'ㄹ'; n.l = 'ㄲ'; }
      if (s.t === 'ㄼ' && i === 0 && s.l === 'ㅂ' && s.v === 'ㅏ') e = 'ㅂ';
      if ((s.t === 'ㄵ' || s.t === 'ㄼ' || s.t === 'ㄾ' || s.t === 'ㄻ') && TENSE[n.l]) n.l = TENSE[n.l];
      if ('ㄱㄷㅂ'.includes(e)) {
        if (TENSE[n.l]) n.l = TENSE[n.l];
        else if ('ㄴㅁㄹ'.includes(n.l)) { e = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' }[e]; if (n.l === 'ㄹ') n.l = 'ㄴ'; }
      } else if ((e === 'ㅁ' || e === 'ㅇ') && n.l === 'ㄹ') n.l = 'ㄴ';
      else if (e === 'ㄴ' && n.l === 'ㄹ') e = 'ㄹ';
      else if (e === 'ㄹ' && n.l === 'ㄴ') n.l = 'ㄹ';
      s.t = e;
    }
    a.forEach(s => { if (!s.raw && s.t) s.t = END[s.t] || s.t; });
    return a;
  }

  // 各行：ア イ ウ エ オ ＋ 拗音の頭（イ段）
  const ROW = {
    ㅇ: 'ア イ ウ エ オ', k: 'カ キ ク ケ コ', g: 'ガ ギ グ ゲ ゴ', ㄴ: 'ナ ニ ヌ ネ ノ', t: 'タ ティ トゥ テ ト', d: 'ダ ディ ドゥ デ ド',
    ㄹ: 'ラ リ ル レ ロ', ㅁ: 'マ ミ ム メ モ', p: 'パ ピ プ ペ ポ', b: 'バ ビ ブ ベ ボ', s: 'サ シ ス セ ソ', c: 'チャ チ チュ チェ チョ', j: 'ジャ ジ ジュ ジェ ジョ', h: 'ハ ヒ フ ヘ ホ'
  };
  const PAL = { t: 'テ', d: 'デ', c: 'チ', j: 'ジ' };
  function syl(r, v) {
    const [a, i, u, e, o] = ROW[r].split(' ');
    if (r === 'ㅇ') return { ㅏ: 'ア', ㅐ: 'エ', ㅑ: 'ヤ', ㅒ: 'イェ', ㅓ: 'オ', ㅔ: 'エ', ㅕ: 'ヨ', ㅖ: 'イェ', ㅗ: 'オ', ㅘ: 'ワ', ㅙ: 'ウェ', ㅚ: 'ウェ', ㅛ: 'ヨ', ㅜ: 'ウ', ㅝ: 'ウォ', ㅞ: 'ウェ', ㅟ: 'ウィ', ㅠ: 'ユ', ㅡ: 'ウ', ㅢ: 'ウィ', ㅣ: 'イ' }[v];
    const y = PAL[r] || i, w = r === 'h' ? 'フ' : u;
    return { ㅏ: a, ㅐ: e, ㅑ: y + 'ャ', ㅒ: e, ㅓ: o, ㅔ: e, ㅕ: y + 'ョ', ㅖ: e, ㅗ: o, ㅘ: w + 'ァ', ㅙ: w + 'ェ', ㅚ: w + 'ェ', ㅛ: y + 'ョ', ㅜ: u, ㅝ: w + 'ォ', ㅞ: w + 'ェ', ㅟ: r === 's' ? 'シュィ' : w + 'ィ', ㅠ: y + 'ュ', ㅡ: u, ㅢ: i, ㅣ: i }[v];
  }
  const PLAIN = { ㄱ: ['k', 'g'], ㄷ: ['t', 'd'], ㅂ: ['p', 'b'], ㅈ: ['c', 'j'] };
  const HARD = { ㄲ: 'k', ㅋ: 'k', ㄸ: 't', ㅌ: 't', ㅃ: 'p', ㅍ: 'p', ㅉ: 'c', ㅊ: 'c', ㅅ: 's', ㅆ: 's', ㅎ: 'h' };
  const CODA = { ㄱ: 'ㇰ', ㄴ: 'ン', ㄷ: 'ッ', ㄹ: 'ㇽ', ㅁ: 'ㇺ', ㅂ: 'ㇷ゚', ㅇ: 'ン' };

  function read(word) {
    const a = sound(word.normalize('NFC'));
    let out = '';
    a.forEach((s, i) => {
      if (s.raw) { out += /[\p{P}\p{S}]/u.test(s.raw) ? '' : s.raw; return; }
      const p = a[i - 1], inside = p && !p.raw;
      let r;
      if (PLAIN[s.l]) r = PLAIN[s.l][inside && !'ㄱㄷㅂ'.includes(p.t || '-') ? 1 : 0];
      else if (HARD[s.l]) r = HARD[s.l];
      else r = s.l;
      if (inside && !p.t && 'ㄲㄸㅃㅆㅉ'.includes(s.l)) out += 'ッ';
      let v = s.v;
      if (v === 'ㅢ' && inside && s.l === 'ㅇ') v = 'ㅣ';
      out += syl(r, v) + (CODA[s.t] || '');
    });
    return out;
  }
  // 助詞・語尾の読み。host は語全体のカナ。その中で濁っていれば濁音で返す
  const VO = { カ: 'ガ', キ: 'ギ', ク: 'グ', ケ: 'ゲ', コ: 'ゴ', タ: 'ダ', テ: 'デ', ト: 'ド', チ: 'ジ', パ: 'バ', ピ: 'ビ', プ: 'ブ', ペ: 'ベ', ポ: 'ボ' };
  function part(f, host = '') {
    if (f === '의') return 'エ';
    const k = f.normalize('NFC').replace(/[-‐–~〜()（）]/g, '').split(/[\s/·]+/).filter(Boolean)
      .map(w => read(w).replace(/[ㄱ-ㅎ]/g, c => CODA[c] || CODA[END[c]] || c).replace(/^([ンㇺ])(.)/, (m, a, b) => a + (VO[b] || b))).join(' ');
    const v = VO[k[0]] ? VO[k[0]] + k.slice(1) : k;
    return !host.includes(k) && host.includes(v) ? v : k;
  }
  // AIが書いた発音 p から、使える読みだけを取り出す。言い直し（「○○ではなく○○」「○○→○○」）は最後の1つ、字数が語と合わなければ使わない
  const cnt = s => (s.match(/[가-힣]/g) || []).length;
  const say = (t, p) => String(p ?? '').normalize('NFC').split(/[^가-힣A-Za-z0-9'’-]+/).filter(s => cnt(s) && cnt(s) === cnt(t.normalize('NFC'))).at(-1) || t;
  return { read, part, say, has: s => /[가-힣]/.test(s) };
})();
if (typeof module !== 'undefined') module.exports = Kana;
