import {
  BugHunterChallenge,
  BugHunterCodeBundle,
  BugHunterErrorIndicator,
  BugHunterTestResultItem,
  BugHunterTestSpec,
} from '../types/bugHunter';

const VOID_HTML_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function getLineNumberAt(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++;
  }
  return line;
}

export interface HtmlBalanceReport {
  valid: boolean;
  foundTags: Set<string>;
  issues: BugHunterErrorIndicator[];
}

export function validateHtmlTagBalance(
  html: string,
  requiredTags?: string[]
): HtmlBalanceReport {
  const issues: BugHunterErrorIndicator[] = [];
  const foundTags = new Set<string>();
  const stack: Array<{ tag: string; line: number }> = [];

  // Mask HTML comments and script/style inner content while keeping newlines for accurate line numbers
  const masked = html
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<!DOCTYPE[^>]*>/gi, (m) => m.replace(/[^\n]/g, ' '));

  const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9-]*)([^<>]*?)(\/?)>/g;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(masked)) !== null) {
    const full = match[0];
    const tagName = match[1].toLowerCase();
    const attrs = match[2] || '';
    const selfClosing = match[3] === '/';
    const isClosing = full.startsWith('</');
    const line = getLineNumberAt(masked, match.index);

    if (!isClosing) {
      foundTags.add(tagName);

      // Structural hints for common student bugs
      if (tagName === 'a' && /\bsrc\s*=/.test(attrs) && !/\bhref\s*=/.test(attrs)) {
        issues.push({
          tab: 'html',
          line,
          message: '<a> tag uses "src" instead of "href".',
        });
      }
      if (tagName === 'img' && /\bhref\s*=/.test(attrs) && !/\bsrc\s*=/.test(attrs)) {
        issues.push({
          tab: 'html',
          line,
          message: '<img> tag uses "href" instead of "src".',
        });
      }
      if (tagName === 'img' && !/\balt\s*=/.test(attrs)) {
        issues.push({
          tab: 'html',
          line,
          message: '<img> is missing an accessible "alt" attribute.',
        });
      }
      if (tagName === 'li') {
        const parent = stack[stack.length - 1]?.tag;
        if (parent && parent !== 'ul' && parent !== 'ol' && parent !== 'menu') {
          issues.push({
            tab: 'html',
            line,
            message: `<li> placed directly inside <${parent}> instead of <ul> or <ol>.`,
          });
        }
      }
      if (tagName === 'td' || tagName === 'th') {
        const parent = stack[stack.length - 1]?.tag;
        if (parent && parent !== 'tr') {
          issues.push({
            tab: 'html',
            line,
            message: `<${tagName}> must be wrapped inside a <tr> table row.`,
          });
        }
      }

      if (!selfClosing && !VOID_HTML_TAGS.has(tagName)) {
        // Detect unclosed paragraph directly followed by another <p>
        if (tagName === 'p' && stack.length > 0 && stack[stack.length - 1].tag === 'p') {
          const prev = stack.pop()!;
          issues.push({
            tab: 'html',
            line: prev.line,
            message: `<p> opened on line ${prev.line} was never closed with </p>.`,
          });
        }
        stack.push({ tag: tagName, line });
      }
    } else {
      if (VOID_HTML_TAGS.has(tagName)) continue;

      if (stack.length === 0) {
        issues.push({
          tab: 'html',
          line,
          message: `Unexpected closing tag </${tagName}> with no matching <${tagName}>.`,
        });
        continue;
      }

      const top = stack[stack.length - 1];
      if (top.tag === tagName) {
        stack.pop();
      } else {
        // Check if tag exists deeper in stack (meaning intermediate tags were unclosed)
        let foundIdx = -1;
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i].tag === tagName) {
            foundIdx = i;
            break;
          }
        }
        if (foundIdx === -1) {
          issues.push({
            tab: 'html',
            line,
            message: `Mismatched closing tag </${tagName}>; expected </${top.tag}>.`,
          });
          stack.pop();
        } else {
          while (stack.length - 1 > foundIdx) {
            const unclosed = stack.pop()!;
            issues.push({
              tab: 'html',
              line: unclosed.line,
              message: `Unclosed <${unclosed.tag}> opened on line ${unclosed.line}.`,
            });
          }
          stack.pop();
        }
      }
    }
  }

  for (const leftover of stack) {
    issues.push({
      tab: 'html',
      line: leftover.line,
      message: `Unclosed <${leftover.tag}> opened on line ${leftover.line}.`,
    });
  }

  if (requiredTags && requiredTags.length > 0) {
    for (const req of requiredTags) {
      if (!foundTags.has(req.toLowerCase())) {
        issues.push({
          tab: 'html',
          line: 1,
          message: `Missing required <${req}> element.`,
        });
      }
    }
  }

  // Only treat structural tag balance or missing required tags as failures of html_balanced_tags
  const structuralTagFailure = issues.some(
    (iss) =>
      iss.message.startsWith('Unclosed ') ||
      iss.message.startsWith('Mismatched ') ||
      iss.message.startsWith('Unexpected closing') ||
      iss.message.startsWith('Missing required ')
  );

  return {
    valid: !structuralTagFailure,
    foundTags,
    issues,
  };
}

