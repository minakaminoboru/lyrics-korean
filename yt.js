'use strict';
// YouTubeの動画と連動する部分と、曲の書き出し・取り込み。app.js より先に読み込む
const HOST = 'host' in document.documentElement.dataset; // 自分のサーバーに置いたYouTube版
const isYT = () => song?.src === 'yt';
const yt = { p: null, ok: false, st: -1, last: 0, at: 0, hold: 0, pend: null, raw: null };
const ytck = {
  now() {
    const n = performance.now(), run = yt.st === 1 ? Math.min(1.5, (n - yt.at) / 1000) * pref.rate : 0, guess = yt.last + run;
    if (!yt.ok || yt.pend != null) return guess;
    const v = yt.p.getCurrentTime() || 0;
    if (n < yt.hold && Math.abs(v - guess) > .8) return guess; // 移動の直後は古い位置が返ることがある
    if (v !== yt.raw) { yt.raw = v; yt.last = v; yt.at = n; return v; } // 位置は飛び飛びに更新されるので、間は時計で補う
    return guess;
  },
  playing: () => yt.st === 1,
  play() { if (!yt.ok) return; yt.p.playVideo(); clearTimeout(yt.tm); yt.tm = setTimeout(() => { if (isYT() && yt.st !== 1 && yt.st !== 3 && !yt.bad) (yt.p.getCurrentTime() > .5 && yt.st === -1) ? say('広告が流れています。終わると曲が始まり、歌詞も動きます。') : say('動画の中の再生ボタンを押してください。', song.need && !Number.isFinite(song.lead) ? 'align' : ''); }, 2500); },
  pause() { if (yt.ok) yt.p.pauseVideo(); },
  seek(t) { t = Math.max(0, t); yt.last = t; yt.at = performance.now(); yt.hold = yt.at + 1500; if (!yt.ok || yt.st === -1 || yt.st === 5) yt.pend = t; else yt.p.seekTo(t, true); },
  dur: () => (yt.ok && yt.p.getDuration()) || (song.lines.at(-1)?.t ?? 0) + (song.off || 0) + 6
};
const vidOf = s => (/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/.exec(s) || /^\s*([\w-]{11})\s*$/.exec(s) || [])[1] || '';
let ytP = null;
function ytState(e) {
  yt.at = performance.now(); yt.st = e.data; if (!isYT()) { if (e.data === 1) yt.p.pauseVideo(); return; }
  if (e.data === 1) {
    clearTimeout(yt.tm); if (yt.p.getPlaybackRate() !== pref.rate) yt.p.setPlaybackRate(pref.rate);
    const t = yt.pend; yt.pend = null; if (t > .5 && Math.abs(yt.p.getCurrentTime() - t) > 1) ytck.seek(t);
    if (/再生ボタン|広告が流れ|自動で合わせます/.test($('strip').textContent) && !autoAlign()) song.need && !fix ? askAlign() : hush();
    follow = true; stopped = false;
    if (timed() && !fix && pref.mode !== 'go') { const n = ck.now(); if (n < start(loopI) - .3 || n >= end(loopI)) loopI = Math.max(0, idxAt(n)); }
  }
  if (e.data === 0 && view === 'play' && !fix && timed() && pref.mode === 'rep') { ck.seek(start(loopI)); ck.play(); }
  view === 'sync' ? drawSync() : view === 'play' && drawBar();
}
function ytError(c) {
  yt.bad = true; clearTimeout(yt.tm); if (view === 'sync') $('sx').click();
  say(c === 101 || c === 150 ? 'この動画は、YouTube以外のページでは再生できない設定です。同じ曲の別の動画を選んでください。' : c === 100 ? 'この動画は見つかりません。削除されたか、非公開です。' : c === 153 ? 'YouTubeがこのページを確認できませんでした。サーバーに置いたページを https で開いてください。' : '動画を再生できませんでした。', 'vid');
}
function ytLoad(id) {
  yt.st = -1; yt.last = 0; yt.raw = null; yt.pend = null; yt.bad = false; clearTimeout(yt.tm);
  ytP ||= new Promise((ok, no) => { window.onYouTubeIframeAPIReady = ok; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytP = null; no(); }; document.head.append(s); });
  ytP.then(() => {
    if (!isYT() || song.vid !== id) return;
    if (yt.ok) return yt.p.cueVideoById(id);
    if (yt.p) return;
    yt.p = new YT.Player('ytp', { width: '100%', height: '100%', videoId: id, playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: {
      onReady() { yt.ok = true; yt.p.setPlaybackRate(pref.rate); if (isYT()) { if (song.vid !== id) yt.p.cueVideoById(song.vid); view === 'sync' ? drawSync() : drawBar(); } },
      onStateChange: ytState,
      onPlaybackRateChange(e) { if (isYT() && [.5, .75, 1].includes(e.data)) { yt.last = yt.p.getCurrentTime(); yt.at = performance.now(); pref.rate = e.data; drawBar(); } },
      onError: e => ytError(e.data)
    } });
  }, () => say('YouTubeを読み込めませんでした。通信を確認して、ページを開き直してください。'));
}
// 別の音源で合わせた時間を、この動画に合わせる：1行目の歌い出しで1回押す
// 曲が始まってすぐ歌う曲は1行目では間に合わないので、4秒より後の、前に出ていない行で合わせる
function alignAt() { const L = song.lines, b = song.lead ?? 9, k = l => l.x.replace(/\s/g, '').slice(0, 8), i = b >= 3 ? 0 : L.findIndex((l, i) => l.t - L[0].t + b >= 4 && !L.slice(0, i).some(x => k(x) === k(l))); return Math.max(0, i); }
function askAlign(why = '') { song.need = true; const i = alignAt(), x = song.lines[i].x; say(why + (i ? `動画を再生し、${i + 1}行目「${x.slice(0, 24)}${x.length > 24 ? '…' : ''}」の歌い出しで押してください。` : '動画を再生し、1行目の歌い出しで押してください。'), 'align'); }
// 録画で曲の何秒目かが分かっていて、動画の長さも曲と同じなら、押さなくても合わせられる
function autoAlign() {
  if (!song.need || fix || redo != null || !Number.isFinite(song.lead) || !(song.len > 20)) return false; const d = yt.ok && !yt.bad ? yt.p.getDuration() : 0; if (!(d > 0)) return false;
  if (Math.abs(d - song.len) > 1.5) { askAlign('曲と長さが違う動画なので、途中でずれることがあります（Official Audio がおすすめ）。'); return true; }
  song.off = r2(song.lead - song.lines[0].t); delete song.need; saveSong(); follow = true; tick(); drawBar(); say('歌詞の時間を自動で合わせました。ずれるときは押してください。', 'again'); return true;
}
// 押し間違えたら何度でもやり直せる。今の合わせ方は信用できないので、録画で分かっている歌い出しか、動画の頭まで戻す
let redo = null; // やり直す前のずらし幅（「やめる」で戻す）
function reAlign() {
  if (fix) fixEnd(); const k = alignAt(), L = song.lines; redo ??= song.off || 0; askAlign(); follow = true; setCur(k); center();
  ck.seek(Number.isFinite(song.lead) ? Math.max(0, song.lead + L[k].t - L[0].t - 6) : 0); ck.play(); drawBar();
}
function keepAlign() { if (redo == null) return; song.off = redo; redo = null; delete song.need; saveSong(); hush(); tick(); drawBar(); }
function shiftAll(d) { if (song.need) return; song.off = r2((song.off || 0) + d); saveSong(); follow = true; tick(); const t = `全部の行を0.3秒${d < 0 ? '早く' : '遅く'}しました。`; fix ? $('fixs').textContent = t : say(t, 'aligned'); }
function alignNow() {
  if (!ck.playing()) return ck.play();
  song.off = Math.round((ck.now() - .12 - song.lines[alignAt()].t) * 100) / 100; redo = null; delete song.need; saveSong(); follow = true; tick(); drawBar(); say('合わせました。押し間違えたら、やり直せます。', 'aligned');
}
function vidSheet() { sheet = 'vid'; $('dl').innerHTML = hd('動画を変える') + '<label for="xv">YouTubeのリンク<input id="xv" type="text" inputmode="url" autocomplete="off"></label><button class="main" data-a="setvid">この動画にする</button><p class="err" id="xe" hidden>YouTubeの動画のリンクを入れてください。</p>'; }
function setVid() { const v = vidOf($('xv').value); if (!v) { $('xe').hidden = false; return; } song.vid = v; if (timed()) song.need = true; saveSong(); dlg.close(); openSong(song.id); }

