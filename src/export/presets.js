// Export presets (BUILD_SPEC F14): Standard Manuscript (DOCX + PDF), Ebook
// (ePub), and Markdown. Section type is inferred from tree depth: a folder at
// the top level becomes a chapter, its documents become scenes.
//
// Note: the spec mentions Pandoc/Typst. Neither binary is installed in this
// environment, so DOCX/PDF/ePub are produced with pure-JS libraries (docx, jspdf)
// and a hand-rolled ePub writer. Markdown export reuses core/mirror.js. This is
// recorded in the assumptions section of BUILD_SPEC.md.

import { stripMarkers } from '../core/schema.js';

// Build a flat list of {chapter, scene} from the Draft root.
export function buildManuscript(project) {
  const chapters = [];
  const roots = project.meta.get('roots');
  const draftId = roots ? roots.get('Draft') : null;
  if (!draftId) return chapters;

  const visit = (id, chapter) => {
    const node = project.getNode(id);
    if (!node) return;
    if (node.type === 'folder') {
      visit(id, { title: node.title || 'Untitled', scenes: [] });
      return;
    }
    // document: belongs to the current chapter, or forms its own chapter
    if (chapter) chapter.scenes.push({ title: node.title || 'Untitled', text: project.content(id) });
    else visit(id, { title: node.title || 'Untitled', scenes: [] });
  };

  // Top-level documents under Draft become chapters; their children are scenes.
  for (const child of project.childrenOf(draftId)) {
    if (child.type === 'folder') {
      const chapter = { title: child.title || 'Untitled', scenes: [] };
      for (const scene of project.childrenOf(child.id)) {
        chapter.scenes.push({ title: scene.title || 'Untitled', text: project.content(scene.id) });
      }
      chapters.push(chapter);
    } else {
      chapters.push({ title: child.title || 'Untitled', scenes: [{ title: child.title || 'Untitled', text: project.content(child.id) }] });
    }
  }
  return chapters;
}

// --- Markdown ---
export function toMarkdown(project) {
  const chapters = buildManuscript(project);
  const out = [];
  for (const ch of chapters) {
    out.push(`# ${ch.title}`);
    for (const sc of ch.scenes) {
      out.push(`## ${sc.title}`);
      out.push(sc.text);
    }
  }
  return out.join('\n\n');
}

// --- DOCX via the docx package ---
export async function toDocx(project) {
  const { Document, Packer, Paragraph, HeadingLevel, TextRun } = await import('docx');
  const chapters = buildManuscript(project);
  const children = [];
  for (const ch of chapters) {
    children.push(new Paragraph({ text: ch.title, heading: HeadingLevel.HEADING_1 }));
    for (const sc of ch.scenes) {
      children.push(new Paragraph({ text: sc.title, heading: HeadingLevel.HEADING_2 }));
      for (const line of sc.text.split('\n')) {
        children.push(new Paragraph({ children: [new TextRun(line)] }));
      }
    }
  }
  const doc = new Document({ sections: [{ children }] });
  return Buffer.from(await Packer.toBase64String(doc) , 'base64');
}

// --- PDF via jsPDF ---
export async function toPdf(project) {
  const { default: jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  const chapters = buildManuscript(project);
  let y = 20;
  for (const ch of chapters) {
    doc.setFontSize(16);
    doc.text(ch.title, 20, y);
    y += 12;
    doc.setFontSize(11);
    for (const sc of ch.scenes) {
      doc.text(sc.title, 20, y); y += 8;
      for (const line of doc.splitTextToSize(sc.text, 170)) {
        if (y > 280) { doc.addPage(); y = 20; }
        doc.text(line, 20, y); y += 6;
      }
      y += 4;
    }
  }
  return doc.output('arraybuffer');
}

// --- ePub (minimal, hand-rolled ZIP of XHTML) ---
export async function toEpub(project) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const chapters = buildManuscript(project);

  const contentDocs = chapters.map((ch, i) => `
    <div xmlns:ns="urn:epub3">
      <h1>${escape(ch.title)}</h1>
      ${ch.scenes.map((sc) => `<h2>${escape(sc.title)}</h2><p>${escape(sc.text).replace(/\n/g, '<br>')}</p>`).join('')}
    </div>`).join('\n');

  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-name="content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`);
  zip.file('content.opf', `<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escape(project.meta.get('title') || 'Untitled')}</dc:title>
    <dc:identifier id="uid">urn:uuid:homer-export</dc:identifier>
  </metadata>
  <manifest>
    ${chapters.map((ch, i) => `<item id="ch${i}" href="chapter${i}.xhtml" media-type="application/xhtml+xml"/>`).join('\n   ')}
  </manifest>
  <spine>${chapters.map((_, i) => `<itemref idref="ch${i}"/>`).join('\n    ')}</spine>
</package>`);
  chapters.forEach((_, i) => {
    zip.file(`chapter${i}.xhtml`, `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${escape(chapters[i].title)}</title></head>
<body>${contentDocs.split('\n').filter(Boolean)[i] || ''}</body></html>`);
  });

  return zip.generateAsync({ type: 'arraybuffer', mimeType: 'application/epub+zip' });
}

function escape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}