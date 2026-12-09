import { HtmlFragment, HtmlValidationResult } from '../types/game';

const BALLOON_PALETTE = [
  '#4f46e5', // indigo-600
  '#0284c7', // sky-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#e11d48', // rose-600
  '#7c3aed', // violet-600
  '#0d9488', // teal-600
  '#2563eb', // blue-600
];

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

function normalizeFragmentText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function describeFragmentHint(code: string, kind: HtmlFragment['kind'], tagName?: string): string {
  const lower = code.toLowerCase();
  if (kind === 'doctype') return 'Always goes first: tells the browser to use HTML5 standards mode.';
  if (kind === 'style') return 'Contains CSS styling rules inside the <head> or document.';
  if (kind === 'script') return 'Contains JavaScript logic, usually placed at the end of <body>.';
  if (kind === 'comment') return 'HTML comment block documenting nearby structure.';
  if (tagName === 'html' && kind === 'open-tag') return 'Root <html> opening tag wraps <head> and <body>.';
  if (tagName === 'html' && kind === 'close-tag') return 'Final closing </html> tag ends the HTML document.';
  if (tagName === 'head' && kind === 'open-tag') return '<head> holds page metadata, title, and <style> before <body>.';
  if (tagName === 'head' && kind === 'close-tag') return 'Closes </head> right before <body> opens.';
  if (tagName === 'body' && kind === 'open-tag') return '<body> opens after </head> and holds visible page content.';
  if (tagName === 'body' && kind === 'close-tag') return '</body> closes all visible page content before </html>.';
  if (kind === 'open-tag' && tagName) return `Opening <${tagName}> tag starts a container block.`;
  if (kind === 'close-tag' && tagName) return `Closing </${tagName}> tag ends its matching <${tagName}> block.`;
  if (kind === 'void-tag' && tagName) {
    if (lower.includes('charset')) return 'Character encoding <meta> goes inside <head>.';
    if (lower.includes('viewport')) return 'Responsive viewport <meta> goes inside <head>.';
    return `Self-closing <${tagName}> element requires no closing tag.`;
  }
  if (tagName) return `Complete <${tagName}> element in the document flow.`;
  return 'HTML content fragment.';
}

/**
 * Checks whether the supplied HTML text contains at least basic parseable markup.
 */
export function validateHtmlInputForGame(rawHtml: string): { ok: boolean; error?: string } {
  const trimmed = (rawHtml || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste HTML code or click "Auto Fill Code" first.' };
  }
  if (trimmed.length > 15000) {
    return { ok: false, error: 'HTML input is too large for a single round (maximum 15,000 characters).' };
  }
  const hasTag = /<[a-zA-Z!][^>]*>/.test(trimmed);
  if (!hasTag) {
    return { ok: false, error: 'No valid HTML tags found. Include tags like <h1>...</h1> or <!DOCTYPE html>.' };
  }
  return { ok: true };
}

interface RawToken {
  code: string;
  kind: HtmlFragment['kind'];
  tagName?: string;
}

/**
 * Tokenizes supplied HTML cleanly into meaningful structural fragments while
 * preserving the user's exact code fragments without altering or corrupting them.
 */
