// Toolbar popup: one-time consent, then the default for every video the user opens.
import { localizePage, localizeWithGlyph, t } from "./i18n.js";
import { loadSettings } from "./settings.js";

const $ = (id) => document.getElementById(id);
localizePage();
$("help").href = t("link_help_url");
$("privacy").href = t("link_privacy_url");

// The logo in the catalog's language: Arabic has its own, with «صافي».
const logo = document.querySelector(".popup-header img");
if (document.documentElement.lang === "ar") {
  document.querySelector(".popup-header source").srcset = "icons/safi-logo-ar-paper.svg";
  logo.src = "icons/safi-logo-ar-ink.svg";
}
logo.alt = t("extension_name");

function show(consented) {
  $("consent").hidden = consented;
  $("settings").hidden = !consented;
}

// The switch sets the default for every video the user opens. The player button changes one video.
function hint() {
  const on = $("autoStart").checked;
  localizeWithGlyph($("oneVideo"), on ? "popup_default_on" : "popup_one_video", { on });
  $("autoStart").setAttribute("aria-describedby", "oneVideo");
}

// `consented` stays false until the user turns Safi on, here or on the first-run page.
function render(stored) {
  $("autoStart").checked = stored.autoStart;
  hint();
  show(stored.consented);
}
loadSettings().then(render);
$("accept").addEventListener("click", async () => {
  await chrome.storage.sync.set({ consented: true });
  $("done").hidden = false;
  show(true);
  $("autoStart").focus();
});
$("autoStart").addEventListener("change", () => {
  hint();
  chrome.storage.sync.set({ autoStart: $("autoStart").checked });
});

// ---- Optional sites (experimental) ----
import { OPTIONAL_SITES } from "./sites.js";

async function renderSites() {
  const { enabled = [] } = await chrome.runtime.sendMessage({ type: "sites-state" }).catch(() => ({}));
  const list = $("siteList");
  list.replaceChildren();
  for (const site of OPTIONAL_SITES) {
    const li = document.createElement("li");
    li.className = "site-row";
    const name = document.createElement("span");
    name.className = "site-name";
    name.textContent = t(site.label);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "site-toggle";
    const on = enabled.includes(site.id);
    btn.dataset.on = String(on);
    btn.textContent = t(on ? "multisite_disable" : "multisite_enable");
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const type = on ? "site-disable" : "site-enable";
      const res = await chrome.runtime.sendMessage({ type, id: site.id }).catch(() => ({ ok: false }));
      btn.disabled = false;
      if (!res?.ok) { btn.textContent = t("multisite_failed"); return; }
      renderSites();
    });
    li.append(name, btn);
    list.append(li);
  }
}

function showSites() {
  $("sites").hidden = false;
  renderSites();
}

// Show the optional-sites section alongside the settings once consented.
const origShow = show;
show = function (consented) {
  origShow(consented);
  if (consented) showSites(); else $("sites").hidden = true;
};
