// Run from the repository root. No network access or generated files required.
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const clientRequire = createRequire(path.resolve("packages/client/package.json"));
const ts = clientRequire("typescript");
const { createInstance } = clientRequire("i18next");
const root = "packages/client/src";
const pluralSuffix = /_(zero|one|two|few|many|other)$/;
const canonical = (key) => key.replace(pluralSuffix, "_other");
const flatten = (data, prefix = "", result = {}) => {
  for (const [key, value] of Object.entries(data)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") result[name] = value;
    else flatten(value, name, result);
  }
  return result;
};
const placeholders = (value) => [...value.matchAll(/{{\s*([^},]+)(?:,[^}]+)?\s*}}/g)].map((m) => m[1].trim()).sort();
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(dir, e.name)) : /\.[jt]sx?$/.test(e.name) && !/\.test\.|\.d\.ts$|[\\/]test[\\/]/.test(path.join(dir, e.name)) ? [path.join(dir, e.name)] : []);
const intentional = new Set(["EMP Cloud", "EMP Learning Management & Training", "en"]);
const human = (value) => {
  const clean = value.replace(/&[a-z]+;/gi, "").replace(/\s+/g, " ").trim();
  return /[a-z]/i.test(clean) && !/^https?:\/\//.test(clean) && !intentional.has(clean);
};

function inspectSource(file, text, english) {
  const issues = [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = (node, message) => issues.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${message}`);
  const literal = (node, text) => { if (human(text)) add(node, `Untranslated display text: ${text.trim()}`); };
  const rendered = (node) => {
    if (!node) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) literal(node, node.text);
    else if (ts.isTemplateExpression(node)) literal(node, [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" "));
    else if (ts.isConditionalExpression(node)) { rendered(node.whenTrue); rendered(node.whenFalse); }
    else if (ts.isParenthesizedExpression(node)) rendered(node.expression);
    else if (ts.isBinaryExpression(node)) {
      if ([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) rendered(node.right);
      if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) rendered(node.left);
    }
  };
  const attributes = ["placeholder", "title", "aria-label", "alt", "label"];
  const visit = (node) => {
    if (ts.isJsxText(node)) literal(node, node.text);
    if (ts.isJsxAttribute(node) && attributes.includes(node.name.text) && node.initializer && ts.isStringLiteral(node.initializer)) literal(node, node.initializer.text);
    if (ts.isJsxExpression(node) && (!ts.isJsxAttribute(node.parent) || attributes.includes(node.parent.name.text))) rendered(node.expression);
    if (ts.isCallExpression(node)) {
      const expression = node.expression.getText(source);
      const first = node.arguments[0];
      if (/^(?:t|i18n\.t)$/.test(expression) && first && ts.isStringLiteral(first)) {
        if (!(first.text in english) && !(`${first.text}_other` in english)) add(node, `Missing translation key: ${first.text}`);
      }
      if (/^(?:toast\.(?:success|error)|alert|confirm)$/.test(expression)) rendered(first);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return issues;
}

async function audit() {
  const issues = [];
  const catalogs = Object.fromEntries(fs.readdirSync(`${root}/locales`).filter((n) => n.endsWith(".json")).map((name) => [name.slice(0, -5), JSON.parse(fs.readFileSync(`${root}/locales/${name}`, "utf8"))]));
  const english = flatten(catalogs.en);
  const bases = Object.keys(english).filter((key) => key.endsWith("_other")).map((key) => key.slice(0, -6));
  for (const [language, data] of Object.entries(catalogs)) {
    const values = flatten(data);
    for (const key of Object.keys(english)) if (!(key in values)) issues.push(`${language}: Missing key ${key}`);
    for (const [key, value] of Object.entries(values)) {
      const reference = english[key] ?? english[canonical(key)];
      if (reference === undefined) issues.push(`${language}: Unexpected key ${key}`);
      else if (JSON.stringify(placeholders(reference)) !== JSON.stringify(placeholders(value))) issues.push(`${language}: Placeholder mismatch for ${key}`);
      if (!value.trim() || value.includes("\uFFFD")) issues.push(`${language}: Empty or damaged translation ${key}`);
    }
    const instance = createInstance();
    await instance.init({ lng: language, fallbackLng: false, resources: { [language]: { translation: data } }, showSupportNotice: false });
    for (const base of bases) for (const count of [0, 1, 2, 3, 5, 11, 21, 102]) {
      if (instance.t(base, { count }) === base) issues.push(`${language}: Unresolved plural ${base}, count=${count}`);
    }
  }
  for (const file of files(root)) issues.push(...inspectSource(file, fs.readFileSync(file, "utf8"), english));
  return { issues, locales: Object.keys(catalogs).length, keys: Object.keys(english).length };
}

module.exports = { flatten, placeholders, inspectSource, audit };
if (require.main === module) audit().then(({ issues, locales, keys }) => {
  if (issues.length) { console.error(issues.join("\n")); process.exitCode = 1; }
  else console.log(`Localization passed: ${locales} catalogs, ${keys} English keys, plural resolution, placeholders and display literals checked.`);
}).catch((error) => { console.error(error); process.exitCode = 1; });