export interface CssValidationReport {
  valid: boolean;
  issues: BugHunterErrorIndicator[];
}

export function validateCssSyntax(
  css: string,
  requiredSelectors?: string[]
): CssValidationReport {
  const issues: BugHunterErrorIndicator[] = [];
  const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

  let braceDepth = 0;
  let lastOpenBraceLine = 1;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '{') {
      braceDepth++;
      lastOpenBraceLine = getLineNumberAt(cleaned, i);
    } else if (ch === '}') {
      braceDepth--;
      if (braceDepth < 0) {
        issues.push({
          tab: 'css',
          line: getLineNumberAt(cleaned, i),
          message: 'Unexpected closing brace "}".',
        });
        braceDepth = 0;
      }
    }
  }
  if (braceDepth > 0) {
    issues.push({
      tab: 'css',
      line: lastOpenBraceLine,
      message: 'Unclosed CSS block "{" — missing "}".',
    });
  }

  const lines = cleaned.split('\n');
  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    const trimmed = lineText.trim();
    if (!trimmed) return;

    // @media missing parentheses
    if (/^@media\s+[a-z-]+\s*:/.test(trimmed)) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: '@media feature condition must be wrapped in parentheses, e.g. @media (max-width: 600px).',
      });
    }

    // Invalid hex color length (# followed by 5 or 2 or 7 hex chars)
    const hexMatch = trimmed.match(/#([0-9a-fA-F]+)\b/);
    if (hexMatch && ![3, 4, 6, 8].includes(hexMatch[1].length) && trimmed.includes(':')) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: `Invalid hex color "#${hexMatch[1]}" — hex colors need 3, 4, 6, or 8 digits.`,
      });
    }

    // Common invalid CSS keywords
    if (/display\s*:\s*flexbox\b/i.test(trimmed)) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: '"display: flexbox" is invalid CSS; use "display: flex".',
      });
    }
    if (/box-sizing\s*:\s*padding-box\b/i.test(trimmed)) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: '"padding-box" is invalid for box-sizing; use "border-box" or "content-box".',
      });
    }
    if (/grid-columns\s*:/i.test(trimmed)) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: '"grid-columns" is not valid CSS; use "grid-template-columns".',
      });
    }
    if (/background-color\s*:\s*linear-gradient/i.test(trimmed)) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: 'linear-gradient is an image; assign it to "background-image" or "background".',
      });
    }

    // Unitless non-zero length properties
    const lengthMatch = trimmed.match(
      /^(?:padding|padding-(?:top|right|bottom|left)|margin|margin-(?:top|right|bottom|left)|width|min-width|max-width|gap|font-size)\s*:\s*([1-9]\d*(?:\.\d+)?)\s*;?\s*$/i
    );
    if (lengthMatch) {
      issues.push({
        tab: 'css',
        line: lineNum,
        message: `Unitless CSS length "${lengthMatch[1]}" is ignored — add px, rem, or %.`,
      });
    }

    // Missing trailing semicolon between consecutive declarations inside a rule block
    if (
      /^[a-z-]+\s*:\s*[^;{}]+$/.test(trimmed) &&
      !trimmed.endsWith('{') &&
      !trimmed.endsWith(';') &&
      !trimmed.startsWith('@')
    ) {
      const nextTrimmed = (lines[idx + 1] || '').trim();
      if (nextTrimmed && nextTrimmed !== '}' && /^[a-z-]+\s*:/.test(nextTrimmed)) {
        issues.push({
          tab: 'css',
          line: lineNum,
          message: 'Missing semicolon ";" at the end of CSS declaration.',
        });
      }
    }
  });

  if (requiredSelectors && requiredSelectors.length > 0) {
    for (const sel of requiredSelectors) {
      if (!cleaned.includes(sel)) {
        issues.push({
          tab: 'css',
          line: 1,
          message: `Missing CSS rule for selector "${sel}".`,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function detectJsStaticIssues(js: string): BugHunterErrorIndicator[] {
  const issues: BugHunterErrorIndicator[] = [];
  if (!js.trim()) return issues;

  const lines = js.split('\n');
  const constVars = new Map<string, number>();

  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    const trimmed = lineText.trim();
    if (!trimmed || trimmed.startsWith('//')) return;

    const constDecl = trimmed.match(/^const\s+([a-zA-Z_$][\w$]*)\s*=/);
    if (constDecl) {
      constVars.set(constDecl[1], lineNum);
    }

    for (const [varName] of constVars) {
      const assignRe = new RegExp(`^${varName}\\s*(?:[+\\-*/]?=(?!=)|\\+\\+|--)`);
      if (assignRe.test(trimmed)) {
        issues.push({
          tab: 'js',
          line: lineNum,
          message: `Reassigning const variable "${varName}" will throw a TypeError — declare it with "let".`,
        });
      }
    }

    if (/if\s*\([^=<>!]*\b[a-zA-Z_$][\w$]*\s*=\s*(?!=)[^)]*\)/.test(trimmed)) {
      issues.push({
        tab: 'js',
        line: lineNum,
        message: 'Single "=" inside if(...) performs assignment instead of "===" comparison.',
      });
    }
  });

  return issues;
}

export function detectAllEditorIssues(
  code: BugHunterCodeBundle,
  activeTabs: Array<'html' | 'css' | 'js'>
): BugHunterErrorIndicator[] {
  const result: BugHunterErrorIndicator[] = [];
  if (activeTabs.includes('html') && code.html.trim()) {
    result.push(...validateHtmlTagBalance(code.html).issues);
  }
  if (activeTabs.includes('css') && code.css.trim()) {
    result.push(...validateCssSyntax(code.css).issues);
  }
  if (activeTabs.includes('js') && code.js.trim()) {
    result.push(...detectJsStaticIssues(code.js));
  }
  return result;
}

export function evaluateStaticSpec(
  spec: BugHunterTestSpec,
  code: BugHunterCodeBundle
): BugHunterTestResultItem | null {
  if (spec.kind === 'html_balanced_tags') {
    const report = validateHtmlTagBalance(code.html, spec.requiredTags);
    return {
      id: spec.id,
      label: spec.label,
      passed: report.valid,
      detail: report.valid
        ? 'HTML structure tags are cleanly matched and closed.'
        : report.issues[0]?.message || 'Unbalanced or missing HTML tags detected.',
    };
  }

  if (spec.kind === 'css_syntax_valid') {
    const report = validateCssSyntax(code.css, spec.requiredSelectors);
    return {
      id: spec.id,
      label: spec.label,
      passed: report.valid,
      detail: report.valid
        ? 'CSS rules parsed with valid syntax.'
        : report.issues[0]?.message || 'CSS syntax issue detected.',
    };
  }

  if (spec.kind === 'source_matches' && spec.regexPattern) {
    const targetTab = spec.tab || 'html';
    const text = code[targetTab] || '';
    try {
      const re = new RegExp(spec.regexPattern, spec.flags || 'i');
      const matched = re.test(text);
      const passed = spec.mustNotMatch ? !matched : matched;
      return {
        id: spec.id,
        label: spec.label,
        passed,
        detail: passed
          ? 'Code check passed.'
          : spec.mustNotMatch
          ? 'Buggy pattern is still present in code.'
          : 'Expected code fix not detected yet.',
      };
    } catch {
      return {
        id: spec.id,
        label: spec.label,
        passed: false,
        detail: 'Invalid pattern check.',
      };
    }
  }

  return null;
}

/**
 * Pure structural check used on the Express backend to verify static challenge specs
 * without executing untrusted student JavaScript on Node.js.
 */
export function evaluateServerStaticSpecs(
  challenge: BugHunterChallenge,
  code: BugHunterCodeBundle
): { allStaticPassed: boolean; results: BugHunterTestResultItem[] } {
  const results: BugHunterTestResultItem[] = [];
  for (const spec of challenge.testSpecs) {
    const staticRes = evaluateStaticSpec(spec, code);
    if (staticRes) {
      results.push(staticRes);
    }
  }
  const allStaticPassed = results.every((r) => r.passed);
  return { allStaticPassed, results };
}
