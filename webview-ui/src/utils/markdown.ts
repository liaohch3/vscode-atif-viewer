import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';
import { Marked, Renderer, type Tokens } from 'marked';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const renderer = new Renderer();

renderer.code = ({ text, lang }: Tokens.Code): string => {
  const cleanLang = (lang || '').trim().split(/\s+/)[0];
  let highlighted: string;
  try {
    if (cleanLang && hljs.getLanguage(cleanLang)) {
      highlighted = hljs.highlight(text, { language: cleanLang }).value;
    } else {
      highlighted = hljs.highlightAuto(text).value;
    }
  } catch {
    highlighted = escapeHtml(text);
  }
  const langLabel = cleanLang
    ? `<div class="md-code-lang">${escapeHtml(cleanLang)}</div>`
    : '';
  return `<div class="md-code-wrap">${langLabel}<pre class="hljs"><code>${highlighted}</code></pre></div>`;
};

const markedInstance = new Marked({
  gfm: true,
  breaks: true,
  renderer,
});

export function renderSafeMarkdown(text: string): string {
  const rawHtml = markedInstance.parse(text, { async: false });
  return DOMPurify.sanitize(typeof rawHtml === 'string' ? rawHtml : '', {
    USE_PROFILES: { html: true },
    FORBID_ATTR: ['style'],
    ADD_ATTR: ['target', 'rel'],
  });
}
