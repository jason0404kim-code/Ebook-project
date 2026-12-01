(function () {
  var root = document.documentElement;

  function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }

  /* ---------- 읽기 설정 ---------- */
  var settingsBtn = document.getElementById('settings-btn');
  var settings = document.getElementById('settings-panel');

  var size = load('reader-size') || '18';
  var theme = load('reader-theme') || 'auto';

  function applySize(v) {
    root.style.setProperty('--reader-size', v + 'px');
    save('reader-size', v);
  }
  function applyTheme(v) {
    if (v === 'light' || v === 'dark') root.setAttribute('data-theme', v);
    else root.removeAttribute('data-theme');
    save('reader-theme', v);
  }

  settings.querySelectorAll('input[name="size"]').forEach(function (r) {
    r.checked = r.value === size;
    r.addEventListener('change', function () { applySize(r.value); });
  });
  settings.querySelectorAll('input[name="theme"]').forEach(function (r) {
    r.checked = r.value === theme;
    r.addEventListener('change', function () { applyTheme(r.value); });
  });

  function setSettings(open) {
    settings.hidden = !open;
    settingsBtn.setAttribute('aria-expanded', String(open));
  }
  settingsBtn.addEventListener('click', function () { setSettings(settings.hidden); });
  document.addEventListener('click', function (e) {
    if (!settings.hidden && !settings.contains(e.target) && !settingsBtn.contains(e.target)) setSettings(false);
  });

  /* ---------- 목차 서랍 ---------- */
  var tocBtn = document.getElementById('toc-btn');
  var tocPanel = document.getElementById('toc-panel');
  var tocClose = document.getElementById('toc-close');
  var scrim = document.getElementById('scrim');

  function setToc(open) {
    tocPanel.hidden = !open;
    scrim.hidden = !open;
    tocBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      var cur = tocPanel.querySelector('[aria-current="true"]') || tocClose;
      cur.focus();
      if (cur.scrollIntoView) cur.scrollIntoView({ block: 'center' });
    } else {
      tocBtn.focus();
    }
  }
  tocBtn.addEventListener('click', function () { setToc(true); });
  tocClose.addEventListener('click', function () { setToc(false); });
  scrim.addEventListener('click', function () { setToc(false); });
  tocPanel.addEventListener('click', function (e) {
    if (e.target.closest('a')) {
      tocPanel.hidden = true;
      scrim.hidden = true;
      tocBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!tocPanel.hidden) setToc(false);
    else if (!settings.hidden) { setSettings(false); settingsBtn.focus(); }
  });

  /* ---------- 지금 읽는 곳, 진행률 ---------- */
  var title = document.getElementById('topbar-title');
  var fill = document.getElementById('progress-fill');
  var text = document.getElementById('progress-text');
  var chapters = Array.prototype.slice.call(document.querySelectorAll('[data-label]'));
  var works = Array.prototype.slice.call(document.querySelectorAll('.work'));
  var tocLinks = Array.prototype.slice.call(tocPanel.querySelectorAll('a'));
  var ticking = false;

  function lastAbove(list, y) {
    var found = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].getBoundingClientRect().top <= y) found = list[i];
      else break;
    }
    return found;
  }

  function update() {
    ticking = false;
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var pct = max > 0 ? Math.min(100, Math.max(0, Math.round(window.scrollY / max * 100))) : 0;
    fill.style.width = pct + '%';

    var line = 120;
    var ch = lastAbove(chapters, line) || chapters[0];
    var wk = lastAbove(works, line);
    if (wk && !ch.contains(wk)) wk = null;

    var label = ch ? ch.getAttribute('data-label') : '';
    title.textContent = label;
    text.textContent = (label ? label + ' · ' : '') + pct + '%';

    var activeId = wk ? wk.id : (ch ? ch.id : '');
    tocLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + activeId) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });

    if (activeId) save('reader-last', activeId);
  }

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', update);

  // 주소에 위치(#w12 등)가 있으면 그곳으로, 없으면 지난번 읽던 곳으로 갑니다.
  // 글꼴이 늦게 도착하면 줄 길이가 바뀌어 위치가 어긋나므로, 글꼴을 받은 뒤 한 번 더 맞춥니다.
  function jumpTo(id) {
    var el = id && document.getElementById(id);
    if (!el || id === 'top') return;
    root.style.scrollBehavior = 'auto';
    el.scrollIntoView();
    root.style.scrollBehavior = '';
  }
  var target = location.hash ? decodeURIComponent(location.hash.slice(1)) : load('reader-last');
  jumpTo(target);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { jumpTo(target); update(); });
  }
  update();
})();
