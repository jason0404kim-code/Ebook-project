(function () {
  var root = document.documentElement;
  var pager = document.getElementById('text');
  var pages = document.getElementById('pages');

  function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }

  var state = { page: 0, total: 1, pageW: 0, marks: [] };

  /* ---------- 쪽 크기 계산 ---------- */
  function measure() {
    var css = getComputedStyle(root);
    var bar = parseFloat(css.getPropertyValue('--bar-h')) || 56;
    var foot = parseFloat(css.getPropertyValue('--foot-h')) || 40;
    var gutter = window.innerWidth >= 640 ? 32 : 16;
    // 넓은 화면에서도 한 쪽은 책 한 면 너비(본문 36em + 여백)로 제한합니다.
    var fontPx = parseFloat(getComputedStyle(document.body).fontSize) || 18;
    var maxW = Math.round(fontPx * 36 + gutter * 2);
    var w = Math.min(window.innerWidth, maxW);
    var h = window.innerHeight - bar - foot;
    root.style.setProperty('--page-w', w + 'px');
    root.style.setProperty('--page-h', h + 'px');
    root.style.setProperty('--page-pad', gutter + 'px');
    state.pageW = w;
  }

  // 요소가 몇 번째 쪽에 있는지: 본문 시작점에서 떨어진 거리 ÷ 쪽 너비
  function pageOf(el) {
    var base = pages.getBoundingClientRect().left;
    var x = el.getBoundingClientRect().left - base;
    return Math.max(0, Math.floor((x + 2) / state.pageW));
  }

  function layout() {
    measure();
    pages.classList.add('no-anim');
    pages.style.transform = 'translateX(0)';
    state.total = Math.max(1, Math.round(pages.scrollWidth / state.pageW));
    state.marks = Array.prototype.map.call(document.querySelectorAll('#pages [id]'), function (el) {
      return { id: el.id, page: pageOf(el), label: el.getAttribute('data-label'), work: el.classList.contains('work') };
    });
    // 목차에 쪽 번호 달기
    tocLinks.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var m = find(id);
      var span = a.querySelector('.toc-page');
      if (!span) { span = document.createElement('span'); span.className = 'toc-page'; a.appendChild(span); }
      span.textContent = m ? (m.page + 1) : '';
    });
  }

  function find(id) {
    for (var i = 0; i < state.marks.length; i++) if (state.marks[i].id === id) return state.marks[i];
    return null;
  }

  /* ---------- 쪽 넘기기 ---------- */
  var title = document.getElementById('topbar-title');
  var fill = document.getElementById('progress-fill');
  var text = document.getElementById('progress-text');
  var prevBtn = document.getElementById('prev-btn');
  var nextBtn = document.getElementById('next-btn');

  function show(n, animate) {
    n = Math.max(0, Math.min(state.total - 1, n));
    state.page = n;
    if (animate === false) pages.classList.add('no-anim');
    else pages.classList.remove('no-anim');
    pages.style.transform = 'translateX(' + (-n * state.pageW) + 'px)';

    // 지금 쪽이 속한 장과 작품
    var label = '', activeId = '';
    for (var i = 0; i < state.marks.length; i++) {
      var m = state.marks[i];
      if (m.page > n) break;
      if (m.label) label = m.label;
      if (m.label || m.work) activeId = m.id;
    }
    title.textContent = label;
    text.textContent = (label ? label + ' · ' : '') + (n + 1) + ' / ' + state.total + '쪽';
    fill.style.width = ((n + 1) / state.total * 100) + '%';
    prevBtn.disabled = n === 0;
    nextBtn.disabled = n === state.total - 1;

    tocLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + activeId) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    save('reader-page-anchor', anchorFor(n));
  }

  // 글자 크기나 화면이 바뀌어도 읽던 곳을 지키기 위해, 이 쪽의 첫 문단을 기억합니다.
  var blocks = [];
  function collectBlocks() {
    blocks = Array.prototype.slice.call(pages.querySelectorAll('p, h1, h2, h3, li, figure, blockquote, tr'));
    blocks.forEach(function (b, i) { b.setAttribute('data-b', i); });
  }
  function anchorFor(n) {
    for (var i = 0; i < blocks.length; i++) {
      var p = pageOf(blocks[i]);
      if (p === n) return 'b' + i;
      if (p > n) return 'b' + Math.max(0, i - 1);
    }
    return '';
  }
  function pageOfAnchor(a) {
    if (!a) return 0;
    if (a.charAt(0) === 'b') {
      var el = blocks[parseInt(a.slice(1), 10)];
      return el ? pageOf(el) : 0;
    }
    var el2 = document.getElementById(a);
    return el2 ? pageOf(el2) : 0;
  }

  function relayout() {
    var keep = anchorFor(state.page);
    layout();
    show(pageOfAnchor(keep), false);
  }

  function goTo(id) {
    var m = find(id);
    if (m) show(m.page);
  }

  prevBtn.addEventListener('click', function () { show(state.page - 1); });
  nextBtn.addEventListener('click', function () { show(state.page + 1); });

  // 책(또는 PC 화면의 양옆 여백)을 누르면 넘깁니다. 책 왼쪽 1/3은 이전 쪽, 나머지는 다음 쪽.
  document.addEventListener('click', function (e) {
    if (e.target.closest('a, button, input, label, .topbar, .settings, .toc-panel, .scrim, .progress')) return;
    if (!tocPanel.hidden || !settings.hidden) return;
    if (window.getSelection && String(window.getSelection())) return;
    var r = pager.getBoundingClientRect();
    if (e.clientX < r.left + r.width / 3) show(state.page - 1);
    else show(state.page + 1);
  });

  // 밀어서 넘기기
  var sx = null, sy = null;
  pager.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  pager.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      e.preventDefault();
      show(state.page + (dx < 0 ? 1 : -1));
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (!tocPanel.hidden || !settings.hidden) return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) { e.preventDefault(); show(state.page + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && e.shiftKey)) { e.preventDefault(); show(state.page - 1); }
    else if (k === 'Home') { e.preventDefault(); show(0); }
    else if (k === 'End') { e.preventDefault(); show(state.total - 1); }
  });

  // 본문 안의 '다음 장' 같은 링크는 그 쪽으로 넘깁니다.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    if (!find(id)) return;
    e.preventDefault();
    closeToc(false);
    goTo(id);
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  });

  // 혹시 브라우저가 안쪽을 스크롤해 버리면 되돌립니다(문단 찾기 등).
  pager.addEventListener('scroll', function () { pager.scrollLeft = 0; pager.scrollTop = 0; });

  /* ---------- 읽기 설정 ---------- */
  var settingsBtn = document.getElementById('settings-btn');
  var settings = document.getElementById('settings-panel');
  var size = load('reader-size') || '18';
  var theme = load('reader-theme') || 'auto';

  settings.querySelectorAll('input[name="size"]').forEach(function (r) {
    r.checked = r.value === size;
    r.addEventListener('change', function () {
      var keep = anchorFor(state.page);
      root.style.setProperty('--reader-size', r.value + 'px');
      save('reader-size', r.value);
      layout();
      show(pageOfAnchor(keep), false);
    });
  });
  settings.querySelectorAll('input[name="theme"]').forEach(function (r) {
    r.checked = r.value === theme;
    r.addEventListener('change', function () {
      if (r.value === 'light' || r.value === 'dark') root.setAttribute('data-theme', r.value);
      else root.removeAttribute('data-theme');
      save('reader-theme', r.value);
    });
  });
  function setSettings(open) {
    settings.hidden = !open;
    settingsBtn.setAttribute('aria-expanded', String(open));
  }
  settingsBtn.addEventListener('click', function (e) { e.stopPropagation(); setSettings(settings.hidden); });
  document.addEventListener('click', function (e) {
    if (!settings.hidden && !settings.contains(e.target) && !settingsBtn.contains(e.target)) setSettings(false);
  });

  /* ---------- 목차 서랍 ---------- */
  var tocBtn = document.getElementById('toc-btn');
  var tocPanel = document.getElementById('toc-panel');
  var tocClose = document.getElementById('toc-close');
  var scrim = document.getElementById('scrim');
  var tocLinks = Array.prototype.slice.call(tocPanel.querySelectorAll('a'));

  function openToc() {
    tocPanel.hidden = false;
    scrim.hidden = false;
    tocBtn.setAttribute('aria-expanded', 'true');
    var cur = tocPanel.querySelector('[aria-current="true"]') || tocClose;
    cur.focus();
    if (cur.scrollIntoView) cur.scrollIntoView({ block: 'center' });
  }
  function closeToc(refocus) {
    if (tocPanel.hidden) return;
    tocPanel.hidden = true;
    scrim.hidden = true;
    tocBtn.setAttribute('aria-expanded', 'false');
    if (refocus !== false) tocBtn.focus();
  }
  tocBtn.addEventListener('click', openToc);
  tocClose.addEventListener('click', function () { closeToc(); });
  scrim.addEventListener('click', function () { closeToc(); });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!tocPanel.hidden) closeToc();
    else if (!settings.hidden) { setSettings(false); settingsBtn.focus(); }
  });

  /* ---------- 시작 ---------- */
  collectBlocks();
  layout();
  var start = location.hash ? decodeURIComponent(location.hash.slice(1)) : load('reader-page-anchor');
  show(pageOfAnchor(start), false);

  var timer;
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(relayout, 150);
  });
  window.addEventListener('hashchange', function () {
    goTo(decodeURIComponent(location.hash.slice(1)));
  });
  // 글꼴과 그림이 늦게 도착하면 쪽 수가 달라지므로 다시 나눕니다.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  Array.prototype.forEach.call(pages.querySelectorAll('img'), function (img) {
    if (!img.complete) img.addEventListener('load', function () { clearTimeout(timer); timer = setTimeout(relayout, 100); });
  });
})();
