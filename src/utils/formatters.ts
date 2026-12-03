export function formatDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
}

export function formatMonthYear(dateString: string): string {
  try {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
}

export function getExcerpt(text: string, maxLength = 130): string {
  const clean = String(text || '')
    .replace(/==(?:pink:|lavender:|mint:)?(.+?)==/g, '$1')
    .replace(/[#*_>=~]/g, '')
    .trim();
  if (clean.length <= maxLength) return clean;
  return clean.slice(0, maxLength) + '…';
}

/**
 * Enhanced markdown renderer matching original reference behavior with font highlight
 */
export function renderMarkdown(text: string): string {
  if (!text) return '';
  const lines = text.split('\n');
  return lines
    .map((line) => {
      let t = line
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

      // Highlight options
      t = t.replace(/==pink:(.+?)==/g, '<mark class="jf-highlight jf-highlight-pink">$1</mark>');
      t = t.replace(/==lavender:(.+?)==/g, '<mark class="jf-highlight jf-highlight-lavender">$1</mark>');
      t = t.replace(/==mint:(.+?)==/g, '<mark class="jf-highlight jf-highlight-mint">$1</mark>');
      t = t.replace(/==(.+?)==/g, '<mark class="jf-highlight">$1</mark>');

      // Bold & Italic & Strikethrough
      t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      t = t.replace(/\*(.+?)\*/g, '<em>$1</em>');
      t = t.replace(/~~(.+?)~~/g, '<del>$1</del>');

      if (t.startsWith('# ')) {
        return `<h3>${t.slice(2)}</h3>`;
      }
      if (t.startsWith('## ')) {
        return `<h4 style="font-family:'Playfair Display',serif;font-size:20px;margin:18px 0 6px;">${t.slice(3)}</h4>`;
      }
      if (t.startsWith('&gt; ')) {
        return `<blockquote>${t.slice(5)}</blockquote>`;
      }
      if (t.startsWith('- ') || t.startsWith('* ')) {
        return `<p style="margin:4px 0;padding-left:14px">• ${t.slice(2)}</p>`;
      }
      if (/^\d+\.\s/.test(t)) {
        return `<p style="margin:4px 0;padding-left:14px">${t}</p>`;
      }
      return `<p>${t || '&nbsp;'}</p>`;
    })
    .join('');
}
