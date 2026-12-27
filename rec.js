// Claude版のボタンとパソコンの道具をつなぐ中継ページ。#の後ろの「国-曲番号」か「clip」（コピーしてあるリンクを使う）だけを受け取る。開いたらすぐ道具を呼び、動かないときはボタンを押してもらう
const m = /^#([a-z]{2}-\d{5,12}|clip)$/.exec(location.hash), $ = i => document.getElementById(i);
if (m) { $('go').href = 'kashirec:' + m[1]; $('ok').hidden = $('st').hidden = $('nt').hidden = false; addEventListener('load', () => setTimeout(() => { location.href = $('go').href; }, 300)); } else $('ng').hidden = false;
