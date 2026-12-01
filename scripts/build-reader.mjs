// 원고(manuscript/draft-v1.md)를 읽기 화면(site/read.html)으로 바꾸고,
// 소개 페이지(site/index.html)의 목차를 채웁니다.
// 실행: node scripts/build-reader.mjs
// 외부 패키지 없이 Node 내장 기능만 씁니다.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'manuscript/draft-v1.md');
const READ_TEMPLATE = join(root, 'site/read.template.html');
const READ_OUT = join(root, 'site/read.html');
const INDEX = join(root, 'site/index.html');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
}

// 원고에서 HTML 주석(편집용 메모)을 지웁니다.
const md = readFileSync(SRC, 'utf8').replace(/<!--[\s\S]*?-->/g, '');

// ---------- 1. 원고를 큰 단위(장)로 나누기 ----------
// '# ' = 부 제목, '## ' = 여는 글 같은 독립 장. 맨 앞 '# ' 하나는 책 제목.
const lines = md.split('\n');
const chapters = [];
let current = null;
let titleSeen = false;

for (const line of lines) {
  const h1 = line.match(/^# (.+)$/);
  const h2 = line.match(/^## (.+)$/);
  if (h1 && !titleSeen) { titleSeen = true; current = null; continue; }
  if (h1 || h2) {
    current = { level: h1 ? 1 : 2, title: (h1 || h2)[1].trim(), lines: [] };
    chapters.push(current);
    continue;
  }
  if (current) current.lines.push(line);
}

function chapterId(ch, i) {
  const t = ch.title;
  const part = t.match(/^(\d)부/);
  if (part) return `part-${part[1]}`;
  if (t.startsWith('여는 글')) return 'opening';
  if (t.startsWith('선교 이야기')) return 'story';
  if (t.startsWith('닫는 글')) return 'closing';
  if (t.startsWith('함께한')) return 'people';
  return `ch-${i}`;
}

// ---------- 2. 블록 단위 변환 ----------
function renderBlocks(blockLines) {
  const out = [];
  let i = 0;
  const L = blockLines;

  while (i < L.length) {
    const line = L[i];

    if (!line.trim() || /^---\s*$/.test(line)) { i++; continue; }

    // 인용
    if (line.startsWith('>')) {
      const q = [];
      while (i < L.length && L[i].startsWith('>')) { q.push(L[i].replace(/^>\s?/, '')); i++; }
      const cite = q.length && q[q.length - 1].startsWith('—') ? q.pop().replace(/^—\s*/, '') : null;
      out.push(`<blockquote><p>${q.map(inline).join('<br>')}</p>${cite ? `<cite>${inline(cite)}</cite>` : ''}</blockquote>`);
      continue;
    }

    // 표
    if (line.startsWith('|')) {
      const rows = [];
      while (i < L.length && L[i].startsWith('|')) { rows.push(L[i]); i++; }
      const cells = (r) => r.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th scope="col">${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, j) => j === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }

    // 목록
    if (/^(\d+\.|-)\s/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items = [];
      while (i < L.length && /^(\d+\.|-)\s/.test(L[i])) { items.push(L[i].replace(/^(\d+\.|-)\s+/, '')); i++; }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }

    // 소제목 (작품이 아닌 '###', 예: 선교 이야기 안)
    const h3 = line.match(/^### (.+)$/);
    if (h3) { out.push(`<h3>${inline(h3[1])}</h3>`); i++; continue; }

    // 문단: 빈 줄 전까지. 줄바꿈이 있으면 시처럼 <br>로 잇습니다.
    const para = [];
    while (i < L.length && L[i].trim() && !/^(>|\||#|---|(\d+\.|-)\s)/.test(L[i])) { para.push(L[i]); i++; }
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return out.join('\n');
}

// ---------- 그림 ----------
// JPEG 파일 머리에서 가로·세로 크기를 읽어, 그림이 늦게 떠도 화면이 밀리지 않게 합니다.
function jpegSize(file) {
  const b = readFileSync(file);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xC0 && marker <= 0xC3) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

function renderFigure(images, title) {
  if (!images.length) return '';
  const many = images.length > 1;
  const items = images.map((im, k) => {
    const size = jpegSize(join(root, 'site', im.src));
    const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
    const label = `${title} 그림${many ? ` ${k + 1}` : ''} 크게 보기`;
    return `<a class="art-link" href="${esc(im.src)}" target="_blank" rel="noopener" aria-label="${esc(label)}"><img src="${esc(im.src)}" alt="${esc(im.alt)}"${dims} loading="lazy" decoding="async"></a>`;
  }).join('\n');
  return `<figure class="art${many ? ` art-${images.length}` : ''}">
${items}
</figure>`;
}

// ---------- 3. 부(part) 안의 작품 나누기 ----------
let workNo = 0;
const toc = [];

function renderChapter(ch, i) {
  const id = chapterId(ch, i);
  const isPart = ch.level === 1;
  const entry = { id, title: ch.title, works: [], verse: '' };
  toc.push(entry);

  if (!isPart) {
    return `<section class="chapter" id="${id}" data-label="${esc(ch.title)}">
<header class="chapter-head"><h2>${inline(ch.title)}</h2></header>
<div class="prose">${renderBlocks(ch.lines)}</div>
</section>`;
  }

  // 부 머리말: 첫 '###' 전까지
  const firstWork = ch.lines.findIndex((l) => l.startsWith('### '));
  const introLines = ch.lines.slice(0, firstWork);
  const verseIdx = introLines.findIndex((l) => /^\*[^*].*\*$/.test(l.trim()));
  if (verseIdx >= 0) {
    entry.verse = introLines[verseIdx].trim().replace(/^\*|\*$/g, '');
    introLines.splice(verseIdx, 1);
  }

  const works = [];
  let w = null;
  for (const l of ch.lines.slice(firstWork)) {
    const m = l.match(/^### (.+)$/);
    if (m) { w = { title: m[1].trim(), lines: [] }; works.push(w); continue; }
    if (w) w.lines.push(l);
  }

  const [partNo, partName] = ch.title.split('. ');
  const worksHtml = works.map((wk) => {
    workNo++;
    const wid = `w${String(workNo).padStart(2, '0')}`;
    const body = [...wk.lines];
    let byline = '';
    let note = '';
    const bi = body.findIndex((l) => /^\*\*.+\*\*\s·/.test(l));
    if (bi >= 0) { byline = body[bi]; body.splice(bi, 1); }
    const ni = body.findIndex((l) => /^\*원문:.+\*$/.test(l.trim()));
    if (ni >= 0) { note = body[ni].trim().replace(/^\*|\*$/g, ''); body.splice(ni, 1); }

    // 그림: ![설명](images/w01.jpg)
    const images = [];
    for (let k = body.length - 1; k >= 0; k--) {
      const im = body[k].match(/^!\[(.*)\]\((.+)\)\s*$/);
      if (im) { images.unshift({ alt: im[1], src: im[2] }); body.splice(k, 1); }
    }
    const bm = byline.match(/^\*\*(.+?)\*\*\s·\s(.+)$/);
    const name = bm ? bm[1] : '';
    const role = bm ? bm[2] : '';
    entry.works.push({ id: wid, title: wk.title, name: name.replace(/\s*\(.+\)$/, '') });

    return `<article class="work" id="${wid}" aria-labelledby="${wid}-t">
<header class="work-head">
<h3 id="${wid}-t">${inline(wk.title)}</h3>
<p class="byline"><span class="by-name">${inline(name)}</span><span class="by-role">${inline(role)}</span>${note ? `<span class="by-note">${inline(note)}</span>` : ''}</p>
</header>
${renderFigure(images, wk.title)}
<div class="prose">${renderBlocks(body)}</div>
</article>`;
  }).join('\n');

  return `<section class="chapter part" id="${id}" data-label="${esc(partNo + ' ' + (partName || ''))}">
<header class="part-head">
<p class="part-no">${inline(partNo)}</p>
<h2>${inline(partName || '')}</h2>
${entry.verse ? `<p class="part-verse">${inline(entry.verse)}</p>` : ''}
<div class="prose part-intro">${renderBlocks(introLines)}</div>
</header>
${worksHtml}
</section>`;
}

const chaptersHtml = chapters.map(renderChapter);

// 장 끝마다 다음 장으로 가는 버튼
const withNav = chaptersHtml.map((html, i) => {
  const next = toc[i + 1];
  const prev = toc[i - 1];
  const nav = `<nav class="chapter-nav" aria-label="장 이동">
${prev ? `<a class="btn btn-secondary" href="#${prev.id}">← ${esc(prev.title.replace(/^\d부\.\s*/, ''))}</a>` : '<span></span>'}
${next ? `<a class="btn btn-primary" href="#${next.id}">다음: ${esc(next.title.replace(/^\d부\.\s*/, ''))} →</a>` : '<a class="btn btn-primary" href="index.html#share-title">다 읽었어요 · 나누기</a>'}
</nav>`;
  return html.replace(/<\/section>\s*$/, `${nav}\n</section>`);
});

// 읽기 화면 목차(서랍)
const drawerToc = toc.map((c) => `<li><a href="#${c.id}">${esc(c.title)}</a>${c.works.length ? `<ol>${c.works.map((w) => `<li><a href="#${w.id}">${esc(w.title)}</a></li>`).join('')}</ol>` : ''}</li>`).join('\n');

const template = readFileSync(READ_TEMPLATE, 'utf8');
writeFileSync(READ_OUT, template
  .replace('<!-- content -->', withNav.join('\n'))
  .replace('<!-- toc -->', drawerToc));

// 소개 페이지 목차: 세 부와 작품만
const indexToc = toc.filter((c) => c.works.length).map((c) => {
  const [no, name] = c.title.split('. ');
  return `        <div class="toc-part">
          <h3><a href="read.html#${c.id}">${esc(no)} · ${esc(name)}</a></h3>
          <p class="toc-verse">${esc(c.verse)}</p>
          <ol class="toc-list">
${c.works.map((w) => `            <li><a href="read.html#${w.id}"><span class="toc-title">${esc(w.title)}</span><span class="toc-name">${esc(w.name)}</span></a></li>`).join('\n')}
          </ol>
        </div>`;
}).join('\n');

const index = readFileSync(INDEX, 'utf8');
writeFileSync(INDEX, index.replace(/<!-- toc:start -->[\s\S]*<!-- toc:end -->/, `<!-- toc:start -->\n${indexToc}\n<!-- toc:end -->`));

console.log(`장 ${toc.length}개, 작품 ${workNo}편을 만들었습니다.`);