/* ---------- タイミングを直す：動画に合わせて押すたびに、その行の時間をすぐ保存する ---------- */
let fix = null; // n:次に押す行, h:1行もどす用の記録, t:前回見た位置
const r2 = n => Math.round(n * 100) / 100;
function fixOpen() { if (!timed()) return openSync(); hush(); stopped = false; fix = { n: cur, h: [], t: ck.now() }; $('fixs').textContent = '直したい行を押すと、その少し前から始まります。'; fixAt(cur); }
function fixEnd(msg) {
  if (!fix) return; fix = null; document.body.classList.remove('fixing'); $('stage').querySelector('.nx')?.classList.remove('nx');
  $('stage').children[cur]?.classList.add('on'); loopI = cur; drawBar(); if (msg) say(msg); else if (song.need) askAlign();
}
function fixAt(i) { fix.n = i; if (!song.need) { fix.t = Math.max(0, start(i) - 3); ck.seek(fix.t); } fixDraw(); }
function fixFrom(t) { fix.t = t; if (!song.need) fix.n = Math.min(song.lines.length - 1, idxAt(t) + 1); fixDraw(); }
function fixTick(t) { if (ck.playing()) { if (Math.abs(t - fix.t) > 1.5) fixFrom(t); fix.t = t; } }
function fixTap() {
  if (!ck.playing()) { ck.play(); return drawBar(); }
  const L = song.lines, i = fix.n, v = Math.max(0, ck.now() - .12);
  fix.h.push({ i, t: L.map(l => l.t), off: song.off || 0, need: song.need, lead: song.lead });
  if (song.need) { song.off = r2(v - L[i].t); delete song.need; hush(); } // 初めて合わせる動画は、全体をまとめて動かす
  else {
    L[i].t = r2(v - (song.off || 0));
    // 前後の行を追い越したら、その行だけを最小限ずらして順番を守る
    for (let j = i - 1; j >= 0 && L[j].t > L[j + 1].t - .1; j--) L[j].t = r2(L[j + 1].t - .1);
    for (let j = i + 1; j < L.length && L[j].t < L[j - 1].t + .1; j++) L[j].t = r2(L[j - 1].t + .1);
    const m = L[0].t; if (m < 0) { L.forEach(l => l.t = r2(l.t - m)); song.off = r2((song.off || 0) + m); if (song.lead != null) song.lead = r2(song.lead + m); }
  }
  saveSong().then(ok => { if (fix) $('fixs').textContent = ok ? `${i + 1}行目を保存しました（${mmss(v)}）` : '保存できませんでした'; });
  if (i + 1 >= L.length) { setCur(i); return fixEnd('最後の行まで直しました。'); }
  fix.n = i + 1; fixDraw();
}
function fixUndo() {
  const o = fix.h.pop(); if (!o) return fixAt(Math.max(0, fix.n - 1));
  song.lines.forEach((l, k) => l.t = o.t[k]); song.off = o.off; if (o.lead != null) song.lead = o.lead; if (o.need) song.need = true; saveSong(); $('fixs').textContent = `${o.i + 1}行目を元に戻しました。`; 
  if (o.need) ck.seek(Math.max(0, ck.now() - 5)); fixAt(o.i);
}
function fixDraw() {
  const k = $('stage').children, i = Math.max(0, fix.n - 1); follow = true; setCur(i); center(); loopI = i;
  $('stage').querySelector('.nx')?.classList.remove('nx'); k[fix.n].classList.add('nx'); k[i].classList.toggle('on', fix.n > 0); drawBar();
}
function fixBar(can) {
  if (!$('fixp')) return; $('toFix').hidden = !can || song.demo || !!fix; $('fixp').hidden = !fix; document.body.classList.toggle('fixing', !!fix); if (!fix) return;
  const p = ck.playing(); $('fixb').innerHTML = `<small>${p ? 'この行を歌い出した瞬間に押す' : '押すと動画が流れます。次の行は'}（${fix.n + 1}/${song.lines.length}）</small><b class="ko">${esc(song.lines[fix.n].x)}</b>`;
  $('fixall').hidden = !!song.need; $('fixpp').textContent = p ? '一時停止' : '再生'; $('fixr').textContent = `速度 ${pref.rate}×`;
}

