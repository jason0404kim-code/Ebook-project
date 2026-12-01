(function () {
  var B = window.BOOK;
  var P = B.pages;
  var $ = function (s) { return document.querySelector(s); };
  var book = $('#book'), fit = $('#fit'), stage = $('#stage'), L = $('#L'), R = $('#R');
  var zoom = $('#zoom'), zin = $('#zoom-in');

  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- 화면 글자 (한국어 / 영어) ---------- */
  var UI = {
    ko: { back: '‹ 소개', one: '1장', two: '2장', prev: '‹ 이전', next: '다음 ›', close: '닫기 ✕',
      hint: '쪽을 누르면 크게 보기 · 옆으로 밀면 넘기기', cover: '표지', contents: '차례',
      book: '가지에 맺힌 열매', sub: '2026 민도로 의료선교 작품집', end: '2026 민도로 의료선교 · 민도로 예원교회 · 라구나 예원교회',
      trTl: '', origEn: '' , transcribed: '' },
    en: { back: '‹ About', one: '1 page', two: '2 pages', prev: '‹ Prev', next: 'Next ›', close: 'Close ✕',
      hint: 'Tap a page to enlarge · swipe to turn', cover: 'Cover', contents: 'Contents',
      book: 'The Fruit on the Branches', sub: '2026 Mindoro Medical Mission · Works of the Next Generation',
      end: '2026 Mindoro Medical Mission · Mindoro Yewon Church · Laguna Yewon Church',
      trTl: 'Translated from Tagalog', origEn: '', transcribed: 'Transcribed from handwriting' },
    tl: { trTl: '', origEn: 'Orihinal na nakasulat sa Ingles (walang bersyong Tagalog)', transcribed: 'Kinopya mula sa sulat-kamay' }
  };
  var lang = 'ko';
  function ui(k) {
    if (lang === 'tl' && UI.tl[k]) return UI.tl[k];
    return UI[lang === 'ko' ? 'ko' : 'en'][k];
  }
  function tx(o) { if (!o) return ''; return lang === 'ko' ? o.ko : (o.en || o.ko); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ---------- 쪽 그리기 ---------- */
  var VERSE_KO = '나는 포도나무요 너희는 가지라.<br>그가 내 안에, 내가 그 안에 거하면<br>사람이 열매를 많이 맺나니<br>나를 떠나서는 너희가 아무 것도 할 수 없음이라.';
  var VERSE_EN = 'I am the vine; you are the branches.<br>If you remain in me and I in you,<br>you will bear much fruit;<br>apart from me you can do nothing.';

  function indexOf(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return i; return -1; }

  function tocHtml(n) {
    var items = [];
    var inPart3 = false;
    P.forEach(function (p, i) {
      if (p.k === 'part' && p.n === 3) inPart3 = true;
      var mine = n === 1 ? !inPart3 : inPart3;
      if (!mine) return;
      if (p.k === 'text' && p.title.ko) items.push('<li class="head"><a href="#' + p.id + '" data-go="' + i + '"><span>' + esc(tx(p.title)) + '</span><span class="pn">' + i + '</span></a></li>');
      if (p.k === 'part') items.push('<li class="head"><a href="#' + p.id + '" data-go="' + i + '"><span>' + esc(tx(p.no)) + ' · ' + esc(tx(p.title)) + '</span><span class="pn">' + i + '</span></a></li>');
      if (p.k === 'work') items.push('<li class="sub"><a href="#' + p.id + '" data-go="' + i + '"><span>' + esc(tx(p.title)) + '</span><span class="pn">' + i + '</span></a></li>');
    });
    return (n === 1 ? '<h2>' + esc(ui('contents')) + '</h2>' : '') + '<ol class="toc-list">' + items.join('') + '</ol>';
  }

  function workHtml(p) {
    var useOrig = lang !== 'ko';
    var imgs = useOrig ? p.img.orig : p.img.ko;
    var text, note = '';
    if (lang === 'ko') text = p.text.ko;
    else if (lang === 'en') { text = p.text.en; if (p.orig === 'tl') note = ui('trTl'); }
    else { text = p.text.orig; if (p.orig === 'en') note = ui('origEn'); else if (p.transcribed) note = ui('transcribed'); }
    if (lang === 'en' && p.orig === 'tl' && p.transcribed) note += ' · ' + UI.en.transcribed;
    var many = imgs.length > 1;
    var art = '<div class="art' + (many ? ' many' : '') + '" style="--n:' + imgs.length + '">' + imgs.map(function (im) {
      return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" width="' + im.w + '" height="' + im.h + '" style="aspect-ratio:' + im.w + '/' + im.h + '" decoding="async" draggable="false">';
    }).join('') + '</div>';
    return '<header class="work-head"><h3>' + esc(tx(p.title)) + '</h3>' +
      '<p class="byline"><b>' + esc(tx(p.name)) + '</b>' + esc(tx(p.role)) + '</p>' +
      (note ? '<p class="lang-note">' + esc(note) + '</p>' : '') + '</header>' +
      art + '<div class="work-text">' + text + '</div>';
  }

  function pageHtml(i) {
    if (i < 0) return '';
    var p = P[i];
    if (!p) return '<div class="page blank"></div>';
    var folio = (i > 0 && p.k !== 'end') ? '<span class="folio">' + i + '</span>' : '';
    var inner;
    switch (p.k) {
      case 'cover':
        return '<div class="page pg-cover"><img src="images/cover.jpg" alt="표지: I am the vine, you are the branches. 나는 포도나무요, 너희는 가지라 (요15장 5절). 2026.9.24-28 예원 민도로 의료선교" draggable="false"></div>';
      case 'title':
        inner = '<p class="kicker">' + esc(ui('sub')) + '</p><h1>' + esc(ui('book')) + '</h1>' +
          '<blockquote><p>' + (lang === 'ko' ? VERSE_KO : VERSE_EN) + '</p><cite>' + (lang === 'ko' ? '요한복음 15장 5절' : 'John 15:5') + '</cite></blockquote>';
        return '<div class="page title">' + inner + folio + '</div>';
      case 'toc':
        return '<div class="page toc">' + tocHtml(p.n) + folio + '</div>';
      case 'part':
        inner = '<p class="kicker">' + esc(tx(p.no)) + '</p><h2>' + esc(tx(p.title)) + '</h2><p class="verse">' + esc(tx(p.verse)) + '</p>' + tx(p.html);
        return '<div class="page part">' + inner + folio + '</div>';
      case 'text':
        inner = (p.title.ko ? '<h2>' + esc(tx(p.title)) + '</h2>' : '') + '<div class="flow">' + tx(p.html) + '</div>';
        return '<div class="page text">' + inner + folio + '</div>';
      case 'work':
        return '<div class="page work">' + workHtml(p) + folio + '</div>';
      case 'end':
        return '<div class="page end"><div><p class="kicker">' + esc(ui('book')) + '</p><p>' + esc(ui('end')) + '</p></div></div>';
    }
    return '<div class="page blank"></div>';
  }

  // 넘치면 그림 높이를 줄이고, 그래도 넘치면 글자를 줄입니다.
  function shrink(slot) {
    var pg = slot.querySelector('.page');
    if (!pg || pg.closest('.zoom')) return;
    var over = function () { return pg.scrollHeight > pg.clientHeight + 1; };
    pg.style.fontSize = '';
    pg.style.removeProperty('--art');
    var isWork = pg.classList.contains('work');
    var f = isWork ? 14 : (pg.classList.contains('toc') ? 14 : 14);
    var down = function (min) { while (over() && f > min) { f -= 0.25; pg.style.fontSize = f + 'px'; } };
    if (!isWork) { down(7); return; }
    var steps = [[280, 11], [250, 10], [220, 9.5], [190, 9], [165, 8], [140, 7], [120, 6], [100, 5]];
    for (var s = 0; s < steps.length; s++) {
      pg.style.setProperty('--art', steps[s][0] + 'px');
      down(steps[s][1]);
      if (!over()) break;
    }
  }

  function fill(el, i) {
    el.innerHTML = pageHtml(i);
    el.dataset.i = i;
    shrink(el);
    var imgs = el.querySelectorAll('img');
    for (var k = 0; k < imgs.length; k++) if (!imgs[k].complete) imgs[k].addEventListener('load', function () { shrink(el); }, { once: true });
  }

  /* ---------- 펼침과 쪽 번호 ---------- */
  var mode = 2, s = 0, busy = false;
  function count() { return mode === 1 ? P.length : Math.floor(P.length / 2) + 1; }
  function idx(k) { return mode === 1 ? [-1, k] : (k ? [2 * k - 1, 2 * k] : [-1, 0]); }
  function spreadOf(i) { return mode === 1 ? i : (i ? Math.floor((i + 1) / 2) : 0); }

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

  function status() {
    var ab = idx(s), last = P.length - 1;
    var num;
    if (s === 0) num = ui('cover');
    else if (mode === 1) num = s + ' / ' + last;
    else num = (ab[1] > last ? ab[0] : ab[0] + '–' + ab[1]) + ' / ' + last;
    $('#num').textContent = num;
    $('#prev').disabled = s === 0;
    $('#next').disabled = s === count() - 1;
    var cur = idx(s)[mode === 1 ? 1 : 0];
    var id = P[Math.max(0, cur)] ? P[Math.max(0, cur)].id : 'cover';
    save('book-page', id);
    // 바로가기 버튼 표시
    var activeJump = null;
    var here = Math.max(idx(s)[0], idx(s)[1]);
    jumpBtns.forEach(function (b) { if (+b.dataset.i <= here) activeJump = b; });
    jumpBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === activeJump)); });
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
    if (fwd) {
      fill(fr, o[1]); fill(bk, one ? -2 : nw[0]);
      fill(R, nw[1]); fill(L, o[0]);
    } else {
      fill(fr, nw[1]); fill(bk, one ? -2 : o[0]);
      fill(L, nw[0]); fill(R, o[1]);
      leaf.style.transition = 'none';
      leaf.style.transform = 'rotateY(-180deg)';
    }
    if (one && bk.innerHTML === '') bk.innerHTML = '<div class="page blank"></div>';
    s = n; status();
    void leaf.offsetWidth;
    leaf.style.transition = '';
    leaf.style.transform = fwd ? 'rotateY(-180deg)' : 'rotateY(0deg)';
    setTimeout(function () { leaf.remove(); draw(); busy = false; }, 720);
  }

  function goPage(i) { if (i < 0) return; turn(spreadOf(i)); }

  /* ---------- 크게 보기 ---------- */
  function openZoom(i) {
    zin.innerHTML = pageHtml(i);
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

  // 밀면 넘기고, 누르면 크게 보기. 차례의 항목을 누르면 그 쪽으로.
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
    var slots = [L, R];
    for (var k = 0; k < slots.length; k++) {
      var el = slots[k], r = el.getBoundingClientRect(), i = +el.dataset.i;
      if (el.style.visibility === 'hidden') continue;
      if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom && i >= 0 && P[i]) {
        if (i === 0) { turn(1); return; }
        openZoom(i);
        return;
      }
    }
  });
  stage.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) e.preventDefault(); });

  /* ---------- 바로가기, 언어, 펼침 ---------- */
  var jumps = $('#jumps');
  var jumpDefs = [{ id: 'cover', key: 'cover' }, { id: 'contents', key: 'contents' }].concat(B.jumps);
  var jumpBtns = [];
  function buildJumps() {
    jumps.innerHTML = '';
    jumpBtns = jumpDefs.map(function (j) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.i = indexOf(j.id);
      b.textContent = j.key ? ui(j.key) : tx(j.label);
      b.addEventListener('click', function () { goPage(+b.dataset.i); });
      jumps.appendChild(b);
      return b;
    });
  }

  function setLang(l) {
    lang = l;
    document.documentElement.lang = l === 'ko' ? 'ko' : (l === 'tl' ? 'tl' : 'en');
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === l)); });
    document.querySelectorAll('[data-ui]').forEach(function (el) { el.textContent = ui(el.dataset.ui); });
    buildJumps();
    save('book-lang', l);
    draw();
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { setLang(b.dataset.lang); }); });

  function setMode(m) {
    if (busy) return;
    var ab = idx(s);
    var cur = s === 0 ? 0 : Math.max(0, ab[mode === 1 ? 1 : 0]);
    mode = m;
    s = spreadOf(cur);
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.mode === m)); });
    save('book-mode', m);
    draw();
  }
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(+b.dataset.mode); }); });

  window.addEventListener('resize', layout);
  window.addEventListener('hashchange', function () { var i = indexOf(decodeURIComponent(location.hash.slice(1))); if (i >= 0) goPage(i); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!busy) draw(); });

  /* ---------- 시작 ---------- */
  var savedMode = +load('book-mode');
  mode = savedMode === 1 || savedMode === 2 ? savedMode : (window.innerWidth < 760 ? 1 : 2);
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.mode === mode)); });
  var startId = location.hash ? decodeURIComponent(location.hash.slice(1)) : load('book-page');
  var startI = Math.max(0, indexOf(startId));
  s = spreadOf(startI);
  var l0 = load('book-lang');
  setLang(l0 === 'en' || l0 === 'tl' ? l0 : 'ko');
})();
