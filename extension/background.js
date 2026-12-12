// Opens the welcome page: once on install, and when the button on a video asks
// for it before the first run ("Turn on Safi"), focusing the page if it is
// already open. The tab and document that asked are kept for "Back to the video".
// Tabs that were open before need a reload before Safi can work in them.
async function openWelcome() {
  const url = chrome.runtime.getURL("welcome.html");
  const [tab] = await chrome.tabs.query({ url });
  if (!tab) {
    await chrome.tabs.create({ url });
    return;
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows?.update?.(tab.windowId, { focused: true });
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Seed the handshake token on install/update so content scripts can read it
  // from storage without waking an idle background script.
  engineToken().catch(() => {});
  // Compare the reason as a string: some builds omit OnInstalledReason.
  if (reason === "install") openWelcome();
});

// The hidden frame's secret (see engine.js), made here and nowhere else.
// Requests are answered one at a time, so tabs that start together all get
// the one that is stored; a stored one is never replaced.
let tokens = Promise.resolve();
function engineToken() {
  const next = tokens.then(async () => {
    const { engineToken } = await chrome.storage.local.get("engineToken");
    if (engineToken) return engineToken;
    const token = crypto.randomUUID();
    await chrome.storage.local.set({ engineToken: token });
    return token;
  });
  tokens = next.catch(() => {});
  return next;
}

// Only the extension's own scripts can send these (pages cannot reach it).
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "open-welcome") {
    const asked = sender.tab ? chrome.storage.session.set({
      videoTab: { id: sender.tab.id, frameId: sender.frameId, documentId: sender.documentId },
    }) : Promise.resolve();
    asked.catch(() => {}).then(openWelcome);
  }
  if (message?.type === "sites-state") {
    chrome.storage.local.get(SITE_KEY).then((r) => sendResponse({ enabled: r[SITE_KEY] ?? [] }));
    return true;
  }
  if (HAS_SITES && message?.type === "site-enable") {
    enableSite(message.id).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
  if (HAS_SITES && message?.type === "site-disable") {
    disableSite(message.id).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
  if (message?.type !== "engine-token") return;
  engineToken().then((token) => sendResponse({ token }), () => sendResponse({}));
  return true; // Chrome keeps sendResponse available for the async reply.
});

// ---- Optional sites (experimental) ----
// The shipped manifest only matches YouTube. To run Safi on another site the
// user turns it on in the popup; that grants host access for that origin and
// registers the same content scripts for it. Removing the grant unregisters
// them. Registration is idempotent, so it is safe to re-run on every start.
//
// The unit tests load this file without its imports and with a small chrome
// stand-in; the feature guard keeps that (and any browser without the newer
// APIs) from crashing the whole background script.
import { OPTIONAL_SITES, SCRIPT_GROUPS, originsOf } from "./sites.js";

const HAS_SITES = typeof OPTIONAL_SITES !== "undefined" && !!chrome?.scripting && !!chrome?.permissions;
const SITE_KEY = "enabledSites";

async function loadEnabled() {
  const { [SITE_KEY]: enabled } = await chrome.storage.local.get(SITE_KEY);
  return Array.isArray(enabled) ? enabled : [];
}

async function registerSite(site) {
  for (const group of SCRIPT_GROUPS) {
    const id = `safi-${site.id}-${group.id}`;
    // Replace if a previous version registered it.
    try { await chrome.scripting.unregisterContentScripts({ ids: [id] }); } catch {}
    await chrome.scripting.registerContentScripts([{
      id,
      matches: site.matches,
      js: group.js,
      css: group.css,
      runAt: "document_start",
      allFrames: true,
      world: group.world,
      persistAcrossSessions: true,
    }]);
  }
}

async function unregisterSite(site) {
  const ids = SCRIPT_GROUPS.map((g) => `safi-${site.id}-${g.id}`);
  try { await chrome.scripting.unregisterContentScripts({ ids }); } catch {}
}

// Re-register everything still enabled (e.g. after an update cleared them).
async function syncRegistered() {
  const enabled = await loadEnabled();
  for (const site of OPTIONAL_SITES) {
    if (enabled.includes(site.id)) await registerSite(site).catch(() => {});
  }
}
if (HAS_SITES) {
  chrome.runtime.onStartup?.addListener(() => { syncRegistered(); });
  chrome.runtime.onInstalled?.addListener(() => { syncRegistered(); });
}

// Tabs that were already open when the site was switched on would otherwise
// wait for a reload. Inject the same scripts into them now, so the Safi button
// appears on the video the user is already watching.
async function injectIntoOpenTabs(site) {
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: site.matches }); } catch { return; }
  for (const tab of tabs) {
    if (!tab || tab.id == null) continue;
    for (const group of SCRIPT_GROUPS) {
      try {
        if (group.css && group.css.length) {
          await chrome.scripting.insertCSS({ target: { tabId: tab.id, allFrames: true }, files: group.css });
        }
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: group.js,
          world: group.world,
        });
      } catch {}
    }
  }
}

async function enableSite(id) {
  const site = OPTIONAL_SITES.find((s) => s.id === id);
  if (!site) return { ok: false };
  const granted = await chrome.permissions.request({ origins: originsOf(site) });
  if (!granted) return { ok: false };
  await registerSite(site);
  const enabled = new Set(await loadEnabled());
  enabled.add(id);
  await chrome.storage.local.set({ [SITE_KEY]: [...enabled] });
  // Live tabs: drop the scripts in immediately instead of asking for a reload.
  await injectIntoOpenTabs(site);
  return { ok: true };
}

async function disableSite(id) {
  const site = OPTIONAL_SITES.find((s) => s.id === id);
  if (!site) return { ok: false };
  await unregisterSite(site);
  const enabled = new Set(await loadEnabled());
  enabled.delete(id);
  await chrome.storage.local.set({ [SITE_KEY]: [...enabled] });
  try { await chrome.permissions.remove({ origins: originsOf(site) }); } catch {}
  return { ok: true };
}


