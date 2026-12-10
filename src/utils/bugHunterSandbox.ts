import {
  BugHunterChallenge,
  BugHunterCodeBundle,
  BugHunterConsoleEntry,
  BugHunterSandboxExecutionResult,
  BugHunterTestResultItem,
  BugHunterTestSpec,
} from '../types/bugHunter';
import { detectAllEditorIssues, evaluateStaticSpec } from './bugHunterValidator';

function safeJsonForHtmlScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function escapeCloseScriptTag(code: string): string {
  return code.replace(/<\/script/gi, '<\\/script');
}

/**
 * Generates an isolated HTML srcDoc for the interactive Live Preview iframe.
 * Uses sandbox="allow-scripts" (WITHOUT allow-same-origin) so student code cannot access
 * the host application DOM, cookies, auth state, or localStorage.
 */
export function buildBugHunterPreviewSrcDoc(
  code: BugHunterCodeBundle,
  nonce: string
): string {
  const safeNonce = safeJsonForHtmlScript(nonce);
  const safeHtml = code.html || '';
  const safeCss = (code.css || '').replace(/<\/style/gi, '<\\/style');
  const safeJs = escapeCloseScriptTag(code.js || '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; padding: 12px; font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; }
  ${safeCss}
</style>
</head>
<body>
${safeHtml}
<script>
(function() {
  var NONCE = ${safeNonce};
  function formatArg(val) {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return val;
    try { return JSON.stringify(val); } catch (e) { return String(val); }
  }
  function sendLog(level, args) {
    try {
      var msg = Array.prototype.slice.call(args).map(formatArg).join(' ');
      window.parent.postMessage({ channel: 'codevaible-bug-hunter-preview', nonce: NONCE, type: 'console', level: level, message: msg }, '*');
    } catch (e) {}
  }
  var origLog = console.log;
  var origWarn = console.warn;
  var origError = console.error;
  console.log = function() { sendLog('log', arguments); if (origLog) origLog.apply(console, arguments); };
  console.warn = function() { sendLog('warn', arguments); if (origWarn) origWarn.apply(console, arguments); };
  console.error = function() { sendLog('error', arguments); if (origError) origError.apply(console, arguments); };
  window.addEventListener('error', function(ev) {
    var detail = ev && ev.message ? ev.message : 'Uncaught runtime error';
    window.parent.postMessage({ channel: 'codevaible-bug-hunter-preview', nonce: NONCE, type: 'runtime_error', message: detail, line: ev && ev.lineno ? ev.lineno : undefined }, '*');
  });
  window.addEventListener('unhandledrejection', function(ev) {
    var reason = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : 'Unhandled Promise Rejection';
    window.parent.postMessage({ channel: 'codevaible-bug-hunter-preview', nonce: NONCE, type: 'runtime_error', message: reason }, '*');
  });
})();
</script>
<script>
try {
${safeJs}
} catch (err) {
  window.parent.postMessage({ channel: 'codevaible-bug-hunter-preview', nonce: ${safeNonce}, type: 'runtime_error', message: err && err.message ? err.name + ': ' + err.message : String(err) }, '*');
}
</script>
</body>
</html>`;
}

/**
 * Generates an isolated srcDoc specifically for running hidden validation testSpecs
 * without mutating the student's visible preview frame.
 */
function buildTestRunnerSrcDoc(
  code: BugHunterCodeBundle,
  specs: BugHunterTestSpec[],
  nonce: string
): string {
  const safeNonce = safeJsonForHtmlScript(nonce);
  const safeSpecs = safeJsonForHtmlScript(specs);
  const safeHtml = code.html || '';
  const safeCss = (code.css || '').replace(/<\/style/gi, '<\\/style');
  const safeJs = escapeCloseScriptTag(code.js || '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
${safeCss}
</style>
</head>
<body>
${safeHtml}
<script>
(function() {
  window.__bhLogs = [];
  window.__bhErrors = [];
  function fmt(v) {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  console.log = function() {
    window.__bhLogs.push({ level: 'log', message: Array.prototype.slice.call(arguments).map(fmt).join(' ') });
  };
  console.warn = function() {
    window.__bhLogs.push({ level: 'warn', message: Array.prototype.slice.call(arguments).map(fmt).join(' ') });
  };
  console.error = function() {
    window.__bhLogs.push({ level: 'error', message: Array.prototype.slice.call(arguments).map(fmt).join(' ') });
  };
  window.addEventListener('error', function(ev) {
    window.__bhErrors.push(ev && ev.message ? ev.message : 'Script syntax or runtime error');
  });
})();
</script>
<script>
${safeJs}
</script>
<script>
(function() {
  var NONCE = ${safeNonce};
  var SPECS = ${safeSpecs};
  var results = [];

  function runSpec(spec) {
    try {
      if (spec.kind === 'no_runtime_error') {
        var passed = window.__bhErrors.length === 0;
        return {
          id: spec.id,
          label: spec.label,
          passed: passed,
          detail: passed ? 'Executed cleanly with zero runtime or syntax errors.' : window.__bhErrors[0]
        };
      }

      if (spec.kind === 'dom_exists') {
        var found = !!document.querySelector(spec.selector);
        var ok = spec.mustNotExist ? !found : found;
        return {
          id: spec.id,
          label: spec.label,
          passed: ok,
          detail: ok ? 'Matching DOM element verified.' : ('Selector "' + spec.selector + '" check failed.')
        };
      }

      if (spec.kind === 'dom_count') {
        var count = document.querySelectorAll(spec.selector).length;
        var countOk = true;
        if (typeof spec.exact === 'number') countOk = count === spec.exact;
        if (typeof spec.min === 'number' && count < spec.min) countOk = false;
        if (typeof spec.max === 'number' && count > spec.max) countOk = false;
        return {
          id: spec.id,
          label: spec.label,
          passed: countOk,
          detail: 'Found ' + count + ' matching element(s).'
        };
      }

      if (spec.kind === 'dom_text') {
        var el = document.querySelector(spec.selector);
        if (!el) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Element "' + spec.selector + '" not found.' };
        }
        var txt = (el.textContent || '').trim();
        var textOk = true;
        if (spec.notEmpty && !txt) textOk = false;
        if (typeof spec.equals === 'string') {
          textOk = spec.caseSensitive ? txt === spec.equals : txt.toLowerCase() === spec.equals.toLowerCase();
        }
        if (typeof spec.contains === 'string') {
          textOk = spec.caseSensitive ? txt.indexOf(spec.contains) !== -1 : txt.toLowerCase().indexOf(spec.contains.toLowerCase()) !== -1;
        }
        return {
          id: spec.id,
          label: spec.label,
          passed: textOk,
          detail: textOk ? 'Text verified: "' + txt + '"' : 'Actual text was "' + txt + '".'
        };
      }

      if (spec.kind === 'dom_attr') {
        var nodes = document.querySelectorAll(spec.selector);
        if (!nodes.length) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Element "' + spec.selector + '" not found.' };
        }
        var allPass = true;
        var lastVal = '';
        for (var i = 0; i < nodes.length; i++) {
          var val = nodes[i].getAttribute(spec.attr) || '';
          lastVal = val;
          if (spec.nonEmpty && !val.trim()) allPass = false;
          if (typeof spec.equals === 'string' && val.trim() !== spec.equals) allPass = false;
          if (typeof spec.contains === 'string' && val.indexOf(spec.contains) === -1) allPass = false;
        }
        return {
          id: spec.id,
          label: spec.label,
          passed: allPass,
          detail: allPass ? (spec.attr + '="' + lastVal + '" verified.') : ('Attribute "' + spec.attr + '" was "' + lastVal + '".')
        };
      }

      if (spec.kind === 'dom_parent') {
        var children = document.querySelectorAll(spec.childSelector);
        if (!children.length) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'No elements matched "' + spec.childSelector + '".' };
        }
        var expectedParent = (spec.parentTag || '').toUpperCase();
        var parentOk = true;
        for (var k = 0; k < children.length; k++) {
          if (!children[k].parentElement || children[k].parentElement.tagName !== expectedParent) {
            parentOk = false;
            break;
          }
        }
        return {
          id: spec.id,
          label: spec.label,
          passed: parentOk,
          detail: parentOk ? 'Parent container <' + expectedParent.toLowerCase() + '> verified.' : 'Element is not wrapped inside <' + expectedParent.toLowerCase() + '>.'
        };
      }

      if (spec.kind === 'computed_style') {
        var target = document.querySelector(spec.selector);
        if (!target) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Target "' + spec.selector + '" not found in DOM.' };
        }
        var cs = window.getComputedStyle(target);
        var actualVal = cs[spec.property] || cs.getPropertyValue(spec.property) || '';
        var styleOk = true;
        if (typeof spec.equals === 'string') styleOk = String(actualVal).trim() === spec.equals;
        if (typeof spec.notEquals === 'string') styleOk = String(actualVal).trim() !== spec.notEquals;
        if (typeof spec.contains === 'string') styleOk = String(actualVal).indexOf(spec.contains) !== -1;
        return {
          id: spec.id,
          label: spec.label,
          passed: styleOk,
          detail: styleOk ? (spec.property + ': ' + actualVal) : ('Expected ' + (spec.equals || spec.contains) + ', got "' + actualVal + '".')
        };
      }

      if (spec.kind === 'media_rule_exists') {
        var matchedMedia = false;
        var sheets = document.styleSheets || [];
        for (var s = 0; s < sheets.length; s++) {
          var rules;
          try { rules = sheets[s].cssRules || []; } catch (e) { continue; }
          for (var r = 0; r < rules.length; r++) {
            var rule = rules[r];
            if (rule.type === CSSRule.MEDIA_RULE) {
              var mediaText = (rule.conditionText || (rule.media && rule.media.mediaText) || '').toLowerCase();
              if (mediaText.indexOf((spec.mediaQueryContains || '').toLowerCase()) !== -1) {
                var inner = rule.cssRules || [];
                for (var ir = 0; ir < inner.length; ir++) {
                  var propVal = inner[ir].style && inner[ir].style[spec.cssProperty || ''];
                  if (propVal && String(propVal).toLowerCase().indexOf((spec.cssValueContains || '').toLowerCase()) !== -1) {
                    matchedMedia = true;
                  }
                }
              }
            }
          }
        }
        return {
          id: spec.id,
          label: spec.label,
          passed: matchedMedia,
          detail: matchedMedia ? '@media query and responsive CSS rule parsed cleanly.' : 'Responsive @media rule condition or property is missing or malformed.'
        };
      }

      if (spec.kind === 'console_contains') {
        var joined = window.__bhLogs.map(function(l) { return l.message; }).join('\n');
        var has = joined.indexOf(spec.contains || '') !== -1;
        if (spec.notContains && joined.indexOf(spec.notContains) !== -1) has = false;
        return {
          id: spec.id,
          label: spec.label,
          passed: has,
          detail: has ? 'Matched expected console output.' : ('Console output was: "' + (joined || '(empty)') + '".')
        };
      }

      if (spec.kind === 'js_call_equals') {
        if (window.__bhErrors.length > 0) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Cannot test function due to runtime error: ' + window.__bhErrors[0] };
        }
        var fn = window[spec.fnName];
        if (typeof fn !== 'function') {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Function "' + spec.fnName + '" is not defined.' };
        }
        var out = fn.apply(null, spec.args || []);
        var fnPassed = JSON.stringify(out) === JSON.stringify(spec.expected);
        return {
          id: spec.id,
          label: spec.label,
          passed: fnPassed,
          detail: fnPassed ? (spec.fnName + ' returned ' + fmt(out)) : ('Expected ' + fmt(spec.expected) + ', got ' + fmt(out))
        };
      }

      if (spec.kind === 'js_event_dom') {
        if (window.__bhErrors.length > 0) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Fix script error first: ' + window.__bhErrors[0] };
        }
        if (Array.isArray(spec.inputValues)) {
          for (var iv = 0; iv < spec.inputValues.length; iv++) {
            var inp = document.querySelector(spec.inputValues[iv].selector);
            if (inp) {
              inp.value = spec.inputValues[iv].value;
              inp.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
        }
        var trigger = document.querySelector(spec.triggerSelector);
        if (!trigger) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Trigger "' + spec.triggerSelector + '" not found.' };
        }
        if (spec.eventType === 'submit') {
          var subEv = new Event('submit', { bubbles: true, cancelable: true });
          trigger.dispatchEvent(subEv);
        } else {
          trigger.click();
        }
        var outEl = document.querySelector(spec.targetSelector);
        if (!outEl) {
          return { id: spec.id, label: spec.label, passed: false, detail: 'Target "' + spec.targetSelector + '" not found after event.' };
        }
        var actualText = (outEl.textContent || '').trim();
        var evPassed = true;
        if (typeof spec.expectedEquals === 'string') evPassed = actualText === spec.expectedEquals;
        if (typeof spec.expectedContains === 'string') evPassed = actualText.indexOf(spec.expectedContains) !== -1;
        return {
          id: spec.id,
          label: spec.label,
          passed: evPassed,
          detail: evPassed ? ('Event updated DOM to "' + actualText + '".') : ('Expected "' + (spec.expectedEquals || spec.expectedContains) + '", got "' + actualText + '".')
        };
      }

      return { id: spec.id, label: spec.label, passed: false, detail: 'Unsupported test kind' };
    } catch (ex) {
      return { id: spec.id, label: spec.label, passed: false, detail: ex && ex.message ? ex.message : String(ex) };
    }
  }

  for (var idx = 0; idx < SPECS.length; idx++) {
    results.push(runSpec(SPECS[idx]));
  }

  window.parent.postMessage({
    channel: 'codevaible-bug-hunter-runner',
    nonce: NONCE,
    results: results,
    consoleLogs: window.__bhLogs,
    runtimeErrors: window.__bhErrors
  }, '*');
})();
</script>
</body>
</html>`;
}

/**
 * Runs student HTML/CSS/JS inside an isolated sandboxed iframe (sandbox="allow-scripts" only)
 * and evaluates both static specs and live DOM/CSS/JS specs securely.
 */
export async function executeBugHunterTestsInSandbox(
  challenge: BugHunterChallenge,
  code: BugHunterCodeBundle
): Promise<BugHunterSandboxExecutionResult> {
  const staticIssues = detectAllEditorIssues(code, challenge.activeTabs);
  const staticResultsMap = new Map<string, BugHunterTestResultItem>();
  const dynamicSpecs: BugHunterTestSpec[] = [];

  for (const spec of challenge.testSpecs) {
    const staticRes = evaluateStaticSpec(spec, code);
    if (staticRes) {
      staticResultsMap.set(spec.id, staticRes);
    } else {
      dynamicSpecs.push(spec);
    }
  }

  const nonce = `bh_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  const sandboxRun = await new Promise<{
    results: BugHunterTestResultItem[];
    consoleLogs: BugHunterConsoleEntry[];
    runtimeErrors: string[];
  }>((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ results: [], consoleLogs: [], runtimeErrors: ['Browser sandbox unavailable'] });
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.style.position = 'fixed';
    iframe.style.width = '800px';
    iframe.style.height = '600px';
    iframe.style.left = '-9999px';
    iframe.style.top = '-9999px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        results: dynamicSpecs.map((s) => ({
          id: s.id,
          label: s.label,
          passed: false,
          detail: 'Sandbox execution timed out (check for infinite loops).',
        })),
        consoleLogs: [],
        runtimeErrors: ['Execution timed out after 2500ms.'],
      });
    }, 2500);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      const payload = event.data;
      if (
        !payload ||
        payload.channel !== 'codevaible-bug-hunter-runner' ||
        payload.nonce !== nonce
      ) {
        return;
      }
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        results: Array.isArray(payload.results) ? payload.results : [],
        consoleLogs: Array.isArray(payload.consoleLogs) ? payload.consoleLogs : [],
        runtimeErrors: Array.isArray(payload.runtimeErrors) ? payload.runtimeErrors : [],
      });
    };

    window.addEventListener('message', onMessage);
    iframe.srcdoc = buildTestRunnerSrcDoc(code, dynamicSpecs, nonce);
    document.body.appendChild(iframe);
  });

  // Preserve original testSpecs ordering
  const dynamicMap = new Map<string, BugHunterTestResultItem>();
  sandboxRun.results.forEach((r) => dynamicMap.set(r.id, r));

  const mergedResults: BugHunterTestResultItem[] = challenge.testSpecs.map((spec) => {
    const st = staticResultsMap.get(spec.id);
    if (st) return st;
    const dyn = dynamicMap.get(spec.id);
    if (dyn) return dyn;
    return {
      id: spec.id,
      label: spec.label,
      passed: false,
      detail: 'Test case did not report a result.',
    };
  });

  const passedCount = mergedResults.filter((r) => r.passed).length;
  const totalCount = mergedResults.length;

  return {
    success: totalCount > 0 && passedCount === totalCount && sandboxRun.runtimeErrors.length === 0,
    passedCount,
    totalCount,
    testResults: mergedResults,
    consoleLogs: sandboxRun.consoleLogs,
    runtimeErrors: sandboxRun.runtimeErrors,
    staticIssues,
    executedAt: Date.now(),
  };
}
