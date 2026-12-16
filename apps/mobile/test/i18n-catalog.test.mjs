import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// #98: every text the app shows lives in the catalog (packages/core/src/i18n).
// This walks the source and fails on text written in place: JSX text, text
// props (labels, placeholders), and string literals that read like prose.
// A line that must keep a literal (never shown to people) ends with `// i18n-ignore`.

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const DIRS = ['apps/mobile/src', 'packages/core/src'];
const SKIP = [
  /\.test\.tsx?$/,
  /database\.types\.ts$/,
  /enums\.parity\.ts$/,
  /packages\/core\/src\/i18n\//,
  /apps\/mobile\/src\/app\/catalog\.tsx$/, // design-system catalogue, development only
];

// Props whose value people read or hear.
const TEXT_PROPS = new Set([
  'accessibilityLabel', 'accessibilityHint', 'aria-label', 'placeholder', 'title', 'label', 'alt', 'text', 'message',
]);
// Calls whose string arguments are queries, keys or developer messages, never UI.
const CODE_CALLS = new Set([
  'select', 'order', 'eq', 'neq', 'in', 'is', 'or', 'not', 'filter', 'match', 'ilike', 'like', 'rpc', 'from',
  'channel', 'on', 'textSearch', 'contains', 'gte', 'lte', 'gt', 'lt', 'Error', 'TypeError', 'log', 'warn',
  'error', 'info', 'debug', 'require', 'push', 'replace', 'navigate', 'setParams', 'getItem', 'setItem',
  'removeItem', 'querySelector', 'querySelectorAll', 'addEventListener', 'createElement', 'setAttribute',
]);

// Reads like prose: two words, or a letter only Spanish uses.
const PROSE = /\p{L}{2,}[  ]+\p{L}|[áéíóúñ¿¡«»]/iu;
const LETTER = /\p{L}/u;

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.tsx?$/.test(entry.name) && !SKIP.some((re) => re.test(path))) yield path;
  }
}

function calleeName(call) {
  const e = call.expression;
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  return '';
}

function inCodeCall(node) {
  for (let p = node.parent; p; p = p.parent) {
    if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && CODE_CALLS.has(calleeName(p))) return true;
    if (ts.isJsxAttribute(p) || ts.isVariableStatement(p) || ts.isReturnStatement(p)) return false;
  }
  return false;
}

function isCode(node) {
  const p = node.parent;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p)) return true;
  if (ts.isPropertyAssignment(p) && p.name === node) return true;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isCaseClause(p) || ts.isBinaryExpression(p) && /=/.test(ts.tokenToString(p.operatorToken.kind) ?? '')) return true;
  return inCodeCall(node);
}

function literalText(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' ');
  return null;
}

function offenders(path) {
  const source = readFileSync(path, 'utf8');
  const lines = source.split('\n');
  const sf = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = [];
  const report = (node, text) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
    if (/i18n-ignore/.test(lines[line])) return;
    found.push(`${relative(ROOT, path)}:${line + 1} ${JSON.stringify(text.trim().slice(0, 60))}`);
  };
  const visit = (node) => {
    if (ts.isJsxText(node) && LETTER.test(node.text)) {
      report(node, node.text);
    } else if (ts.isJsxAttribute(node) && TEXT_PROPS.has(node.name.getText(sf)) && node.initializer) {
      const init = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      const text = init && literalText(init);
      if (text && LETTER.test(text)) report(node, text);
      if (text !== null) return;
    } else {
      const text = literalText(node);
      if (text !== null && PROSE.test(text) && !isCode(node)) report(node, text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

test('every text the app shows comes from the catalog', () => {
  const found = DIRS.flatMap((dir) => [...files(join(ROOT, dir))].flatMap(offenders));
  assert.deepEqual(found, [], `texts outside the catalog (${found.length}):\n${found.join('\n')}`);
});
