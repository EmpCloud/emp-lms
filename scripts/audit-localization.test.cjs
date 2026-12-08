const { test } = require("node:test");
const assert = require("node:assert/strict");
const { inspectSource, placeholders, audit } = require("./audit-localization.cjs");

test("detects render branches, template accessibility labels, and notifications", () => {
  const source = 'const view = <div><p>{busy ? "Loading" : "Ready"}</p><button aria-label={`Page ${page}`} /></div>; toast.error("Try again");';
  const issues = inspectSource("Example.tsx", source, {});
  assert.equal(issues.length, 4);
  assert.ok(issues.some((message) => message.includes("Page")));
});

test("accepts translated plural calls, authored data and non-display IDs", () => {
  const source = 'const view = <div className={busy ? "hidden" : "flex"}>{status === "completed" && <p>{t("courses", { count })}{course.title}</p>}</div>;';
  assert.deepEqual(inspectSource("Example.tsx", source, { courses_one: "{{count}} course", courses_other: "{{count}} courses" }), []);
  assert.equal(inspectSource("Example.tsx", '<p>{t("absent.key")}</p>', {}).length, 1);
  assert.deepEqual(placeholders("{{total}} / {{count, number}}"), ["count", "total"]);
});

test("all application catalogs and static display paths pass", async () => {
  const result = await audit();
  assert.equal(result.locales, 9);
  assert.deepEqual(result.issues, []);
});
