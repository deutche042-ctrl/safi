// The optional (experimental) sites stay in sync with the shipped manifest and
// with the content-script groups the background re-registers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OPTIONAL_SITES, SCRIPT_GROUPS, originsOf } from "../../extension/sites.js";

const manifest = JSON.parse(readFileSync(new URL("../../extension/manifest.json", import.meta.url), "utf8"));

test("every optional site is declared in optional_host_permissions", () => {
  const declared = new Set(manifest.optional_host_permissions ?? []);
  for (const site of OPTIONAL_SITES) {
    for (const match of site.matches) {
      assert.ok(declared.has(match), `${site.id}: ${match} not in optional_host_permissions`);
    }
  }
});

test("optional host permissions are only the ones the sites need", () => {
  const needed = new Set(OPTIONAL_SITES.flatMap((s) => s.matches));
  for (const pattern of manifest.optional_host_permissions) {
    assert.ok(needed.has(pattern), `${pattern} is declared but unused`);
  }
});

test("the separator frame is web-accessible on every optional site", () => {
  const resources = manifest.web_accessible_resources[0];
  assert.ok(resources.resources.includes("separator.html"));
  for (const site of OPTIONAL_SITES) {
    for (const match of site.matches) {
      assert.ok(resources.matches.includes(match), `${match} cannot load separator.html`);
    }
  }
});

test("script groups match the shipped content_scripts", () => {
  const shippedMain = manifest.content_scripts.find((c) => c.js.includes("capture.js"));
  const shippedContent = manifest.content_scripts.find((c) => c.js.includes("content.bundle.js"));
  const main = SCRIPT_GROUPS.find((g) => g.id === "main");
  const content = SCRIPT_GROUPS.find((g) => g.id === "content");
  assert.deepEqual(main.js, shippedMain.js);
  assert.equal(main.world, "MAIN");
  assert.deepEqual(content.js, shippedContent.js);
  assert.deepEqual(content.css, shippedContent.css);
  assert.equal(content.world, "ISOLATED");
});

test("the scripting permission is present for dynamic registration", () => {
  assert.ok(manifest.permissions.includes("scripting"));
});

test("originsOf turns match patterns into grantable origins", () => {
  assert.deepEqual(originsOf({ matches: ["https://www.tiktok.com/*"] }), ["https://www.tiktok.com/*"]);
});
