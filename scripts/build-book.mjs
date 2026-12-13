// 이북 데이터 만들기: node scripts/build-book.mjs
// 읽는 파일
//   manuscript/draft-v1.md     한글 원고 (작품 본문, 그림, 앞뒤 글)
//   manuscript/draft-en.md     영어 앞뒤 글 (장 순서가 한글 원고와 같아야 함)
//   manuscript/originals.json  작품 원문(영어·타갈로그어)과 타갈로그어 작품의 영어 번역
//   manuscript/works-en.json   작품의 영어 이름·제목
// 만드는 파일
//   site/book-data.js          읽기 화면이 쓰는 데이터 (window.BOOK)
//   site/index.html            소개 페이지의 목차 부분만 바꿈
// 외부 패키지 없이 Node 내장 기능만 씁니다.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (t) => esc(t)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');

// ---------- 마크다운 블록 → HTML ----------
function blocks(L) {
  const out = [];
  let i = 0;
  while (i < L.length) {
    const line = L[i];
    if (!line.trim() || /^---\s*$/.test(line)) { i++; continue; }
    if (line.startsWith('>')) {
      const q = [];
      while (i < L.length && L[i].startsWith('>')) { q.push(L[i].replace(/^>\s?/, '')); i++; }
      const cite = q.length && q[q.length - 1].startsWith('—') ? q.pop().replace(/^—\s*/, '') : null;
      out.push(`<blockquote><p>${q.map(inline).join('<br>')}</p>${cite ? `<cite>${inline(cite)}</cite>` : ''}</blockquote>`);
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < L.length && L[i].startsWith('|')) { rows.push(L[i]); i++; }
      const cells = (r) => r.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
      const body = rows.slice(2).map(cells);
      out.push(`<table><tbody>${body.map((r) => `<tr><th scope="row">${inline(r[0])}</th><td>${inline(r[1] || '')}</td></tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (/^(\d+\.|-)\s/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items = [];
      while (i < L.length && /^(\d+\.|-)\s/.test(L[i])) { items.push(L[i].replace(/^(\d+\.|-)\s+/, '')); i++; }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }
    const h3 = line.match(/^### (.+)$/);
    if (h3) { out.push(`<h3>${inline(h3[1])}</h3>`); i++; continue; }
    const para = [];
    while (i < L.length && L[i].trim() && !/^(>|\||#|---|(\d+\.|-)\s)/.test(L[i])) { para.push(L[i]); i++; }
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return out.join('');
}

// ---------- 원고를 장 단위로 ----------
function chapters(md) {
  md = md.replace(/<!--[\s\S]*?-->/g, '');
  const res = [];
  let cur = null, seenTitle = false;
  for (const line of md.split('\n')) {
    const h1 = line.match(/^# (.+)$/), h2 = line.match(/^## (.+)$/);
    if (h1 && !seenTitle) { seenTitle = true; continue; }
    if (h1 || h2) { cur = { level: h1 ? 1 : 2, title: (h1 || h2)[1].trim(), lines: [] }; res.push(cur); continue; }
    if (cur) cur.lines.push(line);
  }
  return res;
}

// 부 머리말(첫 '###' 전까지)과 작품들로 나누기
function splitPart(lines) {
  const first = lines.findIndex((l) => l.startsWith('### '));
  const head = first < 0 ? lines : lines.slice(0, first);
  const vi = head.findIndex((l) => /^\*[^*].*\*$/.test(l.trim()));
  const verse = vi >= 0 ? head[vi].trim().replace(/^\*|\*$/g, '') : '';
  const intro = head.filter((_, k) => k !== vi);
  const works = [];
  let w = null;
  if (first >= 0) for (const l of lines.slice(first)) {
    const m = l.match(/^### (.+)$/);
    if (m) { w = { title: m[1].trim(), lines: [] }; works.push(w); continue; }
    if (w) w.lines.push(l);
  }
  return { verse, intro, works };
}

// 독립 장을 '###' 단위로 쪽 나누기 (선교 이야기처럼 긴 장)
function splitSections(lines) {
  const parts = [[]];
  for (const l of lines) {
    if (l.startsWith('### ') && parts[parts.length - 1].some((x) => x.trim())) parts.push([]);
    parts[parts.length - 1].push(l);
  }
  return parts;
}

// JPEG 크기
function jpegSize(file) {
  const b = readFileSync(file);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xC0 && marker <= 0xC3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return { w: 3, h: 4 };
}
function img(src, alt) {
  const { w, h } = jpegSize(join(root, 'site', src));
  return { src, alt, w, h };
}

// ---------- 소속 번역 ----------
const ROLE_EN = [
  ['민도로 다음 세대', 'Mindoro Next Generation'],
  ['민도로 예원교회', 'Mindoro Yewon Church'],
  ['라구나 예원교회', 'Laguna Yewon Church'],
  ['중학생', 'Middle school student'],
  ['고등학생', 'High school student'],
  ['대학생', 'College student'],
];
const roleEn = (s) => ROLE_EN.reduce((a, [k, v]) => a.split(k).join(v), s);
// 타갈로그어: manuscript/tl/ (작품 번역 works-*.json, 부 머리말·제목 book.json)
const tlBook = JSON.parse(read('manuscript/tl/book.json'));
const roleTl = (s) => tlBook.roles.reduce((a, [k, v]) => a.split(k).join(v), roleEn(s));
const tlWorks = {};
for (let k = 1; existsSync(join(root, `manuscript/tl/works-${k}.json`)); k++) Object.assign(tlWorks, JSON.parse(read(`manuscript/tl/works-${k}.json`)));
// 팀 문서(그림) 번역: 크게 보기에서 보여 줍니다.
const docBlocks = (bl) => bl.map((b) => b.h ? `<h4>${esc(b.h)}</h4>` : b.q ? `<p><b>${esc(b.q)}</b></p>` : `<p>${esc(b.p)}</p>`).join('');
const teamDocs = { en: JSON.parse(read('manuscript/docs/team-docs.en.json')), tl: JSON.parse(read('manuscript/docs/team-docs.tl.json')) };

// ---------- 읽기 ----------
const ko = chapters(read('manuscript/draft-v1.md'));
const en = chapters(read('manuscript/draft-en.md'));
const originals = JSON.parse(read('manuscript/originals.json'));
const worksEn = JSON.parse(read('manuscript/works-en.json'));
if (ko.length !== en.length) throw new Error(`장 수가 다릅니다: 한글 ${ko.length}, 영어 ${en.length}`);

const paras = (arr) => arr.map((p) => `<p>${inline(p)}</p>`).join('');
const poem = (arr) => `<p>${arr.map(inline).join('<br>')}</p>`;

// 책 구성: 표지 → 속표지 → 선교 이야기(2쪽, mission.json) → 1·2·3부 → 뒤표지
// 원고의 여는 글·선교 이야기·닫는 글·함께한 가지들은 책에 넣지 않습니다.
const mission = JSON.parse(read('manuscript/mission.json'));
const pages = [
  { k: 'cover', id: 'cover' },
  { k: 'title', id: 'top' },
  { k: 'mission', id: 'mission', data: mission.mission },
  { k: 'messages', id: 'messages', data: mission.messages },
];
// 책의 짜임(1·2·3부와 그 안의 묶음)은 manuscript/chapters.json.
// 민도로·라구나 작품(w01~w28)은 원고에서 읽어 두었다가 chapters.json이 부르는 자리에 넣습니다.
const book2 = JSON.parse(read('manuscript/chapters.json'));
const chPage = (c) => ({ k: 'chapter', id: c.id, no: c.no, title: c.title, sub: c.sub });
const jumps = [
  { id: 'mission', label: { ko: '선교 이야기', en: 'The Mission', tl: 'Ang Misyon' } },
];
let workNo = 0;
const localWorks = {};

ko.forEach((ch, ci) => {
  const ech = en[ci];
  const part = ch.title.match(/^(\d)부\.\s*(.+)$/);
  if (part) {
    const n = part[1];
    const kp = splitPart(ch.lines), ep = splitPart(ech.lines);
    const emName = ech.title.replace(/^Part \d\.\s*/, '');
    const id = `part-${n}`;
    const tp = tlBook.parts[n];
    for (const wk of kp.works) {
      workNo++;
      const wid = `w${String(workNo).padStart(2, '0')}`;
      const L = [...wk.lines];
      const bi = L.findIndex((l) => /^\*\*.+\*\*\s·/.test(l));
      const bm = bi >= 0 ? L[bi].match(/^\*\*(.+?)\*\*\s·\s(.+)$/) : null;
      if (bi >= 0) L.splice(bi, 1);
      const ni = L.findIndex((l) => /^\*원문:.+\*$/.test(l.trim()));
      if (ni >= 0) L.splice(ni, 1);
      const imgsKo = [];
      for (let k = L.length - 1; k >= 0; k--) {
        const m = L[k].match(/^!\[(.*)\]\((.+)\)\s*$/);
        if (m) { imgsKo.unshift(img(m[2], m[1])); L.splice(k, 1); }
      }
      // 원문 그림: images/w12a-o.jpg 처럼 '-o'가 붙은 파일이 있으면 그것을 씁니다.
      const imgsOrig = imgsKo.map((im) => {
        const o = im.src.replace(/\.jpg$/, '-o.jpg');
        return existsSync(join(root, 'site', o)) ? img(o, im.alt) : im;
      });
      const o = originals[wid];
      if (!o) throw new Error(`${wid} 원문이 없습니다`);
      const isPoem = wid === 'w08';
      const fmt = isPoem ? poem : paras;
      const role = bm ? bm[2] : '';
      const tw = tlWorks[wid];
      if (o.lang !== 'tl' && !tw) throw new Error(`${wid} 타갈로그어 번역이 없습니다`);
      const page = {
        k: 'work', id: wid, part: +n,
        title: { ko: wk.title, en: worksEn[wid].title, tl: tw ? tw.title : tlBook.titles[wid] },
        name: { ko: bm ? bm[1] : '', en: worksEn[wid].name, tl: worksEn[wid].name },
        role: { ko: role, en: roleEn(role), tl: roleTl(role) },
        img: { ko: imgsKo, orig: imgsOrig },
        orig: o.lang,
        transcribed: !!o.transcribed,
        text: {
          ko: blocks(L),
          orig: fmt(o.paras),
          en: o.lang === 'en' ? fmt(o.paras) : fmt(o.en || []),
          tl: o.lang === 'tl' ? fmt(o.paras) : fmt(tw.paras),
        },
      };
      localWorks[wid] = page;
    }
  }
});
// ---------- 1·2·3부 ----------
const pick = (o, l) => (o && (o[l] || o.ko)) || '';
const usedWorks = new Set();
for (const c2 of book2.parts) {
pages.push(chPage(c2));
const ch2Jump = { id: c2.id, label: { ko: `${c2.no.ko} ${c2.title.ko}`, en: `${c2.no.en} · ${c2.title.en}`, tl: `${c2.no.tl} · ${c2.title.tl}` }, children: [] };
jumps.push(ch2Jump);
for (const sec of c2.sections) {
  const sn = ch2Jump.children.length + 1;
  if (c2.sections.length > 1) ch2Jump.children.push({ id: sec.id, label: { ko: `${sn}. ${sec.no.ko}`, en: `${sn}. ${sec.no.en}`, tl: `${sn}. ${sec.no.tl}` } });
  pages.push({
    k: 'part', id: sec.id, n: sec.id,
    no: sec.no, title: sec.title, verse: sec.verse,
    html: { ko: `<p>${esc(sec.intro.ko)}</p>`, en: `<p>${esc(sec.intro.en)}</p>`, tl: `<p>${esc(sec.intro.tl)}</p>` },
  });
  for (const it of sec.items) {
    if (it.k === 'w') {
      const w = localWorks[it.id];
      if (!w) throw new Error(`${it.id} 작품이 원고에 없습니다`);
      usedWorks.add(it.id);
      pages.push({ ...w, part: sec.id });
    } else if (it.k === 'poster') {
      // 라구나 작품: 직접 꾸민 쪽을 그대로(한국어판 그림 / 영어 원본 그림), 따로 글은 넣지 않음
      // work가 없으면(원고에 따로 없는 작품) chapters.json에 적은 제목·이름·소속을 씁니다.
      const w = it.work ? localWorks[it.work] : { title: it.title, name: it.name, role: it.role };
      if (!w) throw new Error(`${it.work} 작품이 원고에 없습니다`);
      if (it.work) usedWorks.add(it.work);
      const pid = it.work || it.id;
      const per = it.layout === 'two' ? 2 : 1;
      const total = Math.ceil(it.images.length / per);
      const by = { ko: `${w.name.ko} · ${w.role.ko}`, en: `${w.name.en} · ${w.role.en}`, tl: `${w.name.tl} · ${w.role.tl}` };
      for (let i = 0; i < total; i++) {
        pages.push({
          k: 'doc', id: i === 0 ? pid : `${pid}-${i + 1}`, group: pid, n: i + 1, total,
          title: w.title, by, layout: it.layout, poster: true,
          imgs: {
            ko: it.images.slice(i * per, i * per + per).map((f) => img('images/' + f, '')),
            orig: it.imagesOrig.slice(i * per, i * per + per).map((f) => img('images/' + f, '')),
          },
        });
      }
    } else if (it.k === 'doc') {
      const per = it.layout === 'two' ? 2 : 1;
      const total = Math.ceil(it.images.length / per);
      for (let i = 0; i < total; i++) {
        pages.push({
          k: 'doc', id: i === 0 ? it.id : `${it.id}-${i + 1}`, group: it.id, n: i + 1, total,
          title: it.title, by: it.by, layout: it.layout,
          trans: { en: docBlocks(teamDocs.en[it.id]), tl: docBlocks(teamDocs.tl[it.id]) },
          imgs: it.images.slice(i * per, i * per + per).map((f) => img('images/ch2/' + f, '')),
        });
      }
    } else if (it.k === 'pending') {
      pages.push({ k: 'pending', id: it.id, title: it.title, by: it.by, file: it.file });
    } else if (it.k === 'video') {
      pages.push({ k: 'video', id: it.id, title: it.title, name: it.name, role: it.role, src: it.src, poster: it.poster, w: it.w, h: it.h, text: it.text });
    } else if (it.k === 'essay') {
      // 긴 글: 문단·소제목·인용·사진을 차례대로. 쪽 나누기는 읽기 화면이 합니다.
      const essayHtml = (src) => {
      const e = JSON.parse(read(src));
      const CW = 352, GAP = 6;
      const html = [];
      let row = [];
      const flushRow = () => {
        if (!row.length) return;
        const n = row.length, w = (CW - GAP * (n - 1)) / n;
        html.push(`<div class="ess-imgs">${row.map((f) => { const m = img('images/' + f, ''); const h = Math.round(w * m.h / m.w); return `<img src="${m.src}" alt="" width="${m.w}" height="${m.h}" style="width:${Math.floor(w)}px;height:${h}px">`; }).join('')}</div>`);
        row = [];
      };
      for (const bl of e.blocks) {
        if (bl.img) { row.push(bl.img); if (row.length === 2) flushRow(); continue; }
        flushRow();
        if (bl.h) html.push(`<h4>${esc(bl.h)}</h4>`);
        else if (bl.q) html.push(`<blockquote><p>${esc(bl.q)}</p></blockquote>`);
        else html.push(`<p>${esc(bl.p)}</p>`);
      }
      flushRow();
      return { title: e.title, html: html.join('') };
      };
      const ek = essayHtml(it.src), ee = essayHtml(it.src.replace(/\.json$/, '.en.json')), et = essayHtml(it.src.replace(/\.json$/, '.tl.json'));
      const title = it.title || { ko: ek.title, en: it.titleEn, tl: it.titleTl };
      pages.push({ k: 'essay', id: it.id, title, name: it.name, role: it.role, html: { ko: ek.html, en: ee.html, tl: et.html } });
    } else if (it.k === 'work') {
      const ims = it.images.map((im) => ({ ko: img('images/' + im.src, im.alt.ko), en: img('images/' + im.src, im.alt.en), tl: img('images/' + im.src, im.alt.tl || im.alt.en) }));
      pages.push({
        k: 'work', id: it.id, part: sec.id, layout: it.layout,
        title: it.title, name: it.name, role: it.role,
        img: { ko: ims.map((x) => x.ko), orig: ims.map((x) => x.en), tl: ims.map((x) => x.tl) },
        orig: 'ko', transcribed: false,
        text: { ko: it.text.ko, en: it.text.en, orig: it.text.en, tl: it.text.tl },
      });
    }
  }
}
}
const missing = Object.keys(localWorks).filter((k) => !usedWorks.has(k));
if (missing.length) throw new Error(`책에 넣지 않은 작품: ${missing.join(', ')}`);
pages.push({ k: 'end', id: 'end', data: mission.end });

const book = { pages, jumps };
writeFileSync(join(root, 'site/book-data.js'),
  '// scripts/build-book.mjs가 만든 파일입니다. 직접 고치지 말고 원고를 고친 뒤 다시 만드세요.\n'
  + 'window.BOOK = ' + JSON.stringify(book) + ';\n');

// ---------- 소개 페이지 목차 ----------
const indexToc = pages.filter((p) => p.k === 'part').map((p) => {
  const works = pages.filter((w) => w.k === 'work' && w.part === p.n);
  return `        <div class="toc-part">
          <h3><a href="read.html#${p.id}">${esc(p.no.ko)} · ${esc(p.title.ko)}</a></h3>
          <p class="toc-verse">${esc(p.verse.ko)}</p>
          <ol class="toc-list">
${works.map((w) => `            <li><a href="read.html#${w.id}"><span class="toc-title">${esc(w.title.ko)}</span><span class="toc-name">${esc(w.name.ko)}</span></a></li>`).join('\n')}
          </ol>
        </div>`;
}).join('\n');
const idxPath = join(root, 'site/index.html');
writeFileSync(idxPath, readFileSync(idxPath, 'utf8')
  .replace(/<!-- toc:start -->[\s\S]*<!-- toc:end -->/, `<!-- toc:start -->\n${indexToc}\n<!-- toc:end -->`));

console.log(`쪽 ${pages.length}개(작품 ${workNo}편)를 만들었습니다.`);