export function parseHtmlIntoFragments(rawHtml: string): HtmlFragment[] {
  const input = (rawHtml || '').trim();
  if (!input) return [];

  const tokens: RawToken[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    // Skip leading whitespace between tokens cleanly
    while (cursor < input.length && /\s/.test(input[cursor])) {
      cursor++;
    }
    if (cursor >= input.length) break;

    if (input[cursor] === '<') {
      // 1. Comment <!-- ... -->
      if (input.startsWith('<!--', cursor)) {
        const endComment = input.indexOf('-->', cursor + 4);
        const end = endComment === -1 ? input.length : endComment + 3;
        tokens.push({
          code: input.slice(cursor, end).trim(),
          kind: 'comment',
        });
        cursor = end;
        continue;
      }

      // 2. DOCTYPE
      if (/^<!doctype\b/i.test(input.slice(cursor, cursor + 15))) {
        const endDoc = input.indexOf('>', cursor);
        const end = endDoc === -1 ? input.length : endDoc + 1;
        tokens.push({
          code: input.slice(cursor, end).trim(),
          kind: 'doctype',
          tagName: '!doctype',
        });
        cursor = end;
        continue;
      }

      // 3. <style>...</style> kept as cohesive style block
      const styleStartMatch = input.slice(cursor).match(/^<style\b[^>]*>/i);
      if (styleStartMatch) {
        const closeIdx = input.toLowerCase().indexOf('</style>', cursor + styleStartMatch[0].length);
        const end = closeIdx === -1 ? input.length : closeIdx + 8;
        tokens.push({
          code: input.slice(cursor, end).trim(),
          kind: 'style',
          tagName: 'style',
        });
        cursor = end;
        continue;
      }

      // 4. <script>...</script> kept as cohesive script block
      const scriptStartMatch = input.slice(cursor).match(/^<script\b[^>]*>/i);
      if (scriptStartMatch) {
        const closeIdx = input.toLowerCase().indexOf('</script>', cursor + scriptStartMatch[0].length);
        const end = closeIdx === -1 ? input.length : closeIdx + 9;
        tokens.push({
          code: input.slice(cursor, end).trim(),
          kind: 'script',
          tagName: 'script',
        });
        cursor = end;
        continue;
      }

      // 5. Generic opening, closing, or self-closing tag
      const gtIdx = input.indexOf('>', cursor);
      if (gtIdx === -1) {
        tokens.push({ code: input.slice(cursor).trim(), kind: 'text' });
        break;
      }

      const tagText = input.slice(cursor, gtIdx + 1).trim();
      cursor = gtIdx + 1;

      const closeMatch = tagText.match(/^<\/\s*([a-zA-Z0-9-]+)\s*>$/);
      if (closeMatch) {
        tokens.push({
          code: tagText,
          kind: 'close-tag',
          tagName: closeMatch[1].toLowerCase(),
        });
        continue;
      }

      const openMatch = tagText.match(/^<\s*([a-zA-Z0-9-]+)/);
      const tagName = openMatch ? openMatch[1].toLowerCase() : undefined;
      const isSelfClosing = tagText.endsWith('/>') || (tagName ? VOID_TAGS.has(tagName) : false);

      if (isSelfClosing) {
        tokens.push({
          code: tagText,
          kind: 'void-tag',
          tagName,
        });
        continue;
      }

      // Check if this opening tag immediately wraps plain text (no nested child tags) followed by its own closing tag
      // e.g. <h1>Hello</h1>, <title>Document</title>, <p>Text</p>, <button>Go</button>, <td>Data</td>
      const afterTag = input.slice(cursor);
      if (tagName) {
        const inlineLeafRegex = new RegExp(`^([^<]*)</\\s*${tagName}\\s*>`, 'i');
        const leafMatch = afterTag.match(inlineLeafRegex);
        if (leafMatch) {
          const innerText = leafMatch[1];
          // Keep compact inline elements together if concise (<= 110 chars), otherwise split cleanly
          const fullLeaf = `${tagText}${innerText}</${tagName}>`;
          const exactCloseEnd = cursor + leafMatch[0].length;
          const exactSourceLeaf = tagText + input.slice(cursor, exactCloseEnd);
          if (exactSourceLeaf.length <= 120 && !innerText.includes('\n\n')) {
            tokens.push({
              code: exactSourceLeaf.replace(/\s+/g, ' ').trim(),
              kind: 'element',
              tagName,
            });
            cursor = exactCloseEnd;
            continue;
          }
          void fullLeaf;
        }
      }

      tokens.push({
        code: tagText,
        kind: 'open-tag',
        tagName,
      });
    } else {
      // Plain text content before the next tag
      const nextTagIdx = input.indexOf('<', cursor);
      const end = nextTagIdx === -1 ? input.length : nextTagIdx;
      const textVal = input.slice(cursor, end).trim();
      if (textVal) {
        tokens.push({ code: textVal, kind: 'text' });
      }
      cursor = end;
    }
  }

  // If a very small document only produced 1-2 leaf fragments, expand container leaves if possible
  // so gameplay always has interactive pieces when code is short
  let finalTokens = tokens;
  if (finalTokens.length < 3) {
    const expanded: RawToken[] = [];
    for (const tok of finalTokens) {
      if (tok.kind === 'element' && tok.tagName) {
        const m = tok.code.match(/^(<[^>]+>)([^<]+)(<\/[^>]+>)$/);
        if (m) {
          expanded.push({ code: m[1].trim(), kind: 'open-tag', tagName: tok.tagName });
          expanded.push({ code: m[2].trim(), kind: 'text' });
          expanded.push({ code: m[3].trim(), kind: 'close-tag', tagName: tok.tagName });
          continue;
        }
      }
      expanded.push(tok);
    }
    finalTokens = expanded;
  }

  // If an extremely large pasted snippet produced > 18 tokens, gently merge adjacent same-type small elements
  // while keeping structural skeleton tags separated, capped around 16 balloons for clean viewport playability.
  if (finalTokens.length > 18) {
    const compacted: RawToken[] = [];
    let i = 0;
    while (i < finalTokens.length) {
      const curr = finalTokens[i];
      const next = finalTokens[i + 1];
      if (
        compacted.length + (finalTokens.length - i) > 16 &&
        next &&
        curr.kind === 'element' &&
        next.kind === 'element' &&
        curr.code.length + next.code.length < 95
      ) {
        compacted.push({
          code: `${curr.code}\n${next.code}`,
          kind: 'element',
          tagName: curr.tagName,
        });
        i += 2;
        continue;
      }
      compacted.push(curr);
      i += 1;
    }
    finalTokens = compacted;
  }

  // Spread horizontal positions evenly with gentle organic variation across the sky canvas
  const total = finalTokens.length || 1;
  return finalTokens.map((tok, index) => {
    const slotPercent = 8 + ((index % 6) / 6) * 76 + ((index * 7) % 9);
    const clampedX = Math.max(6, Math.min(84, slotPercent));
    return {
      id: `frag-${index}-${Math.abs(hashString(tok.code + index)).toString(36)}`,
      orderIndex: index,
      code: tok.code,
      normalized: normalizeFragmentText(tok.code),
      kind: tok.kind,
      tagName: tok.tagName,
      hint: describeFragmentHint(tok.code, tok.kind, tok.tagName),
      balloonColor: BALLOON_PALETTE[index % BALLOON_PALETTE.length],
      floatDurationSec: 5.5 + (index % 4) * 1.1,
      floatDelaySec: (index % 5) * 0.45,
      xPercent: total <= 4 ? 14 + index * 20 : clampedX,
    };
  });
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h;
}

