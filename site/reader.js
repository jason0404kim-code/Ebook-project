(function () {
  var B = window.BOOK;
  var SRC = B.pages;          // 원고 단위의 쪽 (작품 1편 = 1개)
  var V = [];                 // 실제로 보여 주는 쪽 (작품이 2장 이상으로 나뉠 수 있음)
  var $ = function (s) { return document.querySelector(s); };
  var book = $('#book'), fit = $('#fit'), stage = $('#stage'), L = $('#L'), R = $('#R');
  var zoom = $('#zoom'), zin = $('#zoom-in');
  var root = document.documentElement;

  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- 화면 글자 ---------- */
  var UI = {
    ko: { back: '‹ 소개', one: '한 쪽', two: '두 쪽', gDesign: '테마', gLang: '언어', gMode: '보기', gJump: '바로가기', hideBars: '▴ 숨기기', showBars: '☰ 메뉴', prev: '‹ 이전', next: '다음 ›', close: '닫기 ✕',
      hint: '쪽을 누르면 크게 보기 · 옆으로 밀면 넘기기', cover: '표지', contents: '차례', cont: '이어서',
      book: '가지에 맺힌 열매', sub: '2026 민도로 의료선교 작품집', end: '2026 민도로 의료선교 · 민도로 예원교회 · 라구나 예원교회',
      design: '시안', pending: '원본 파일이 커서 아직 싣지 못했습니다. 10MB 이하로 줄인 파일을 올려 주시면 이 자리에 넣겠습니다.', koOnly: '', essayKo: '', play: '영상 재생', vload: '영상을 불러오는 중입니다… (잠시만 기다려 주세요)', vtap: '▶ 버튼을 눌러 재생하세요', verr: '영상을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.' },
    en: { back: '‹ About', one: '1 page', two: '2 pages', gDesign: 'Theme', gLang: 'Language', gMode: 'View', gJump: 'Go to', hideBars: '▴ Hide', showBars: '☰ Menu', prev: '‹ Prev', next: 'Next ›', close: 'Close ✕',
      hint: 'Tap a page to enlarge · swipe to turn', cover: 'Cover', contents: 'Contents', cont: 'continued',
      book: 'The Fruit on the Branches', sub: '2026 Mindoro Medical Mission · Works of the Next Generation',
      end: '2026 Mindoro Medical Mission · Mindoro Yewon Church · Laguna Yewon Church',
      trTl: 'Translated from Tagalog', transcribed: 'Transcribed from handwriting', design: 'Design',
      trKo: 'Translated from Korean', koOnly: 'Tap the page to read this team record in English.', essayKo: 'Translated from Korean', pending: 'This work is coming soon.', play: 'Play video', vload: 'Loading the video… please wait', vtap: 'Tap ▶ to play', verr: 'The video could not be loaded. Please check your connection.',
      msg: 'Message', verseRef: 'John 15:5', transTitle: 'English translation' },
    tl: { back: '‹ Tungkol', one: '1 pahina', two: '2 pahina', gDesign: 'Tema', gLang: 'Wika', gMode: 'Tingnan', gJump: 'Pumunta sa', hideBars: '▴ Itago', showBars: '☰ Menu', prev: '‹ Bumalik', next: 'Susunod ›', close: 'Isara ✕',
      hint: 'Pindutin ang pahina para lumaki · i-swipe para lumipat', cover: 'Pabalat', contents: 'Nilalaman', cont: 'karugtong',
      book: 'Ang Bunga sa mga Sanga', sub: '2026 Mindoro Medical Mission · Mga Gawa ng Next Generation',
      end: '2026 Mindoro Medical Mission · Mindoro Yewon Church · Laguna Yewon Church',
      trEn: 'Isinalin mula sa Ingles', trTl: '', transcribed: 'Kinopya mula sa sulat-kamay', design: 'Disenyo',
      trKo: 'Isinalin mula sa Koreano', koOnly: 'Pindutin ang pahina para mabasa ang talang ito sa Tagalog.', essayKo: 'Isinalin mula sa Koreano', pending: 'Malapit nang idagdag ang gawang ito.', play: 'I-play ang video', vload: 'Nilo-load ang video… sandali lang', vtap: 'Pindutin ang ▶ para i-play', verr: 'Hindi ma-load ang video. Pakisuri ang koneksyon.',
      msg: 'Mensahe', verseRef: 'Juan 15:5', transTitle: 'Salin sa Tagalog' }
  };
  var lang = 'ko';
  function ui(k) {
    if (lang === 'tl' && k in UI.tl) return UI.tl[k];
    return UI[lang === 'ko' ? 'ko' : 'en'][k] || '';
  }
  function tx(o) { if (!o) return ''; if (lang === 'ko') return o.ko; if (lang === 'tl') return o.tl || o.en || o.ko; return o.en || o.ko; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  var VERSE_KO = '나는 포도나무요 너희는 가지라.<br>그가 내 안에, 내가 그 안에 거하면<br>사람이 열매를 많이 맺나니<br>나를 떠나서는 너희가 아무 것도 할 수 없음이라.';
  var VERSE_EN = 'I am the vine; you are the branches.<br>If you remain in me and I in you,<br>you will bear much fruit;<br>apart from me you can do nothing.';
  var VERSE_TL = 'Ako ang puno ng ubas, kayo ang mga sanga.<br>Ang nananatili sa akin at ako sa kanya<br>ay mamumunga nang sagana,<br>sapagkat hindi kayo makagagawa ng anuman<br>kung kayo\'y hiwalay sa akin.';

  /* ---------- 작품 쪽의 조각들 ---------- */
  function workParts(p, artH) {
    var imgs = lang === 'ko' ? p.img.ko : (lang === 'tl' && p.img.tl) || p.img.orig;
    var text, note = '';
    if (lang === 'ko') text = p.text.ko;
    else if (lang === 'en') {
      text = p.text.en;
      if (p.orig === 'tl') note = ui('trTl') + (p.transcribed ? ' · ' + UI.en.transcribed : '');
      if (p.orig === 'ko') note = ui('trKo');
    } else {
      text = p.text.tl || p.text.orig;
      if (p.orig === 'en') note = ui('trEn'); else if (p.orig === 'ko') note = ui('trKo'); else if (p.transcribed) note = ui('transcribed');
    }
    var n = imgs.length;
    var land = (n === 2 || n === 3) && imgs.every(function (im) { return im.w > im.h; });
    var cls = 'art' + (n > 1 ? ' many n' + n : '') + (land ? ' stack' : '');
    // 그림 칸 크기를 숫자로 미리 정해 둡니다. 그림이 다 내려받아지기 전에도 쪽 나누기가 같도록.
    var CW = 340, GAP = 6;
    var maxW = n === 1 || land ? CW : (CW - GAP) / 2;
    var maxH = artH ? (land ? (artH - GAP * (n - 1)) / n : n === 4 ? (artH - GAP) / 2 : artH) : 0;
    var art = '<div class="' + cls + '" style="--n:' + n + '">' + imgs.map(function (im) {
      var size = '';
      if (artH) {
        var k = Math.min(maxW / im.w, maxH / im.h);
        size = 'width:' + Math.floor(im.w * k) + 'px;height:' + Math.floor(im.h * k) + 'px;';
        if (n === 4) size = 'width:' + Math.floor(maxW) + 'px;height:' + Math.floor(maxH) + 'px;object-fit:cover;';
      }
      if (MEASURE && size) return '<span class="img-ph" style="display:block;flex:none;' + size + '"></span>';
      return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" width="' + im.w + '" height="' + im.h +
        '" style="aspect-ratio:' + im.w + '/' + im.h + ';' + size + '" decoding="async" draggable="false">';
    }).join('') + '</div>';
    var head = '<header class="work-head"><h3>' + esc(tx(p.title)) + '</h3>' +
      '<p class="byline"><b>' + esc(tx(p.name)) + '</b>' + esc(tx(p.role)) + '</p>' +
      (note ? '<p class="lang-note">' + esc(note) + '</p>' : '') + '</header>';
    return { head: head, art: art, text: text };
  }

  /* ---------- 쪽 그리기 ---------- */
  function vIndexOf(id) { for (var i = 0; i < V.length; i++) if (V[i].p.id === id) return i; return -1; }

  function tocHtml(n) {
    var items = [], inPart3 = false;
    var list = [];
    SRC.forEach(function (p) { if (p.k !== 'work') { list.push(p); if (p.k === 'part') ORDER.forEach(function (w) { if (w.part === p.n) list.push(w); }); } });
    list.forEach(function (p) {
      if (p.k === 'part' && p.n === 3) inPart3 = true;
      if ((n === 1) === inPart3) return;
      var vi = vIndexOf(p.id);
      if (p.k === 'text' && p.title.ko) items.push('<li class="head"><a href="#' + p.id + '" data-go="' + vi + '"><span>' + esc(tx(p.title)) + '</span><span class="pn">' + vi + '</span></a></li>');
      if (p.k === 'part') items.push('<li class="head"><a href="#' + p.id + '" data-go="' + vi + '"><span>' + esc(tx(p.no)) + ' · ' + esc(tx(p.title)) + '</span><span class="pn">' + vi + '</span></a></li>');
      if (p.k === 'work') items.push('<li class="sub"><a href="#' + p.id + '" data-go="' + vi + '"><span>' + esc(tx(p.title)) + '</span><span class="pn">' + vi + '</span></a></li>');
    });
    return (n === 1 ? '<h2>' + esc(ui('contents')) + '</h2>' : '') + '<ol class="toc-list">' + items.join('') + '</ol>';
  }

  // item: { p: 원고 쪽, part: 'full' | 'art' | 'text', html, fs, art }
  function itemHtml(item, folioNo) {
    var p = item.p;
    var folio = folioNo > 0 && p.k !== 'end' ? '<span class="folio">' + folioNo + '</span>' : '';
    switch (p.k) {
      case 'cover':
        return '<div class="page pg-cover"><img src="images/cover-' + (root.dataset.design || 'a') + '.jpg" alt="표지: I am the vine, you are the branches. 나는 포도나무요, 너희는 가지라 (요15장 5절). 2026.9.24-28 예원 민도로 의료선교" draggable="false"></div>';
      case 'title':
        return '<div class="page title"><div class="title-mark" aria-hidden="true"></div><p class="kicker">' + esc(ui('sub')) + '</p><h1>' + esc(ui('book')) + '</h1>' +
          '<blockquote><p>' + (lang === 'ko' ? VERSE_KO : lang === 'tl' ? VERSE_TL : VERSE_EN) + '</p><cite>' + (lang === 'ko' ? '요한복음 15장 5절' : ui('verseRef')) + '</cite></blockquote>' +
          '<p class="title-foot">' + esc(ui('end')) + '</p>' + folio + '</div>';
      case 'mission':
        var m = p.data;
        return '<div class="page mission"><div class="fitbox"><p class="kicker">' + esc(tx(m.kicker)) + '</p><h2>' + esc(tx(m.title)) + '</h2>' +
          '<div class="facts">' + m.facts.map(function (f) {
            return '<div class="fact"><span class="fact-label">' + esc(tx(f.label)) + '</span><b>' + esc(tx(f.value)) + '</b><span class="fact-note">' + esc(tx(f.note)) + '</span></div>';
          }).join('') + '</div>' +
          '<ol class="days">' + m.days.map(function (d) {
            return '<li><span class="day-date"><b>' + esc(d.date) + '</b>' + esc(tx(d.dow)) + '</span><span class="day-body"><b>' + esc(tx(d.title)) + '</b>' + esc(tx(d.text)) + '</span></li>';
          }).join('') + '</ol></div>' + folio + '</div>';
      case 'messages':
        var g = p.data;
        return '<div class="page messages"><div class="fitbox"><p class="kicker">' + esc(tx(g.kicker)) + '</p><h2>' + esc(tx(g.title)) + '</h2><p class="lead">' + esc(tx(g.lead)) + '</p>' +
          '<ol class="msgs">' + g.items.map(function (it) {
            return '<li class="msg msg-' + it.no + '"><span class="msg-no" aria-hidden="true"><i></i></span><div><p class="msg-title"><span>' +
              (lang === 'ko' ? it.no + '강' : ui('msg') + ' ' + it.no) + '</span>' + esc(tx(it.title)) + '</p><p class="msg-verse">“' + esc(tx(it.verse)) + '” <span>' + esc(tx(it.ref)) + '</span></p><p class="msg-key">' + esc(tx(it.key)) + '</p></div></li>';
          }).join('') + '</ol></div>' + folio + '</div>';
      case 'toc':
        return '<div class="page toc">' + tocHtml(p.n) + folio + '</div>';
      case 'part':
        return '<div class="page part"><p class="kicker">' + esc(tx(p.no)) + '</p><h2>' + esc(tx(p.title)) + '</h2><p class="verse">' + esc(tx(p.verse)) + '</p>' + tx(p.html) + folio + '</div>';
      case 'text':
        return '<div class="page text">' + (p.title.ko ? '<h2>' + esc(tx(p.title)) + '</h2>' : '') + '<div class="flow">' + tx(p.html) + '</div>' + folio + '</div>';
      case 'chapter':
        return '<div class="page chapter-pg"><div class="grape" aria-hidden="true"></div><p class="kicker">' + esc(tx(p.no)) + '</p><h2>' + esc(tx(p.title)) + '</h2><p class="chapter-sub">' + esc(tx(p.sub)) + '</p>' + folio + '</div>';
      case 'doc':
        return '<div class="page doc doc-' + p.layout + '"><p class="doc-head"><b>' + esc(tx(p.title)) + '</b><span>' + esc(tx(p.by)) + (p.total > 1 ? ' · ' + p.n + '/' + p.total : '') + '</span></p>' +
          '<div class="doc-imgs">' + (p.imgs.ko ? (lang === 'ko' ? p.imgs.ko : p.imgs.orig) : p.imgs).map(function (im) { return '<img src="' + esc(im.src) + '" alt="' + esc(tx(p.title)) + ' ' + p.n + '" width="' + im.w + '" height="' + im.h + '" decoding="async" draggable="false">'; }).join('') + '</div>' +
          (lang !== 'ko' && p.n === 1 && !p.poster ? '<p class="lang-note">' + esc(ui('koOnly')) + '</p>' : '') + folio + '</div>';
      case 'pending':
        return '<div class="page pending"><p class="kicker">' + esc(tx(p.by)) + '</p><h3>' + esc(tx(p.title)) + '</h3><div class="pending-box"><p>' + esc(ui('pending')) + '</p><p class="pending-file">' + esc(p.file) + '</p></div>' + folio + '</div>';
      case 'essay':
        var est = 'font-size:' + (item.fs || ESSAY_FS) + 'px;';
        if (item.part === 'text') return '<div class="page essay text-only" style="' + est + '"><p class="kicker">' + esc(tx(p.title)) + ' · ' + esc(ui('cont')) + '</p><div class="work-text">' + item.html + '</div>' + folio + '</div>';
        return '<div class="page essay first" style="' + est + '"><header class="work-head"><h3>' + esc(tx(p.title)) + '</h3><p class="byline"><b>' + esc(tx(p.name)) + '</b>' + esc(tx(p.role)) + '</p>' +
          '<p class="lang-note"' + (lang === 'ko' ? ' style="visibility:hidden"' : '') + '>' + esc(ui('essayKo') || '·') + '</p></header><div class="work-text">' + (item.html || '') + '</div>' + folio + '</div>';
      case 'doctrans':
        return '<div class="page essay first doc-trans"><header class="work-head"><h3>' + esc(tx(p.title)) + '</h3><p class="byline"><b>' + esc(tx(p.by)) + '</b></p><p class="lang-note">' + esc(ui('transTitle')) + '</p></header><div class="work-text">' + tx(p.trans) + '</div></div>';
      case 'video':
        return '<div class="page video-pg"><header class="work-head"><h3>' + esc(tx(p.title)) + '</h3><p class="byline"><b>' + esc(tx(p.name)) + '</b>' + esc(tx(p.role)) + '</p></header>' +
          '<div class="video-box' + (p.w > p.h ? ' wide' : '') + '"><button type="button" class="vplay" data-play="' + esc(p.src) + '" data-poster="' + esc(p.poster) + '" data-w="' + p.w + '" data-h="' + p.h + '" aria-label="' + esc(ui('play')) + '"><img src="' + esc(p.poster) + '" alt="" width="' + p.w + '" height="' + p.h + '"><span class="vplay-btn" aria-hidden="true"></span></button></div>' +
          '<div class="work-text">' + tx(p.text) + '</div>' + folio + '</div>';
      case 'end':
        var e = p.data, el = lang;
        var pick = function (o) { return o[el] || o.en || o.ko; };
        return '<div class="page end"><div class="end-mark" aria-hidden="true"></div><p class="end-verse">' + pick(e.verse) + '</p><p class="end-ref">' + esc(pick(e.ref)) + '</p>' +
          '<p class="end-glory">' + esc(pick(e.glory)) + '</p><p class="end-credit">' + esc(tx(e.credit)) + '</p></div>';
      case 'work':
        if (item.part === 'fill') return '<div class="page fill"><div class="fill-mark" aria-hidden="true"></div>' + folio + '</div>';
        var w = workParts(p, item.part === 'text' ? 0 : (item.art || 260));
        var style = (item.fs ? 'font-size:' + item.fs + 'px;' : '') + (item.art ? '--art:' + item.art + 'px;' : '');
        if (item.part === 'artonly') return '<div class="page work art-first" style="' + style + '">' + w.head + w.art + folio + '</div>';
        if (item.part === 'first') return '<div class="page work first" style="' + style + '">' + w.head + w.art + '<div class="work-text">' + item.html + '</div>' + folio + '</div>';
        if (item.part === 'text') return '<div class="page work text-only" style="' + style + '"><p class="kicker">' + esc(tx(p.title)) + ' · ' + esc(ui('cont')) + '</p><div class="work-text">' + item.html + '</div>' + folio + '</div>';
        if (item.part === 'fill') return '<div class="page fill"><div class="fill-mark" aria-hidden="true"></div>' + folio + '</div>';
        return '<div class="page work" style="' + style + '">' + w.head + w.art + '<div class="work-text">' + w.text + '</div>' + folio + '</div>';
    }
    return '<div class="page blank"></div>';
  }

  /* ---------- 쪽 나누기 (보이지 않는 곳에서 재 봅니다) ---------- */
  var meas = document.createElement('div');
  meas.className = 'measure';
  meas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(meas);
  function over(pg) { return pg.scrollHeight > pg.clientHeight + 1; }

  // 한 장에 들어가려면 그림이 2/5(240px) 아래로 작아져야 하는 작품은 2장으로 나눕니다.
  // 2장일 때: 첫 장 = 제목 + 그림 + 글 앞부분, 둘째 장 = 글 나머지. 두 장의 글자 크기는 같고, 될 수 있는 한 크게.
  var FULL_STEPS = [[300, 13], [280, 12.5], [260, 12], [240, 11.5], [240, 11]];
  var FIRST_ART = [360, 320, 280, 240];

  function withLang(l, fn) { var o = lang; lang = l; try { return fn(); } finally { lang = o; } }

  function fitsFull(p) {
    for (var k = 0; k < FULL_STEPS.length; k++) {
      var it = { p: p, part: 'full', art: FULL_STEPS[k][0], fs: FULL_STEPS[k][1] };
      meas.innerHTML = itemHtml(it, 1);
      if (!over(meas.firstChild)) return it;
    }
    return null;
  }

  // 글을 문장 단위 조각으로. 문단 번호(pi)를 기억해 두었다가 다시 문단으로 묶습니다.
  function units(html) {
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    var out = [];
    Array.prototype.forEach.call(tmp.children, function (el, pi) {
      if (el.tagName !== 'P' || /<br/i.test(el.innerHTML)) { out.push({ pi: pi, html: el.outerHTML, whole: true }); return; }
      var parts = el.innerHTML.split(/(?<=[.!?。]["”’']?)\s+/);
      var ok = parts.every(function (x) { return (x.match(/</g) || []).length % 2 === 0; });
      if (!ok) parts = [el.innerHTML];
      parts.forEach(function (x) { if (x.trim()) out.push({ pi: pi, html: x }); });
    });
    return out;
  }
  function joinUnits(list) {
    var html = '', cur = -1, buf = [];
    function flush() { if (buf.length) html += '<p>' + buf.join(' ') + '</p>'; buf = []; }
    list.forEach(function (u) {
      if (u.whole) { flush(); cur = -1; html += u.html; return; }
      if (u.pi !== cur) { flush(); cur = u.pi; }
      buf.push(u.html);
    });
    flush();
    return html;
  }

  // 첫 장 = 제목 + 그림만(쪽에 들어가는 한 크게), 둘째 장 = 글 전부(글 사이 사진 포함). 글자는 들어가는 한 크게.
  function splitArtFirst(p) {
    var art = 240, fs = 6;
    for (var a = 640; a >= 240; a -= 10) {
      meas.innerHTML = itemHtml({ p: p, part: 'artonly', art: a }, 1);
      var pg = meas.firstChild, ar = pg.querySelector('.art').getBoundingClientRect(), pr = pg.getBoundingClientRect();
      if (!over(pg) && ar.bottom <= pr.bottom - parseFloat(getComputedStyle(pg).paddingBottom) - 6) { art = a; break; }
    }
    var html = workParts(p, 0).text;
    for (var f = 14; f >= 6; f -= 0.25) {
      meas.innerHTML = itemHtml({ p: p, part: 'text', fs: f, html: html }, 1);
      if (!over(meas.firstChild)) { fs = f; break; }
    }
    return [{ p: p, part: 'artonly', art: art }, { p: p, part: 'text', fs: fs, html: html }];
  }

  function splitWork(p) {
    if (p.layout === 'artFirst') return splitArtFirst(p);
    var U = units(workParts(p, 0).text);
    // 글자 크기 fs, 그림 높이 art로 2장이 되는지. 되면 첫 장에 넣을 조각 수를 돌려줍니다.
    function tryFit(fs, art) {
      var lo = 0, hi = U.length;
      while (lo < hi) {
        var mid = Math.ceil((lo + hi) / 2);
        meas.innerHTML = itemHtml({ p: p, part: 'first', art: art, fs: fs, html: joinUnits(U.slice(0, mid)) }, 1);
        if (over(meas.firstChild)) hi = mid - 1; else lo = mid;
      }
      meas.innerHTML = itemHtml({ p: p, part: 'first', art: art, fs: fs, html: joinUnits(U.slice(0, lo)) }, 1);
      if (over(meas.firstChild)) return -1;
      meas.innerHTML = itemHtml({ p: p, part: 'text', fs: fs, html: joinUnits(U.slice(lo)) }, 1);
      return over(meas.firstChild) ? -1 : lo;
    }
    // 1) 그림을 가장 작게(240px) 했을 때 들어가는 가장 큰 글자 크기를 찾고
    var minArt = FIRST_ART[FIRST_ART.length - 1];
    var lo = 0, hi = 30, found = -1, cut = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, k = tryFit(6 + mid * 0.25, minArt);
      if (k >= 0) { found = mid; cut = k; lo = mid + 1; } else hi = mid - 1;
    }
    var best = found >= 0 ? { f: found, art: minArt, cut: cut } : null;
    // 2) 그 글자 크기에서 그림을 가장 크게 할 수 있는 높이를 고릅니다.
    if (best) for (var a = 0; a < FIRST_ART.length - 1; a++) {
      var kk = tryFit(6 + best.f * 0.25, FIRST_ART[a]);
      if (kk >= 0) { best.art = FIRST_ART[a]; best.cut = kk; break; }
    }
    if (!best) return [{ p: p, part: 'first', art: 240, fs: 6, html: '' }, { p: p, part: 'text', fs: 6, html: joinUnits(U) }];
    var fs = 6 + best.f * 0.25;
    return [{ p: p, part: 'first', art: best.art, fs: fs, html: joinUnits(U.slice(0, best.cut)) },
            { p: p, part: 'text', fs: fs, html: joinUnits(U.slice(best.cut)) }];
  }

  // 긴 글: 13px 글자로 쪽을 채워 가며 나눕니다. (언어와 상관없이 한국어 원문이라 쪽이 같습니다)
  var ESSAY_FS = 13;
  // 한국어판(13px) 쪽 수에 맞춰, 다른 언어는 글자를 줄여 같은 쪽 수에 넣습니다.
  var essayCache = {};
  function paginateEssayEq(p) {
    var key = (root.dataset.design || 'a') + '|' + p.id;
    var N = essayCache[key] || (essayCache[key] = withLang('ko', function () { return paginateEssay(p, ESSAY_FS).length; }));
    if (lang === 'ko') return paginateEssay(p, ESSAY_FS);
    var out = null;
    for (var f = ESSAY_FS; f >= 8; f -= 0.25) {
      out = paginateEssay(p, f);
      if (out.length <= N) break;
    }
    // 글자를 줄였더니 쪽이 오히려 모자라면 마지막 쪽 뒤를 비워 둡니다(장식 쪽 아님).
    while (out.length < N) out.push({ p: p, part: 'text', fs: out[out.length - 1].fs, html: '' });
    return out;
  }
  function paginateEssay(p, FS) {
    FS = FS || ESSAY_FS;
    var U = units(tx(p.html)), out = [], cur = [], first = true;
    function make(list) { return { p: p, part: first ? 'first' : 'text', fs: FS, html: joinUnits(list) }; }
    function fits(list) { meas.innerHTML = itemHtml(make(list), 1); return !over(meas.firstChild); }
    U.forEach(function (u) {
      cur.push(u);
      if (!fits(cur) && cur.length > 1) {
        cur.pop();
        // 소제목이 쪽 끝에 홀로 남지 않게 다음 쪽으로 넘깁니다.
        var carry = [];
        while (cur.length > 1 && /^<h4/.test(cur[cur.length - 1].html)) carry.unshift(cur.pop());
        out.push(make(cur)); first = false;
        cur = carry.concat([u]);
      }
    });
    if (cur.length) out.push(make(cur));
    // 한 쪽에 다 들어가지 않는 덩어리가 있으면 그 쪽만 글자를 줄입니다.
    out.forEach(function (it) { meas.innerHTML = itemHtml(it, 1); while (over(meas.firstChild) && it.fs > 9) { it.fs -= 0.5; meas.innerHTML = itemHtml(it, 1); } });
    return out;
  }

  // 어떤 작품을 2장으로 할지는 세 언어 중 하나라도 2장이 필요하면 2장. (언어를 바꿔도 쪽이 같도록)
  var planCache = {}, fullCache = {};
  function splitPlan() {
    var key = root.dataset.design || 'a';
    if (planCache[key]) return planCache[key];
    var plan = {};
    SRC.forEach(function (p) {
      if (p.k !== 'work') return;
      var need = false;
      if (p.layout === 'artFirst') { plan[p.id] = true; return; }
      ['ko', 'en', 'tl'].forEach(function (l) {
        var it = withLang(l, function () { return fitsFull(p); });
        fullCache[key + '|' + l + '|' + p.id] = it;
        if (!it) need = true;
      });
      plan[p.id] = need;
    });
    return (planCache[key] = plan);
  }

  // 각 부 안에서 순서를 바꿔, 2장짜리 작품이 펼친 면(왼쪽 그림·오른쪽 글)에 오도록 합니다.
  // 1장짜리 작품으로 자리를 맞추고, 그래도 안 맞으면 빈 장식 쪽을 하나 넣습니다.
  function arrange(plan) {
    var seq = [], i = 0, fills = 0;
    while (i < SRC.length) {
      var p = SRC[i];
      if (p.k !== 'work') { seq.push({ p: p }); i++; continue; }
      var singles = [], doubles = [];
      while (i < SRC.length && SRC[i].k === 'work') { (plan[SRC[i].id] ? doubles : singles).push(SRC[i]); i++; }
      while (singles.length || doubles.length) {
        var left = seq.length % 2 === 1;
        if (left) {
          if (doubles.length) { seq.push({ p: doubles.shift(), two: true }); }
          else seq.push({ p: singles.shift() });
        } else {
          if (singles.length) seq.push({ p: singles.shift() });
          else { seq.push({ p: { k: 'work', id: 'fill-' + (++fills) }, fill: true }); }
        }
        if (seq[seq.length - 1].two) seq.push(null);
      }
    }
    return seq;
  }

  var ORDER = [];
  var vCache = {};
  var MEASURE = false;
  function paginate() {
    var key = (root.dataset.design || 'a') + '|' + lang;
    if (vCache[key]) { V = vCache[key].V; ORDER = vCache[key].ORDER; return; }
    MEASURE = true;
    var plan = splitPlan();
    var seq = arrange(plan);
    ORDER = [];
    V = [];
    seq.forEach(function (e) {
      if (!e) return;
      var p = e.p;
      if (e.fill) { V.push({ p: p, part: 'fill' }); return; }
      if (p.k === 'essay') { V = V.concat(paginateEssayEq(p)); return; }
      if (p.k !== 'work') { V.push({ p: p }); return; }
      ORDER.push(p);
      if (plan[p.id]) V = V.concat(splitWork(p));
      else V.push(fullCache[(root.dataset.design || 'a') + '|' + lang + '|' + p.id] || fitsFull(p) || { p: p, part: 'full', art: 240, fs: 11 });
    });
    meas.innerHTML = '';
    MEASURE = false;
    vCache[key] = { V: V, ORDER: ORDER };
  }

  // 작품이 아닌 쪽은 넘치면 글자를 줄입니다.
  function shrink(slot) {
    var pg = slot.querySelector('.page');
    if (!pg || pg.classList.contains('work') || pg.classList.contains('essay')) return;
    var box = pg.querySelector('.fitbox');
    if (box) {
      // 선교 이야기 쪽: 글자를 줄이는 대신 내용 전체를 같은 비율로 조금 줄여 한 쪽에 맞춥니다.
      box.style.transform = ''; box.style.width = ''; box.style.marginBottom = '';
      var cs = getComputedStyle(pg);
      var avail = pg.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var h = box.scrollHeight;
      if (h > avail) {
        var k = avail / h;
        box.style.transformOrigin = '0 0';
        box.style.transform = 'scale(' + k + ')';
        box.style.width = (100 / k) + '%';
        box.style.marginBottom = (avail - h) + 'px';
      }
      return;
    }
    var f = 14;
    pg.style.fontSize = '';
    while (over(pg) && f > 7) { f -= 0.25; pg.style.fontSize = f + 'px'; }
  }

  function fill(el, i) {
    el.innerHTML = i < 0 ? '' : (V[i] ? itemHtml(V[i], i) : '<div class="page blank"></div>');
    el.dataset.i = i;
    shrink(el);
  }

  /* ---------- 펼침 ---------- */
  var mode = 2, s = 0, busy = false;
  function count() { return mode === 1 ? V.length : Math.floor(V.length / 2) + 1; }
  function idx(k) {
    if (mode === 1) return [-1, k];
    if (!k) return [-1, 0];
    if (2 * k - 1 === V.length - 1) return [-1, 2 * k - 1];
    return [2 * k - 1, 2 * k];
  }
  function spreadOf(i) { return mode === 1 ? i : (i ? Math.floor((i + 1) / 2) : 0); }
  function curIndex() { var ab = idx(s); return ab[0] >= 0 ? ab[0] : ab[1]; }

  function layout() {
    var w = stage.clientWidth - 12, h = stage.clientHeight - 12;
    var single = mode === 1 || idx(s)[0] < 0;
    var bw = single ? 400 : 800;
    var k = Math.max(0.1, Math.min(w / bw, h / 600));
    fit.style.width = bw * k + 'px';
    fit.style.height = 600 * k + 'px';
    book.style.transform = 'scale(' + k + ') translateX(' + (single ? -400 : 0) + 'px)';
    L.style.visibility = single ? 'hidden' : '';
  }

  var jumpBtns = [];
  function status() {
    var ab = idx(s), last = V.length - 1;
    $('#num').textContent = s === 0 ? ui('cover') : (ab[0] < 0 ? ab[1] : ab[0] + '–' + ab[1]) + ' / ' + last;
    $('#prev').disabled = s === 0;
    $('#next').disabled = s === count() - 1;
    var ci = curIndex();
    if (V[ci]) save('book-page', currentId());
    var here = Math.max(ab[0], ab[1]), active = null;
    jumpBtns.forEach(function (b) { if (+b.dataset.i <= here) active = b; });
    jumpBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === active)); });
    // 장 안에 있으면 그 장의 부·섹션 바로가기를 아래 줄에 보여 줍니다.
    var subs = active && active._subs;
    subBar.hidden = !(subs && subs.length);
    if (subs && subs.length) {
      if (subBar._owner !== active) { subBar.innerHTML = ''; subs.forEach(function (c) { subBar.appendChild(c); }); subBar._owner = active; }
      var sa = null;
      subs.forEach(function (c) { if (+c.dataset.i <= here) sa = c; });
      subs.forEach(function (c) { c.setAttribute('aria-pressed', String(c === sa)); });
    }
    layout();
  }
  function draw() { var ab = idx(s); fill(L, ab[0]); fill(R, ab[1]); status(); }

  function turn(n) {
    if (busy || n < 0 || n >= count() || n === s) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || Math.abs(n - s) > 1) { s = n; draw(); return; }
    busy = true;
    var fwd = n > s, o = idx(s), nw = idx(n), one = mode === 1;
    var leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.innerHTML = '<div class="face front"></div><div class="face back"></div>';
    var fr = leaf.firstChild, bk = leaf.lastChild;
    book.appendChild(leaf);
    if (fwd) { fill(fr, o[1]); fill(bk, one ? -2 : nw[0]); fill(R, nw[1]); fill(L, o[0]); }
    else {
      fill(fr, nw[1]); fill(bk, one ? -2 : o[0]); fill(L, nw[0]); fill(R, o[1]);
      leaf.style.transition = 'none';
      leaf.style.transform = 'rotateY(-180deg)';
    }
    if (one) bk.innerHTML = '<div class="page blank"></div>';
    s = n; status();
    void leaf.offsetWidth;
    leaf.style.transition = '';
    leaf.style.transform = fwd ? 'rotateY(-180deg)' : 'rotateY(0deg)';
    setTimeout(function () { leaf.remove(); draw(); busy = false; }, 720);
  }
  function goPage(i) { if (i >= 0) turn(spreadOf(i)); }

  /* ---------- 크게 보기: 작품은 나뉜 쪽과 상관없이 한 편 전체 ---------- */
  function openZoom(i) {
    var it = V[i];
    zin.innerHTML = it.p.k === 'work' ? itemHtml({ p: it.p, part: 'full' }, 0)
      : it.p.k === 'essay' ? itemHtml({ p: it.p, part: 'first', fs: 17, html: tx(it.p.html) }, 0)
      : it.p.k === 'doc' && lang !== 'ko' && it.p.trans ? itemHtml(it, 0) + itemHtml({ p: { k: 'doctrans', title: it.p.title, by: it.p.by, trans: it.p.trans } }, 0)
      : itemHtml(it, 0);
    zoom.hidden = false;
    zoom.scrollTop = 0;
    $('#zoom-close').focus();
  }
  /* 영상은 3D로 넘기는 책 안에서는 iPad(사파리)가 재생하지 못하므로, 책 밖의 덮개 화면에서 재생 */
  /* 아이폰·아이패드는 영상 서버가 '나눠 받기(Range)'를 지원해야 바로 재생한다.
     여기 서버는 그게 보장되지 않아, 애플 기기에선 영상을 통째로 받아 기기 안에서 재생한다. */
  var IOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var vUrl = null, vJob = 0;
  function openVideo(b) {
    var src = b.dataset.play, job = ++vJob;
    zin.innerHTML = '<div class="vplayer"><video poster="' + esc(b.dataset.poster) + '" controls playsinline preload="auto" width="' + b.dataset.w + '" height="' + b.dataset.h + '"></video><p class="vmsg" hidden></p></div>';
    zoom.hidden = false;
    zoom.scrollTop = 0;
    var v = zin.querySelector('video'), msg = zin.querySelector('.vmsg'), tried = false;
    function say(t) { msg.textContent = t; msg.hidden = !t; }
    function play() { var pr = v.play && v.play(); if (pr && pr.catch) pr.catch(function () { say(ui('vtap')); }); }
    function whole() {
      if (tried) { say(ui('verr')); return; }
      tried = true;
      say(ui('vload'));
      fetch(src).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (bl) {
        if (job !== vJob) return;
        vUrl = URL.createObjectURL(bl.type ? bl : new Blob([bl], { type: 'video/mp4' }));
        v.src = vUrl;
        say('');
        play();
      }).catch(function () { if (job === vJob) say(ui('verr')); });
    }
    v.addEventListener('error', whole);
    v.addEventListener('playing', function () { say(''); });
    if (IOS) whole(); else { v.src = src; play(); }
  }
  function closeZoom() {
    vJob++;
    var v = zin.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    if (vUrl) { URL.revokeObjectURL(vUrl); vUrl = null; }
    zin.innerHTML = ''; zoom.hidden = true;
  }
  $('#zoom-close').addEventListener('click', closeZoom);
  zoom.addEventListener('click', function (e) {
    var a = e.target.closest('[data-go]');
    if (a) { e.preventDefault(); closeZoom(); goPage(+a.dataset.go); return; }
    if (e.target === zoom) closeZoom();
  });

  /* ---------- 조작 ---------- */
  $('#prev').addEventListener('click', function () { turn(s - 1); });
  $('#next').addEventListener('click', function () { turn(s + 1); });
  document.addEventListener('keydown', function (e) {
    if (!zoom.hidden) { if (e.key === 'Escape') closeZoom(); return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(s + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(s - 1); }
    else if (e.key === 'Home') { e.preventDefault(); turn(0); }
    else if (e.key === 'End') { e.preventDefault(); turn(count() - 1); }
  });
  var x0 = null, y0 = null;
  stage.addEventListener('pointerdown', function (e) { if (e.target.closest('.vplay')) { x0 = null; return; } x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) { turn(s + (dx < 0 ? 1 : -1)); return; }
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8 || busy) return;
    var go = e.target.closest('[data-go]');
    if (go) { goPage(+go.dataset.go); return; }
    [L, R].some(function (el) {
      var r = el.getBoundingClientRect(), i = +el.dataset.i;
      if (el.style.visibility === 'hidden' || !(i >= 0 && V[i]) || V[i].part === 'fill' || V[i].p.k === 'video' || V[i].p.k === 'pending') return false;
      if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) {
        if (i === 0) turn(1); else openZoom(i);
        return true;
      }
      return false;
    });
  });
  stage.addEventListener('click', function (e) {
    var b = e.target.closest('.vplay');
    if (b) { e.preventDefault(); if (!busy) openVideo(b); return; }
    if (e.target.closest('a[href^="#"]')) e.preventDefault();
  });

  /* ---------- 바로가기, 언어, 펼침, 시안 ---------- */
  var jumps = $('#jumps');
  var jumpDefs = [{ id: 'cover', key: 'cover' }].concat(B.jumps);
  var subBar = $('#subjumps');
  function jumpChip(j) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.i = vIndexOf(j.id);
    b.textContent = j.key ? ui(j.key) : tx(j.label);
    b.addEventListener('click', function () { goPage(+b.dataset.i); });
    return b;
  }
  function buildJumps() {
    jumps.innerHTML = '';
    subBar.innerHTML = ''; subBar._owner = null;
    jumpBtns = jumpDefs.map(function (j) {
      var b = jumpChip(j);
      if (j.children) { b.classList.add('has-sub'); b._subs = j.children.map(jumpChip); }
      jumps.appendChild(b);
      return b;
    });
  }

  // 언어·시안·글꼴이 바뀌면 쪽을 다시 나누고, 읽던 작품으로 돌아갑니다.
  // keepId 뒤의 숫자(예: 'w09:2')는 그 작품 안에서 몇 번째 쪽인지입니다.
  function rebuild(keep) {
    var parts = String(keep).split(':');
    paginate();
    buildJumps();
    var i = Math.max(0, vIndexOf(parts[0]));
    var off = +parts[1] || 0;
    while (off > 0 && V[i + 1] && V[i + 1].p.id === parts[0]) { i++; off--; }
    s = spreadOf(i);
    draw();
  }
  function currentId() {
    var ci = curIndex(), it = V[ci];
    if (!it) return 'cover';
    var off = 0;
    while (ci - off - 1 >= 0 && V[ci - off - 1].p.id === it.p.id) off++;
    return it.p.id + (off ? ':' + off : '');
  }

  function setLang(l, keepId) {
    lang = l;
    root.lang = l === 'ko' ? 'ko' : (l === 'tl' ? 'tl' : 'en');
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === l)); });
    document.querySelectorAll('[data-ui]').forEach(function (el) { el.textContent = ui(el.dataset.ui); });
    save('book-lang', l);
    rebuild(keepId || currentId());
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { if (!busy) setLang(b.dataset.lang); }); });

  function setDesign(d, noRebuild) {
    root.dataset.design = d;
    document.querySelectorAll('[data-design-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.designBtn === d)); });
    save('book-design', d);
    if (!noRebuild) {
      var id = currentId();
      var go = function () { rebuild(id); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
    }
  }
  document.querySelectorAll('[data-design-btn]').forEach(function (b) { b.addEventListener('click', function () { if (!busy) setDesign(b.dataset.designBtn); }); });

  function setMode(m) {
    if (busy) return;
    var cur = curIndex();
    mode = m;
    s = spreadOf(cur);
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.mode === m)); });
    save('book-mode', m);
    draw();
  }
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(+b.dataset.mode); }); });

  window.addEventListener('resize', layout);

  /* ---------- 상단 바 숨기기: 책을 더 크게 ---------- */
  function setBars(hidden) {
    document.body.classList.toggle('bars-hidden', hidden);
    $('#bars-show').hidden = !hidden;
    save('book-bars', hidden ? 'hidden' : 'shown');
    layout();
  }
  $('#bars-hide').addEventListener('click', function () { setBars(true); $('#bars-show').focus(); });
  $('#bars-show').addEventListener('click', function () { setBars(false); $('#bars-hide').focus(); });
  if (load('book-bars') === 'hidden') setBars(true);
  window.addEventListener('hashchange', function () { var i = vIndexOf(decodeURIComponent(location.hash.slice(1))); if (i >= 0) goPage(i); });

  /* ---------- 시작 ---------- */
  var d0 = load('book-design');
  // 버튼 이름: A = 'c', B = 'a', C = 'b' (처음 열면 A)
  setDesign(d0 === 'a' || d0 === 'b' || d0 === 'c' ? d0 : 'c', true);
  var m0 = +load('book-mode');
  mode = m0 === 1 || m0 === 2 ? m0 : (window.innerWidth < 760 ? 1 : 2);
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.mode === mode)); });
  var startId = location.hash ? decodeURIComponent(location.hash.slice(1)) : (load('book-page') || 'cover');
  var l0 = load('book-lang');
  $('#num').textContent = '…';
  stage.classList.add('loading');
  // 세 언어의 글을 한 번 보이지 않게 그려서 필요한 글꼴을 모두 내려받은 뒤에 쪽을 나눕니다.
  // (글꼴이 도착하기 전과 후에 쪽 나누기가 달라지지 않도록)
  function warmFonts() {
    var html = '';
    ['ko', 'en', 'tl'].forEach(function (l) {
      withLang(l, function () {
        SRC.forEach(function (p) {
          if (p.k === 'work') { var w = workParts(p, 0); html += '<div class="page work">' + w.head + '<div class="work-text">' + w.text + '</div><p class="kicker">' + esc(tx(p.title)) + ' · ' + esc(ui('cont')) + '</p></div>'; }
          else if (p.k === 'essay') html += itemHtml({ p: p, part: 'first', html: tx(p.html) }, 1);
          else if (p.k === 'doc' && p.trans) html += itemHtml({ p: { k: 'doctrans', title: p.title, by: p.by, trans: p.trans } }, 1);
          else if (p.k !== 'cover') html += itemHtml({ p: p }, 1);
        });
      });
    });
    var warm = document.createElement('div');
    warm.className = 'measure warm';
    warm.innerHTML = html;
    document.body.appendChild(warm);
    void warm.offsetHeight;
    return warm;
  }
  setTimeout(function () {
    var warm = warmFonts();
    var start = function () {
      warm.remove();
      setLang(l0 === 'en' || l0 === 'tl' ? l0 : 'ko', startId);
      stage.classList.remove('loading');
    };
    var timeout = new Promise(function (r) { setTimeout(r, 4000); });
    if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, timeout]).then(start); else start();
  }, 30);
  // 글꼴은 필요한 글자가 처음 쓰일 때 내려받아지므로, 글꼴이 도착할 때마다 쪽을 다시 나눕니다.
  var relayTimer;
  function relayLater() {
    clearTimeout(relayTimer);
    relayTimer = setTimeout(function () { if (busy) { relayLater(); return; } vCache = {}; planCache = {}; fullCache = {}; essayCache = {}; rebuild(currentId()); }, 120);
  }
  if (document.fonts) {
    if (document.fonts.ready) document.fonts.ready.then(relayLater);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', relayLater);
  }
})();
