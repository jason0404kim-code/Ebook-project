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
    ko: { back: '‹ 소개', one: '1장', two: '2장', prev: '‹ 이전', next: '다음 ›', close: '닫기 ✕',
      hint: '쪽을 누르면 크게 보기 · 옆으로 밀면 넘기기', cover: '표지', contents: '차례', cont: '이어서',
      book: '가지에 맺힌 열매', sub: '2026 민도로 의료선교 작품집', end: '2026 민도로 의료선교 · 민도로 예원교회 · 라구나 예원교회',
      design: '시안' },
    en: { back: '‹ About', one: '1 page', two: '2 pages', prev: '‹ Prev', next: 'Next ›', close: 'Close ✕',
      hint: 'Tap a page to enlarge · swipe to turn', cover: 'Cover', contents: 'Contents', cont: 'continued',
      book: 'The Fruit on the Branches', sub: '2026 Mindoro Medical Mission · Works of the Next Generation',
      end: '2026 Mindoro Medical Mission · Mindoro Yewon Church · Laguna Yewon Church',
      trTl: 'Translated from Tagalog', transcribed: 'Transcribed from handwriting', design: 'Design' },
    tl: { origEn: 'Orihinal na nakasulat sa Ingles (walang bersyong Tagalog)', transcribed: 'Kinopya mula sa sulat-kamay', cont: 'karugtong' }
  };
  var lang = 'ko';
  function ui(k) {
    if (lang === 'tl' && UI.tl[k]) return UI.tl[k];
    return UI[lang === 'ko' ? 'ko' : 'en'][k] || '';
  }
  function tx(o) { if (!o) return ''; return lang === 'ko' ? o.ko : (o.en || o.ko); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  var VERSE_KO = '나는 포도나무요 너희는 가지라.<br>그가 내 안에, 내가 그 안에 거하면<br>사람이 열매를 많이 맺나니<br>나를 떠나서는 너희가 아무 것도 할 수 없음이라.';
  var VERSE_EN = 'I am the vine; you are the branches.<br>If you remain in me and I in you,<br>you will bear much fruit;<br>apart from me you can do nothing.';

  /* ---------- 작품 쪽의 조각들 ---------- */
  function workParts(p, artH) {
    var imgs = lang === 'ko' ? p.img.ko : p.img.orig;
    var text, note = '';
    if (lang === 'ko') text = p.text.ko;
    else if (lang === 'en') {
      text = p.text.en;
      if (p.orig === 'tl') note = ui('trTl') + (p.transcribed ? ' · ' + UI.en.transcribed : '');
    } else {
      text = p.text.orig;
      if (p.orig === 'en') note = ui('origEn'); else if (p.transcribed) note = ui('transcribed');
    }
    var n = imgs.length;
    var land = n === 2 && imgs.every(function (im) { return im.w > im.h; });
    var cls = 'art' + (n > 1 ? ' many n' + n : '') + (land ? ' stack' : '');
    // 그림 칸 크기를 숫자로 미리 정해 둡니다. 그림이 다 내려받아지기 전에도 쪽 나누기가 같도록.
    var CW = 340, GAP = 6;
    var maxW = n === 1 || land ? CW : (CW - GAP) / 2;
    var maxH = artH ? (land || n === 4 ? (artH - GAP) / 2 : artH) : 0;
    var art = '<div class="' + cls + '" style="--n:' + n + '">' + imgs.map(function (im) {
      var size = '';
      if (artH) {
        var k = Math.min(maxW / im.w, maxH / im.h);
        size = 'width:' + Math.floor(im.w * k) + 'px;height:' + Math.floor(im.h * k) + 'px;';
        if (n === 4) size = 'width:' + Math.floor(maxW) + 'px;height:' + Math.floor(maxH) + 'px;object-fit:cover;';
      }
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
    SRC.forEach(function (p) {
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
        return '<div class="page pg-cover"><img src="images/cover.jpg" alt="표지: I am the vine, you are the branches. 나는 포도나무요, 너희는 가지라 (요15장 5절). 2026.9.24-28 예원 민도로 의료선교" draggable="false"></div>';
      case 'title':
        return '<div class="page title"><p class="kicker">' + esc(ui('sub')) + '</p><h1>' + esc(ui('book')) + '</h1>' +
          '<blockquote><p>' + (lang === 'ko' ? VERSE_KO : VERSE_EN) + '</p><cite>' + (lang === 'ko' ? '요한복음 15장 5절' : 'John 15:5') + '</cite></blockquote>' + folio + '</div>';
      case 'toc':
        return '<div class="page toc">' + tocHtml(p.n) + folio + '</div>';
      case 'part':
        return '<div class="page part"><p class="kicker">' + esc(tx(p.no)) + '</p><h2>' + esc(tx(p.title)) + '</h2><p class="verse">' + esc(tx(p.verse)) + '</p>' + tx(p.html) + folio + '</div>';
      case 'text':
        return '<div class="page text">' + (p.title.ko ? '<h2>' + esc(tx(p.title)) + '</h2>' : '') + '<div class="flow">' + tx(p.html) + '</div>' + folio + '</div>';
      case 'end':
        return '<div class="page end"><div><p class="kicker">' + esc(ui('book')) + '</p><p>' + esc(ui('end')) + '</p></div></div>';
      case 'work':
        var w = workParts(p, item.part === 'full' ? (item.art || 260) : 0);
        var style = (item.fs ? 'font-size:' + item.fs + 'px;' : '') + (item.art ? '--art:' + item.art + 'px;' : '');
        if (item.part === 'art') return '<div class="page work art-only">' + w.head + w.art + folio + '</div>';
        if (item.part === 'text') return '<div class="page work text-only" style="' + style + '"><p class="kicker">' + esc(tx(p.title)) + ' · ' + esc(ui('cont')) + '</p><div class="work-text">' + item.html + '</div>' + folio + '</div>';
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

  // 그림을 2/5(240px) 아래로 줄여야만 들어가는 작품은 그림 쪽 + 글 쪽으로 나눕니다.
  var FULL_STEPS = [[300, 13], [280, 12.5], [260, 12], [240, 11.5], [240, 11]];
  var TEXT_FS = 13.5;

  function paginateWork(p) {
    for (var s = 0; s < FULL_STEPS.length; s++) {
      var it = { p: p, part: 'full', art: FULL_STEPS[s][0], fs: FULL_STEPS[s][1] };
      meas.innerHTML = itemHtml(it, 1);
      if (!over(meas.firstChild)) return [it];
    }
    var out = [{ p: p, part: 'art' }];
    var tmp = document.createElement('div');
    tmp.innerHTML = workParts(p, 0).text;
    var blocks = Array.prototype.map.call(tmp.children, function (el) { return el.outerHTML; });
    var cur = [];
    function flush() { if (cur.length) out.push(textItem(cur.join(''))); cur = []; }
    function textItem(html) {
      var it = { p: p, part: 'text', html: html, fs: TEXT_FS };
      meas.innerHTML = itemHtml(it, 1);
      while (over(meas.firstChild) && it.fs > 9) { it.fs -= 0.5; meas.innerHTML = itemHtml(it, 1); }
      return it;
    }
    blocks.forEach(function (b) {
      cur.push(b);
      meas.innerHTML = itemHtml({ p: p, part: 'text', html: cur.join(''), fs: TEXT_FS }, 1);
      if (over(meas.firstChild) && cur.length > 1) { cur.pop(); flush(); cur.push(b); }
    });
    flush();
    return out;
  }

  function paginate() {
    V = [];
    SRC.forEach(function (p) {
      if (p.k === 'work') V = V.concat(paginateWork(p));
      else V.push({ p: p });
    });
    meas.innerHTML = '';
  }

  // 작품이 아닌 쪽은 넘치면 글자를 줄입니다.
  function shrink(slot) {
    var pg = slot.querySelector('.page');
    if (!pg || pg.classList.contains('work')) return;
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
  function idx(k) { return mode === 1 ? [-1, k] : (k ? [2 * k - 1, 2 * k] : [-1, 0]); }
  function spreadOf(i) { return mode === 1 ? i : (i ? Math.floor((i + 1) / 2) : 0); }
  function curIndex() { var ab = idx(s); return s === 0 ? 0 : Math.max(0, ab[mode === 1 ? 1 : 0]); }

  function layout() {
    var w = stage.clientWidth - 12, h = stage.clientHeight - 12;
    var single = mode === 1 || s === 0;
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
    $('#num').textContent = s === 0 ? ui('cover') : mode === 1 ? s + ' / ' + last : (ab[1] > last ? ab[0] : ab[0] + '–' + ab[1]) + ' / ' + last;
    $('#prev').disabled = s === 0;
    $('#next').disabled = s === count() - 1;
    var ci = curIndex();
    if (V[ci]) save('book-page', currentId());
    var here = Math.max(ab[0], ab[1]), active = null;
    jumpBtns.forEach(function (b) { if (+b.dataset.i <= here) active = b; });
    jumpBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === active)); });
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
    zin.innerHTML = it.p.k === 'work' ? itemHtml({ p: it.p, part: 'full' }, 0) : itemHtml(it, 0);
    zoom.hidden = false;
    zoom.scrollTop = 0;
    $('#zoom-close').focus();
  }
  function closeZoom() { zoom.hidden = true; }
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
  stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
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
      if (el.style.visibility === 'hidden' || !(i >= 0 && V[i])) return false;
      if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) {
        if (i === 0) turn(1); else openZoom(i);
        return true;
      }
      return false;
    });
  });
  stage.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) e.preventDefault(); });

  /* ---------- 바로가기, 언어, 펼침, 시안 ---------- */
  var jumps = $('#jumps');
  var jumpDefs = [{ id: 'cover', key: 'cover' }, { id: 'contents', key: 'contents' }].concat(B.jumps);
  function buildJumps() {
    jumps.innerHTML = '';
    jumpBtns = jumpDefs.map(function (j) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.i = vIndexOf(j.id);
      b.textContent = j.key ? ui(j.key) : tx(j.label);
      b.addEventListener('click', function () { goPage(+b.dataset.i); });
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
  window.addEventListener('hashchange', function () { var i = vIndexOf(decodeURIComponent(location.hash.slice(1))); if (i >= 0) goPage(i); });

  /* ---------- 시작 ---------- */
  var d0 = load('book-design');
  setDesign(d0 === 'b' || d0 === 'c' ? d0 : 'a', true);
  var m0 = +load('book-mode');
  mode = m0 === 1 || m0 === 2 ? m0 : (window.innerWidth < 760 ? 1 : 2);
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.mode === mode)); });
  var startId = location.hash ? decodeURIComponent(location.hash.slice(1)) : (load('book-page') || 'cover');
  var l0 = load('book-lang');
  setLang(l0 === 'en' || l0 === 'tl' ? l0 : 'ko', startId);
  // 글꼴은 필요한 글자가 처음 쓰일 때 내려받아지므로, 글꼴이 도착할 때마다 쪽을 다시 나눕니다.
  var relayTimer;
  function relayLater() {
    clearTimeout(relayTimer);
    relayTimer = setTimeout(function () { if (busy) relayLater(); else rebuild(currentId()); }, 120);
  }
  if (document.fonts) {
    if (document.fonts.ready) document.fonts.ready.then(relayLater);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', relayLater);
  }
})();