/* ---------- 書き出しと取り込み ---------- */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
// 展開後が8MBを超えたら打ち切る（小さく見せかけた巨大データへの備え）
async function inflate(u) {
  const r = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), a = []; let n = 0;
  for (; ;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > 8e6) { r.cancel().catch(() => { }); throw new Error('none'); } a.push(value); }
  return new Uint8Array(await new Blob(a).arrayBuffer());
}
async function pack(id) {
  const s = mem['s-' + id], a = loadAn(id), o = { id, ...(isTV(s) ? { kind: 'tv' } : {}), title: s.title, artist: s.artist, vid: s.need ? '' : s.vid || '', lines: s.lines.map(l => ({ x: l.x, t: l.t == null ? null : Math.round((l.t + (s.off || 0)) * 100) / 100, ...(l.r ? { r: 1 } : {}) })), an: [...new Set(s.lines.map(l => l.x))].map(x => a[x]).filter(Boolean) };
  const u = new TextEncoder().encode(JSON.stringify(o));
  return self.CompressionStream ? 'KASHI1:' + b64(await pipe(u, new CompressionStream('deflate-raw'))) : 'KASHI0:' + b64(u);
}
async function unpack(t) {
  if (t.length > 2e6) throw new Error('none'); // 大きすぎるデータは開かない
  const m = /KASHI([01]):([A-Za-z0-9+/=\s]+)/.exec(t); if (!m) throw new Error('none');
  let u = Uint8Array.from(atob(m[2].replace(/\s/g, '')), c => c.charCodeAt(0)); if (m[1] === '1') u = await inflate(u);
  const o = JSON.parse(new TextDecoder().decode(u)); if (!Array.isArray(o.lines) || !o.lines.length) throw new Error('none'); return o;
}
// まとめて書き出した文字を曲ごとに分ける。読めない曲は飛ばす
async function unpackAll(t) {
  if (t.length > 2e6) throw new Error('none'); const L = [], seen = new Set();
  for (const m of (t.match(/KASHI[01]:[A-Za-z0-9+/=\s]+/g) || []).slice(0, 100)) { const o = await unpack(m).catch(() => null); if (o && !seen.has(o.id)) { seen.add(o.id); L.push(o); } }
  if (!L.length) throw new Error('none'); return L;
}
async function exportSong(id, b) {
  const text = pack(id); let ok = false;
  try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then(t => new Blob([t], { type: 'text/plain' })) })]); ok = true; } catch { try { await navigator.clipboard.writeText(await text); ok = true; } catch { } }
  if (ok) { b.textContent = 'コピー済み'; setTimeout(() => { if (b.isConnected) b.textContent = '書き出す'; }, 2500); return; }
  sheet = 'exp'; $('dl').innerHTML = hd('曲を書き出す') + '<p>下の文字を全部選んでコピーし、YouTube版のページに貼ってください。</p><textarea id="xt" readonly></textarea>'; $('xt').value = await text; dlg.showModal(); $('xt').select();
}
function hostBoot() {
  const m = $('im'), err = t => { m.hidden = !t; m.textContent = t; }, S = (v, n) => String(v ?? '').slice(0, n), A = v => Array.isArray(v) ? v : [];
  $('ib').onclick = async () => { try { $('it').value = await navigator.clipboard.readText(); $('it').dispatchEvent(new Event('input')); } catch { err('下の欄を長押しして「ペースト」を選んでください。'); } };
  $('fromb').onclick = () => { $('add').click(); $('ib').click(); };
  // 題名と投稿主はYouTubeの公開情報で確かめる（Claudeの読み取りは違うことがある）。送るのは動画の番号だけ
  const seen = {}, about = v => seen[v] ||= (async () => {
    try {
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v), { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000) });
      if (r.status === 401 || r.status === 403) return { ng: true, msg: 'YouTubeの外では再生できない動画です' }; if (r.status === 400 || r.status === 404) return { ng: true, msg: '削除されたか、非公開の動画です' }; if (!r.ok) throw 0;
      const d = await r.json(); return { t: S(d.title, 160), msg: '投稿主：' + (S(d.author_name, 80) || '不明') };
    } catch { delete seen[v]; return { msg: '投稿主を確認できませんでした' }; }
  })();
  // Claude版が見つけた動画の候補。押すとリンクの欄に入る
  const drawCand = a => {
    const L = a.map(c => ({ v: vidOf(S(c?.v, 11)), t: S(c?.t, 160), c: S(c?.c, 80) })).filter(c => c.v && c.t).slice(0, 8), box = $('ivl'); box.textContent = '';
    $('iv').hidden = !L.length; $('iy').textContent = L.length ? 'ほかの動画をYouTubeで探す' : 'YouTubeでこの曲を探す';
    L.forEach(c => { const e = document.createElement('button'), g = document.createElement('img'), w = document.createElement('div'), t = document.createElement('b'), n = document.createElement('span'); e.type = 'button'; e.dataset.v = c.v;
      g.alt = ''; g.width = 128; g.height = 72; g.referrerPolicy = 'no-referrer'; g.onerror = () => { g.style.visibility = 'hidden'; }; g.src = `https://i.ytimg.com/vi/${c.v}/mqdefault.jpg`;
      t.textContent = c.t; n.textContent = '投稿主を確認しています'; w.append(t, n); e.append(g, w); about(c.v).then(d => { if (d.t) t.textContent = d.t; n.textContent = d.msg; if (d.ng) { e.disabled = true; if (vidOf($('iu').value) === c.v) { $('iu').value = ''; mark(); } } }); e.onclick = () => { $('iu').value = 'https://youtu.be/' + c.v; err(''); mark(); }; box.append(e); }); mark();
  };
  const mark = () => { const v = vidOf($('iu').value); for (const e of $('ivl').children) e.setAttribute('aria-pressed', String(e.dataset.v === v)); };
  $('iu').addEventListener('input', mark);
  const idOf = o => S(o.id, 40).replace(/\W/g, '');
  // まとめて貼ったとき：曲ごとに、外でも再生できる最初の動画を選ぶ。もう入っている曲には触らない
  let bulk = null;
  const single = on => { $('iul').hidden = !on; $('ia').hidden = on; $('igo').textContent = on ? 'この曲を追加する' : '追加する'; $('igo').disabled = !on; if (on) bulk = null; };
  const drawBulk = async L => {
    const my = bulk = L.map(o => ({ o, id: idOf(o), vid: '' })); single(false); const box = $('ia'); box.textContent = '';
    await Promise.all(my.map(async r => {
      const e = document.createElement('div'), t = document.createElement('b'), n = document.createElement('span'); t.textContent = [S(r.o.title, 120), S(r.o.artist, 120)].filter(Boolean).join('／'); e.append(t, n); box.append(e);
      if (!r.id || mem['s-' + r.id]) { r.skip = true; n.textContent = 'もう入っています（そのまま残します）'; return; }
      n.textContent = '動画を確認しています';
      for (const v of [...new Set([r.o.vid, ...A(r.o.cand).map(c => c?.v)].map(v => vidOf(S(v, 11))).filter(Boolean))].slice(0, 6)) { const d = await about(v); if (d.ng) continue; r.vid = v; n.textContent = `動画：${d.t || '題名を確認できませんでした'}（${d.msg}）`; return; }
      n.textContent = '使える動画がないため、この曲は入りません。1曲ずつ書き出して入れてください。';
    }));
    if (bulk !== my) return; const k = my.filter(r => r.vid).length; $('igo').disabled = !k; $('igo').textContent = k ? `${k}曲を追加する` : '新しく追加する曲はありません';
  };
  $('it').oninput = async () => {
    single(true); $('iw').hidden = $('iy').hidden = $('iv').hidden = true; if (!$('it').value.trim()) return err('');
    try {
      const L = await unpackAll($('it').value), o = L[0]; err(''); if (L.length > 1) { $('iw').hidden = false; $('iw').textContent = `${L.length}曲を読み込めました。`; return drawBulk(L); }
      $('iw').hidden = $('iy').hidden = false;
      $('iw').textContent = `読み込めました：${o.title}${o.artist ? '／' + o.artist : ''}（${o.kind === 'tv' ? '番組、' : ''}${o.lines.length}行${A(o.an).length ? '' : '、単語は未解析'}）`;
      $('iy').href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent([o.artist, o.title, 'Official Audio'].filter(Boolean).join(' ')); drawCand(A(o.cand)); if (o.vid && !$('iu').value) $('iu').value = 'https://youtu.be/' + o.vid; mark();
      $('igo').textContent = o.kind === 'tv' ? 'この番組を追加する' : 'この曲を追加する'; if (o.kind === 'tv') { $('iy').hidden = true; const v = vidOf(S(o.vid, 11)); if (v) about(v).then(d => { if (d.ng && vidOf($('iu').value) === v) err(d.msg + '。同じ番組の別の動画を使ってください。'); }); }
    } catch { err('曲のデータとして読めません。Claude版の曲一覧で「書き出す」を押してから、もう一度貼ってください。'); }
  };
  $('imp').onsubmit = async e => {
    e.preventDefault();
    if (bulk) {
      const L = bulk.filter(r => r.vid && !r.skip); if (!L.length) return; let n = 0; $('igo').disabled = true;
      for (const r of L) if (!await addSong(r.o, r.vid, r.id)) n++;
      $('imp').reset(); $('it').oninput(); drawLib(); show('lib'); return say(`${n}曲を追加しました。` + (n < L.length ? `${L.length - n}曲は保存できませんでした。使わない曲を削除してください。` : '') + '違う動画のときは、曲を開いて「表示」の「動画を変える」で直せます。');
    }
    let o; try { o = await unpack($('it').value); } catch { return err('先に、Claudeで作った曲を貼り付けてください。'); }
    const vid = vidOf($('iu').value); if (!vid) return err($('iv').hidden ? 'YouTubeの動画のリンクを入れてください。' : '動画を1つ選んでください。');
    const id = idOf(o) || Date.now().toString(36), ng = await addSong(o, vid, id); if (ng) return err(ng);
    $('imp').reset(); $('iw').hidden = $('iy').hidden = $('iv').hidden = true; err(''); await openSong(id); if (!timed()) openSync();
  };
  // 保存できたら空、できなければ理由を返す
  const addSong = async (o, vid, id) => {
    const old = mem['s-' + id], tv = o.kind === 'tv', lines = o.lines.slice(0, tv ? 5000 : 400).map(l => ({ x: S(l?.x, 400), t: Number.isFinite(l?.t) ? l.t : null, ...(tv && l?.r ? { r: 1 } : {}) })).filter(l => l.x); if (!lines.length) return '歌詞が入っていません。';
    if (tv && lines.some(l => l.t == null)) return '番組の時間が入っていません。';
    const s = { type: 's', ...(tv ? { kind: 'tv' } : {}), id, title: S(o.title, 120) || (tv ? '無題の番組' : '無題の曲'), artist: S(o.artist, 120), src: 'yt', vid, off: 0, at: Date.now(), lines }; if (Number.isFinite(o.lead) && Math.abs(o.lead) < 300 && o.len > 20 && o.len < 1200) { s.lead = o.lead; s.len = o.len; }
    // 同じ曲を入れ直したときは、この動画に合わせた時間を残す
    if (old && old.vid === vid && (s.lead == null || old.lead != null) && old.lines.length === lines.length && old.lines.every((l, i) => l.x === lines[i].x && l.t != null)) { s.lines = old.lines; s.off = old.off || 0; if (old.need) s.need = true; }
    else if (tv && old?.vid === vid) s.off = old.off || 0; // 続きを解析して入れ直しても、この端末で直したずれは残す
    else if (lines.every(l => l.t != null) && o.vid !== vid) s.need = true;
    const an = A(o.an).filter(a => a && Array.isArray(a.w)).map(a => ({ x: S(a.x, 400), ja: S(a.ja, 300), g: A(a.g).map(g => ({ f: S(g.f, 40), m: S(g.m, 60) })), w: a.w.map(w => w && { m: S(w.m, 60), b: S(w.b, 40), bm: S(w.bm, 60), n: S(w.n, 90), p: S(w.p, 40), e: A(w.e).map(x => ({ f: S(x.f, 24), m: S(x.m, 40) })) }) }));
    Object.keys(mem).filter(k => mem[k].type === 'a' && mem[k].song === id).forEach(k => delete mem[k]); mem['a-' + id] = { type: 'a', song: id, items: an };
    try { await store.put('s-' + id, s); } catch { delete mem['s-' + id]; delete mem['a-' + id]; return '保存できませんでした。使わない曲を削除してください。'; }
    return '';
  };
  $('fixre').onclick = reAlign; $('fixm').onclick = () => shiftAll(-.3); $('fixq').onclick = () => shiftAll(.3);
  $('toFix').onclick = fixOpen; $('fixe').onclick = () => fixEnd('直した時間は保存してあります。'); $('fixu').onclick = fixUndo;
  $('fixb').addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); fixTap(); }); $('fixb').onclick = e => { if (e.detail === 0) fixTap(); };
  $('fixpp').onclick = () => { ck.playing() ? ck.pause() : ck.play(); drawBar(); }; $('fixr').onclick = () => $('rate').click();
  // 動画の高さ：下の帯を上下に動かす。YouTubeの決まりで200pxより小さくしない
  const g = $('grip'), box = $('ytbox'), top = () => Math.max(200, innerHeight - (innerWidth < 820 ? 400 : 340));
  const fit = () => { box.style.height = pref.vh ? Math.min(top(), Math.max(200, pref.vh)) + 'px' : ''; };
  const setH = h => { pref.vh = h && Math.round(Math.min(top(), Math.max(200, h))); fit(); if (view === 'play') center(); };
  const keep = () => ls.set('kp-pref', pref); let from = null;
  g.onpointerdown = e => { if (e.button) return; e.preventDefault(); from = { y: e.clientY, h: box.offsetHeight }; g.setPointerCapture(e.pointerId); document.body.classList.add('drag'); };
  g.onpointermove = e => { if (!from || Math.abs(e.clientY - from.y) <= 2) return; const h = from.h + e.clientY - from.y; setH(h); if (h < 185 && !from.told && innerWidth < 820) { from.told = true; say('動画はYouTubeの決まりで、これ以上小さくできません。歌詞の下のつまみを下げると、歌詞が広がります。'); } };
  g.onpointerup = g.onpointercancel = () => { if (!from) return; from = null; document.body.classList.remove('drag'); keep(); };
  g.ondblclick = () => { setH(0); keep(); };
  g.onkeydown = e => { const k = { ArrowUp: -20, ArrowDown: 20 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); setH(box.offsetHeight + k); keep(); };
  addEventListener('resize', fit); fit();
  // 歌詞と単語欄の境目。いちばん下まで動かすと、単語欄をたたんで歌詞だけにする
  const g2 = $('grip2'), pl = $('play').style, split = () => { const p = pref.sp; document.body.classList.toggle('fold', p > 99); if (p) { pl.setProperty('--sp', p + 'fr'); pl.setProperty('--pp', 100 - p + 'fr'); } else { pl.removeProperty('--sp'); pl.removeProperty('--pp'); } };
  const share = () => { const a = $('stagebox').offsetHeight; return [a, a + $('parts').offsetHeight]; }, setS = p => { p = Math.round(p); pref.sp = p && (p > 93 ? 99.9 : Math.max(25, p)); split(); center(false); }; let at = null;
  g2.onpointerdown = e => { if (e.button) return; e.preventDefault(); const [h, all] = share(); at = { y: e.clientY, h, all }; g2.setPointerCapture(e.pointerId); document.body.classList.add('drag'); };
  g2.onpointermove = e => { if (at && Math.abs(e.clientY - at.y) > 2) setS((at.h + e.clientY - at.y) / at.all * 100); };
  g2.onpointerup = g2.onpointercancel = () => { if (!at) return; at = null; document.body.classList.remove('drag'); keep(); };
  g2.ondblclick = () => { setS(0); keep(); };
  g2.onkeydown = e => { const k = { ArrowUp: -20, ArrowDown: 20 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); const [h, all] = share(); setS((h + k) / all * 100); keep(); };
  split();
  $('mode2').onclick = () => { const o = ['go', 'rep', 'stop']; $('mode').querySelector(`[data-m=${o[(o.indexOf(pref.mode) + 1) % 3]}]`).click(); };
  navigator.storage?.persist?.().catch(() => { });
}

/* ---------- 新しい版 ----------
   ホーム画面のアイコンから開くと、前の画面が残ったままになる。開いたときと戻ってきたときに now.js の番号を見て、違えば読み直す（曲は端末に残る） */
addEventListener('DOMContentLoaded', () => {
  const mine = document.querySelector('meta[name=build]').content, SS = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };
  let last = 0;
  const renew = () => { SS.set('renewed', window.NOW); location.replace('./?v=' + window.NOW); };
  const look = () => {
    if (!mine || Date.now() - last < 5000) return; last = Date.now();
    const s = document.createElement('script'); s.src = 'now.js?t=' + last; s.onerror = () => s.remove();
    s.onload = () => { s.remove(); if (!/^\w{8}$/.test(window.NOW) || window.NOW === mine) return; $('newv').hidden = false; if (view === 'lib' && !document.querySelector('dialog[open]') && SS.get('renewed') !== window.NOW) renew(); };
    document.head.append(s);
  };
  $('newv').onclick = renew;
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && look()); addEventListener('pageshow', e => e.persisted && look());
  addEventListener('load', () => { if (SS.get('renewed') === mine) { SS.set('renewed', ''); say('新しい版に更新しました（' + $('upd').textContent + '）。'); } look(); });
});