/**
 * Shuffles fragments deterministically/unbiasedly so the arrangement challenge
 * doesn't start already solved when >= 2 distinct fragments exist.
 */
export function shuffleFragmentsForChallenge(fragments: HtmlFragment[]): HtmlFragment[] {
  const copy = [...fragments];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const alreadySolved =
    copy.length > 1 &&
    copy.every((f, idx) => f.normalized === fragments[idx].normalized);

  if (alreadySolved) {
    // Rotate by 1 to guarantee at least one move is needed
    const first = copy.shift();
    if (first) copy.push(first);
  }
  return copy;
}

/**
 * Validates the student's arranged fragments against the expected HTML sequence
 * AND checks HTML tag nesting rules (opening/closing tag balance, doctype/head/body placement).
 */
export function validateFragmentArrangement(
  arranged: HtmlFragment[],
  expected: HtmlFragment[]
): HtmlValidationResult {
  if (expected.length === 0 || arranged.length !== expected.length) {
    return {
      valid: false,
      accuracy: 0,
      wrongIndices: arranged.map((_, i) => i),
      feedbackTitle: 'Incomplete HTML fragments',
      feedbackDetails: ['Collect and include every required fragment before submitting your answer.'],
      structureSummary: '',
    };
  }

  const wrongIndices: number[] = [];
  let correctSlots = 0;
  const feedbackDetails: string[] = [];

  for (let i = 0; i < expected.length; i++) {
    if (arranged[i].normalized === expected[i].normalized) {
      correctSlots++;
    } else {
      wrongIndices.push(i);
    }
  }

  // Structural HTML Tag Stack Verification for clear educational feedback
  const openStack: Array<{ tag: string; pos: number }> = [];
  const docIdx = arranged.findIndex((f) => f.kind === 'doctype');
  const htmlOpenIdx = arranged.findIndex((f) => f.kind === 'open-tag' && f.tagName === 'html');
  const headOpenIdx = arranged.findIndex((f) => f.kind === 'open-tag' && f.tagName === 'head');
  const headCloseIdx = arranged.findIndex((f) => f.kind === 'close-tag' && f.tagName === 'head');
  const bodyOpenIdx = arranged.findIndex((f) => f.kind === 'open-tag' && f.tagName === 'body');

  if (docIdx > 0) {
    feedbackDetails.push(`<!DOCTYPE html> is currently at position #${docIdx + 1}, but it must be the very first line (#1).`);
  }
  if (htmlOpenIdx !== -1 && docIdx !== -1 && htmlOpenIdx < docIdx) {
    feedbackDetails.push('<html> cannot appear before <!DOCTYPE html>.');
  }
  if (headOpenIdx !== -1 && headCloseIdx !== -1 && headCloseIdx < headOpenIdx) {
    feedbackDetails.push('Closing </head> appears before opening <head>.');
  }
  if (headCloseIdx !== -1 && bodyOpenIdx !== -1 && bodyOpenIdx < headCloseIdx) {
    feedbackDetails.push('<body> must open after </head> closes.');
  }

  for (let i = 0; i < arranged.length; i++) {
    const f = arranged[i];
    if (f.kind === 'open-tag' && f.tagName) {
      openStack.push({ tag: f.tagName, pos: i + 1 });
    } else if (f.kind === 'close-tag' && f.tagName) {
      const top = openStack[openStack.length - 1];
      if (!top) {
        feedbackDetails.push(`Closing </${f.tagName}> at position #${i + 1} has no matching opening <${f.tagName}> before it.`);
      } else if (top.tag !== f.tagName) {
        feedbackDetails.push(`Nesting mismatch at #${i + 1}: found </${f.tagName}> while <${top.tag}> (from #${top.pos}) is still open.`);
      } else {
        openStack.pop();
      }
    }
  }

  if (openStack.length > 0 && feedbackDetails.length < 3) {
    const unclosed = openStack[openStack.length - 1];
    feedbackDetails.push(`Tag <${unclosed.tag}> opened at #${unclosed.pos} was not closed cleanly in order.`);
  }

  if (wrongIndices.length > 0 && feedbackDetails.length === 0) {
    const firstWrong = wrongIndices[0];
    feedbackDetails.push(
      `Position #${firstWrong + 1} currently has "${arranged[firstWrong].code}", which belongs elsewhere in the document flow.`
    );
  }

  const accuracy = Math.round((correctSlots / expected.length) * 100);
  const valid = wrongIndices.length === 0;

  return {
    valid,
    accuracy,
    wrongIndices,
    feedbackTitle: valid
      ? 'Perfect HTML Structure!'
      : `${wrongIndices.length} fragment${wrongIndices.length === 1 ? '' : 's'} out of position`,
    feedbackDetails: valid
      ? ['Every tag opens, nests, and closes in valid HTML order.']
      : feedbackDetails.slice(0, 4),
    structureSummary: valid
      ? `Validated ${expected.length} fragments (${expected.map((f) => f.tagName || f.kind).slice(0, 5).join(' -> ')}).`
      : '',
  };
}
