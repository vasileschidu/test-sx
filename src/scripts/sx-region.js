/**
 * sx-region.js
 * Region showcases for the SMART Exchange token flows (TCDM-5265): the same
 * pages, shown in British English (?region=uk) or Canadian French (?region=ca).
 *
 * Works like the SMART Disburse flow switch (onboarding-flow.js): `?region=`
 * is remembered for the tab (sessionStorage `sx-region`), no parameter keeps
 * the last one, and the US flow (default) is untouched: with no region this
 * script does nothing.
 *
 * The language packs live next to each flow's launcher:
 *   src/pages/sx-preboarding-regions/{uk,ca}.json
 *   src/pages/sx-onboarding-regions/{uk,ca}.json
 * The pack is chosen from the page's folder (sx-preboarding / sx-onboarding).
 *
 *   { "lang": "fr-CA",
 *     "text":     { "English text": "Translation" },        // exact, whitespace-normalised
 *     "patterns": [ ["^Hi, (.+)$", "Bonjour, $1"] ],         // for text with a value inside
 *     "months":   ["janvier", …], "dateFormat": "{d} {m} {y}" } // "November 27, 2026" -> "27 novembre 2026"
 *
 * Mixed text (a sentence with a bold part or a link) is one key; each inner
 * element is written as <1>…</1>, <2>…</2> in order, e.g.
 *   "We are <1>fast</1> and easy." -> "Nous sommes <1>rapides</1> et simples."
 * The inner elements keep their classes and listeners, only their text changes.
 *
 * Everything the pages draw later (dialogs, errors, step labels) is translated
 * as it appears (MutationObserver), so the flow scripts stay unchanged.
 * Debug: `?i18n=missing` logs the visible English text without a translation;
 * SXRegion.missing() returns it.
 *
 * Loads the pack with a synchronous request so the first paint is already
 * translated (prototype only, local files).
 */
window.SXRegion = (function () {
  "use strict";

  var KEY = "sx-region";
  var REGIONS = { uk: "en-GB", ca: "fr-CA" };
  var FLOW_FOLDERS = { "sx-preboarding": "sx-preboarding-regions", "sx-onboarding": "sx-onboarding-regions", dashboard: "sx-portal-regions", "sx-portal-ca": "sx-portal-ca" };
  var ATTRS = ["placeholder", "aria-label", "title", "alt", "data-tooltip", "aria-description", "label"];

  // ---- Region setting (TCDM-5267) -----------------------------------------------
  // One country setting drives what the token flows show; pages and shared field code
  // read SXRegion.config instead of keeping per-page copies. US is the default and unchanged.
  //   currency      ISO code of the payment amounts
  //   businessId    label of the supplier's business id (+ digits it takes, 0 = free text)
  //   address       labels for the region field (null = none), city and postal code,
  //                 postal pattern + mask; provinces = Province / Territory list (CA)
  //   phone         flag file, "+" prefix, typing mask / placeholder, digits
  //   sample        demo party data shown for the region (the US sample is the default case)
  var CONFIG = {
    us: {
      code: "US", country: "United States", flag: "flag-us.svg", currency: "USD",
      businessId: { label: "Taxpayer Identification Number (TIN)", error: "Enter the 9-digit TIN", digits: 9, placeholder: "000000000" },
      address: { region: "State / Province", city: "City", postal: "Zip / Postal Code", postalError: "Enter a 5-digit ZIP code", postalRe: "^\\d{5}(-\\d{4})?$", postalMask: "", postalMax: 10 },
      phone: { prefix: "+1", digits: 10, placeholder: "", error: "Enter a 10-digit phone number" },
    },
    ca: {
      code: "CA", country: "Canada", flag: "flag-ca.svg", currency: "CAD",
      businessId: { label: "Business Number", error: "Enter the 9-digit Business Number", digits: 9, placeholder: "000000000" },
      address: {
        region: "Province / Territory", city: "City", postal: "Postal Code", postalError: "Enter a valid postal code, for example A0A 0A0",
        postalRe: "^[ABCEGHJKLMNPRSTVXY]\\d[ABCEGHJKLMNPRSTVXY][ -]?\\d[ABCEGHJKLMNPRSTVXY]\\d$", postalMask: "A0A 0A0", postalMax: 7,
        provinces: { AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia", NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon" },
      },
      phone: { prefix: "+1", digits: 10, placeholder: "(000) 000-0000", error: "Enter a 10-digit phone number" },
      sample: { line1: "123 King St W", line2: "Suite 1010", line3: "", city: "Toronto", state: "ON", zip: "M5H 1J9", phone: "(416) 555-0123", businessId: "123456789" },
    },
    uk: {
      code: "GB", country: "United Kingdom", flag: "flag-gb.svg", currency: "GBP",
      businessId: { label: "Company Registration Number", error: "Enter the 8-character Company Registration Number", digits: 0, placeholder: "00000000" },
      address: { region: null, city: "City/Town", postal: "Postcode", postalError: "Enter a valid UK postcode, for example SW1A 1AA", postalMask: "SW1A 1AA", postalMax: 8 },
      phone: { prefix: "+44", digits: 10, placeholder: "0000 000000", error: "Enter a 10-digit phone number" },
      sample: { line1: "14 Westbourne Grove", line2: "Suite 1010", line3: "", city: "London", zip: "W2 5RH", phone: "7741 875498", businessId: "01234567" },
      // The payer (buyer) in the UK showcases, and the SMART Exchange portal customers (src/data/exchanges-uk.json).
      payerAddress: "30 St Mary Axe\nFloor 12\nLondon EC3A 8EP\nUnited Kingdom",
    },
  };

  var api = { region: "us", language: "en", config: CONFIG.us, CONFIG: CONFIG, lang: "en-US", missing: function () { return []; }, t: function (s) { return s; } };

  var params = new URLSearchParams(window.location.search);
  var asked = (params.get("region") || "").toLowerCase();
  var region = "us";
  try {
    if (asked === "us" || REGIONS[asked]) sessionStorage.setItem(KEY, asked);
    region = sessionStorage.getItem(KEY) || "us";
  } catch (e) {
    region = REGIONS[asked] ? asked : "us";
  }
  // The STP walkthrough demo case (?case=<id>, sx-demo-case.js) is a US case: it always runs in the US flow and portal,
  // whatever region the tab remembers from a UK / Canada showcase (the tab's region is left as it is).
  if (params.has("case")) region = "us";
  // Canada: a random Canadian address for the supplier and another for the payer, picked once per tab so
  // every page of the flow shows the same ones (no US sample address in the Canadian flows).
  var CA_ADDRESSES = [
    { line1: "1200 Rue Sherbrooke O", line2: "Bureau 400", city: "Montréal", state: "QC", zip: "H3A 1H6", phone: "(514) 555-0142" },
    { line1: "350 Burrard St", line2: "Suite 1500", city: "Vancouver", state: "BC", zip: "V6C 2G8", phone: "(604) 555-0187" },
    { line1: "801 6 Ave SW", line2: "Floor 12", city: "Calgary", state: "AB", zip: "T2P 3M2", phone: "(403) 555-0119" },
    { line1: "10180 101 St NW", line2: "Suite 2200", city: "Edmonton", state: "AB", zip: "T5J 3S4", phone: "(780) 555-0163" },
    { line1: "275 Portage Ave", line2: "Suite 300", city: "Winnipeg", state: "MB", zip: "R3B 2B3", phone: "(204) 555-0138" },
    { line1: "1801 Hollis St", line2: "Suite 700", city: "Halifax", state: "NS", zip: "B3J 3N4", phone: "(902) 555-0175" },
    { line1: "45 O’Connor St", line2: "Suite 900", city: "Ottawa", state: "ON", zip: "K1P 1A4", phone: "(613) 555-0126" },
    { line1: "123 King St W", line2: "Suite 1010", city: "Toronto", state: "ON", zip: "M5H 1J9", phone: "(416) 555-0123" },
  ];
  function pickCaAddresses() {
    var key = "sx-ca-addr";
    var idx = null;
    try {
      idx = JSON.parse(sessionStorage.getItem(key) || "null");
    } catch (e) {}
    if (!idx || CA_ADDRESSES[idx.supplier] == null || CA_ADDRESSES[idx.payer] == null) {
      var a = Math.floor(Math.random() * CA_ADDRESSES.length);
      var b = (a + 1 + Math.floor(Math.random() * (CA_ADDRESSES.length - 1))) % CA_ADDRESSES.length;
      idx = { supplier: a, payer: b };
      try {
        sessionStorage.setItem(key, JSON.stringify(idx));
      } catch (e) {}
    }
    return idx;
  }
  if (region === "ca") {
    var picked = pickCaAddresses();
    var sup = CA_ADDRESSES[picked.supplier];
    var pay = CA_ADDRESSES[picked.payer];
    CONFIG.ca.sample = { line1: sup.line1, line2: sup.line2, line3: "", city: sup.city, state: sup.state, zip: sup.zip, phone: sup.phone, businessId: "123456789" };
    var prov = CONFIG.ca.address.provinces;
    CONFIG.ca.payerAddress = [pay.line1, pay.line2, pay.city + ", " + prov[pay.state] + " " + pay.zip, "Canada"].join("\n");
  }
  // SMART Exchange portal (dashboard/, TCDM-5296): US and UK only for now; Canada (TCDM-5287 to 5291) shows the US
  // portal until its rules are built. The tab keeps its region for the token flows.
  // Menu pages shared by several products (Intelligence, AP/AR Payments): the region comes from the link only
  // (?region=uk|ca, added by the UK / Canada portal menus below), never from the tab, so SMART Hub keeps its own menu there.
  var CA_SHELL_PAGES = { "insights.html": true, "ap-ar-payments.html": true };
  var onDashboard = window.location.pathname.indexOf("/dashboard/") !== -1;
  var pageFile = window.location.pathname.split("/").pop();
  if (onDashboard && CA_SHELL_PAGES[pageFile]) region = asked === "uk" || asked === "ca" ? asked : "us";
  else if (onDashboard && region !== "uk") region = "us";
  // True on every page of the Canada portal: its copies and the shared menu pages above.
  api.caPortal = region === "ca" && (/\/sx-portal-ca\//.test(window.location.pathname) || (onDashboard && !!CA_SHELL_PAGES[pageFile]));
  api.config = CONFIG[region] || CONFIG.us;
  if (!REGIONS[region]) return api;

  // Canada has two languages: `?lang=en|fr` (remembered for the tab, default en: the payload language; `lang` stands in for it). English is the
  // source text, so en-CA loads no pack: the region config (CAD, Province, A0A 0A0, +1) still applies.
  var LANG_KEY = "sx-lang";
  var askedLang = (params.get("lang") || "").toLowerCase();
  var language = "en";
  if (region === "ca") {
    try {
      if (askedLang === "en" || askedLang === "fr") sessionStorage.setItem(LANG_KEY, askedLang);
      language = sessionStorage.getItem(LANG_KEY) || "en";
    } catch (e) {
      language = askedLang === "fr" ? "fr" : "en";
    }
  }
  api.language = language;
  // The Canada portal (sx-portal-ca/) loads its own en-CA pack (EFT wording) even in English.
  if (region === "ca" && language === "en" && !/\/sx-portal-ca\//.test(location.pathname)) {
    api.region = region;
    api.lang = "en-CA";
    document.documentElement.setAttribute("lang", "en-CA");
    installRegionHelpers(); // phone format + portal links also apply to English Canada (the portal)
    return api;
  }

  // ---- Pack ---------------------------------------------------------------

  var folder = null;
  Object.keys(FLOW_FOLDERS).forEach(function (name) {
    if (window.location.pathname.indexOf("/" + name + "/") !== -1) folder = FLOW_FOLDERS[name];
  });
  var script = document.currentScript;
  if (!folder || !script) return api;
  var url = script.src.replace(/\/scripts\/[^/]*$/, "/pages/" + folder + "/" + region + ".json");

  var pack = null;
  try {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, false);
    xhr.send();
    if (xhr.status === 200 || (xhr.status === 0 && xhr.responseText)) pack = JSON.parse(xhr.responseText);
  } catch (e) {
    pack = null;
  }
  if (!pack) {
    if (window.console) console.warn("[sx-region] language pack not found: " + url);
    return api;
  }

  var TEXT = pack.text || {};
  var PATTERNS = (pack.patterns || []).map(function (p) {
    return [new RegExp(p[0]), p[1]];
  });
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DATE_RE = new RegExp("^(" + MONTHS.join("|") + ") (\\d{1,2}), (\\d{4})$");
  api.region = region;
  api.lang = pack.lang || REGIONS[region];
  document.documentElement.setAttribute("lang", api.lang);

  var seen = Object.create(null); // untranslated text -> true

  function norm(s) {
    return String(s).replace(/\s+/g, " ").trim();
  }

  function lookup(text) {
    var n = norm(text);
    if (!n) return null;
    if (Object.prototype.hasOwnProperty.call(TEXT, n)) return TEXT[n];
    var dm = pack.months && DATE_RE.exec(n);
    if (dm) {
      return (pack.dateFormat || "{d} {m} {y}")
        .replace("{d}", String(Number(dm[2])))
        .replace("{m}", pack.months[MONTHS.indexOf(dm[1])])
        .replace("{y}", dm[3]);
    }
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i][0].test(n)) return n.replace(PATTERNS[i][0], PATTERNS[i][1]);
    }
    return null;
  }

  function note(text) {
    var n = norm(text);
    if (n && /[A-Za-zÀ-ɏ]{2}/.test(n)) seen[n] = true;
  }

  api.t = function (text) {
    var r = lookup(text);
    return r === null ? text : r;
  };

  // ---- Walk ---------------------------------------------------------------

  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, SVG: 1, CODE: 1 };

  function skipEl(el) {
    return !el || SKIP[el.tagName && el.tagName.toUpperCase()] || (el.closest && el.closest("[data-no-i18n]"));
  }

  function setText(node, translated) {
    var v = node.nodeValue;
    var lead = (v.match(/^\s*/) || [""])[0];
    var trail = (v.match(/\s*$/) || [""])[0];
    var next = lead + translated + trail;
    if (next !== v) node.nodeValue = next;
  }

  /** A sentence with inline elements: one key with <1>…</1> markers. */
  function mixed(el) {
    var kids = el.childNodes;
    var elements = [];
    var hasText = false;
    var key = "";
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 3) {
        if (norm(k.nodeValue)) hasText = true;
        key += k.nodeValue;
      } else if (k.nodeType === 1) {
        if (k.tagName === "BR") {
          key += "<br>";
        } else if (k.children.length === 0 && !SKIP[k.tagName.toUpperCase()]) {
          elements.push(k);
          key += "<" + elements.length + ">" + k.textContent + "</" + elements.length + ">";
        } else {
          return false; // nested or icon child: translate the text nodes one by one
        }
      }
    }
    if (!elements.length || !hasText) return false;
    var translated = lookup(key);
    if (translated === null) {
      note(key);
      return false;
    }
    var frag = document.createDocumentFragment();
    var re = /<(\d+)>([\s\S]*?)<\/\1>|<br>/g;
    var last = 0;
    var m;
    while ((m = re.exec(translated))) {
      if (m.index > last) frag.appendChild(document.createTextNode(translated.slice(last, m.index)));
      if (m[0] === "<br>") {
        frag.appendChild(document.createElement("br"));
      } else {
        var child = elements[Number(m[1]) - 1];
        if (child) {
          child.textContent = m[2];
          frag.appendChild(child);
        }
      }
      last = m.index + m[0].length;
    }
    if (last < translated.length) frag.appendChild(document.createTextNode(translated.slice(last)));
    el.textContent = "";
    el.appendChild(frag);
    return true;
  }

  function attrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (!v) continue;
      var t = lookup(v);
      if (t !== null) {
        if (t !== v) el.setAttribute(ATTRS[i], t);
      } else if (ATTRS[i] !== "alt" || v.length > 3) {
        note(v);
      }
    }
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type) && el.value) {
      var tv = lookup(el.value);
      if (tv !== null && tv !== el.value) el.value = tv;
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      if (!skipEl(root.parentNode)) text(root);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && skipEl(root)) return;
    if (root.nodeType === 1) {
      attrs(root);
      if (mixed(root)) {
        var inner = root.querySelectorAll("*");
        for (var j = 0; j < inner.length; j++) attrs(inner[j]);
        return;
      }
    }
    var kids = root.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.nodeType === 3) text(c);
      else if (c.nodeType === 1) walk(c);
    }
  }

  function text(node) {
    var t = lookup(node.nodeValue);
    if (t === null) note(node.nodeValue);
    else setText(node, t);
  }

  // ---- Observe ------------------------------------------------------------

  var observer = new MutationObserver(function (records) {
    observer.disconnect();
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      if (r.type === "childList") {
        for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
        if (r.target.nodeType === 1 && r.target.childNodes.length && !skipEl(r.target)) mixed(r.target);
      } else if (r.type === "characterData") {
        if (r.target.parentNode && !skipEl(r.target.parentNode)) {
          if (!(r.target.parentNode.nodeType === 1 && mixed(r.target.parentNode))) text(r.target);
        }
      } else if (r.type === "attributes" && !skipEl(r.target)) {
        attrs(r.target);
      }
    }
    start();
  });

  function start() {
    observer.observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS.concat(["value"]),
    });
  }

  walk(document);
  start();
  document.addEventListener("DOMContentLoaded", function () {
    walk(document);
    if (params.get("i18n") === "missing" || params.get("i18n") === "dump") {
      setTimeout(function () {
        var list = api.missing();
        if (window.console) console.warn("[sx-region] untranslated (" + list.length + "):", list);
        if (params.get("i18n") === "dump") {
          var out = document.createElement("script");
          out.type = "application/json";
          out.id = "sxr-missing";
          out.setAttribute("data-no-i18n", "");
          out.textContent = JSON.stringify(list);
          document.body.appendChild(out);
        }
      }, 3500);
    }
  });

  /** Visible English text still in the page (text nodes and attributes). */
  api.missing = function () {
    var out = [];
    var w = document.createTreeWalker(document.body || document, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = w.nextNode())) {
      var p = n.parentNode;
      if (!p || skipEl(p) || p.offsetParent === null) continue;
      var s = norm(n.nodeValue);
      if (s && /[A-Za-zÀ-ɏ]{2}/.test(s) && lookup(s) === null && !isTranslated(s)) out.push(s);
    }
    Object.keys(seen).forEach(function (s) {
      if (out.indexOf(s) === -1 && lookup(s) === null && !isTranslated(s)) out.push(s);
    });
    return out.filter(function (s) {
      return !isTranslated(norm(s.replace(/<\/?\d+>|<br>/g, " ")));
    });
  };

  var VALUES = null;
  function isTranslated(s) {
    if (!VALUES) {
      VALUES = Object.create(null);
      Object.keys(TEXT).forEach(function (k) {
        var v = norm(TEXT[k].replace(/<\/?\d+>|<br>/g, " "));
        VALUES[v] = true;
        // a translated sentence is re-read piece by piece after it is drawn
        v.split(/(?<=[.!?:])\s+/).forEach(function (part) {
          VALUES[part] = true;
        });
      });
    }
    return !!VALUES[s];
  }

  installRegionHelpers();

  function installRegionHelpers() {
  // UK phone (TCDM-5277): "+44 4567 894523" (country code, 4 + 6 digits); the watermark is "+44 0000 000000".
  // A national leading 0 is dropped; typed into a field it keeps the +44 prefix. Other regions: unchanged.
  // Canada portal (TCDM-5291): "+1 (456) 789-4523", watermark "+1 (000) 000-0000" (the ticket's watermark is one digit short, TODO(confirm)).
  api.regionalPhone = region === "uk" || region === "ca";
  api.phoneRe = region === "ca" ? /^\+1 \(\d{3}\) \d{3}-\d{4}$/ : /^\+44 \d{4} \d{6}$/;
  api.formatPhone = function (value) {
    if (region === "ca") {
      var c = String(value || "").trim().replace(/^\+\s*1/, "").replace(/\D/g, "").slice(0, 10);
      if (!c) return "";
      return "+1 (" + c.slice(0, 3) + (c.length >= 3 ? ")" : "") + (c.length > 3 ? " " + c.slice(3, 6) : "") + (c.length > 6 ? "-" + c.slice(6) : "");
    }
    if (region !== "uk") return value;
    var v = String(value || "").trim();
    var d = v.replace(/^\+\s*44/, "").replace(/\D/g, "").replace(/^0+/, "").slice(0, 10);
    if (!d) return "";
    return "+44 " + d.slice(0, 4) + (d.length > 4 ? " " + d.slice(4) : "");
  };
  api.phoneWatermark = region === "ca" ? "+1 (000) 000-0000" : "+44 0000 000000";
  // Phone as shown on a UK page: a stored non-UK sample number (the user store is shared with the US portal)
  // is shown as a +44 number built from its last 10 digits, so no +1 number reaches a UK screen.
  api.localPhone = function (value) {
    var v = String(value || "").trim();
    if (region === "ca") return api.formatPhone(v);
    if (region !== "uk" || !v || /^\+\s*44/.test(v)) return api.formatPhone(v);
    var d = v.replace(/\D/g, "").slice(-10);
    return api.formatPhone("+44" + d.replace(/^0+/, ""));
  };

  // Links of the UK / Canada SMART Exchange portal stay in that portal (each product is its own world):
  //  - Canada: its pages live in sx-portal-ca/ (the UK moved to ?region=uk, TCDM-5296) but the sidebar links
  //    (relative to <base> = dashboard/) point at the US pages; a page with a Canada copy goes to the copy.
  //  - Menu pages shared with other products (Intelligence, AP/AR Payments) get ?region=uk|ca, because there the
  //    region comes from the link only (SMART Hub opens the same pages without it).
  // The link's href is rewritten before the browser follows it, so new-tab / middle clicks keep the portal too.
  var CA_COPY_PAGES = { "supplier-portal.html": true, "payment-preferences.html": true, "my-company-profile.html": true, "user-management.html": true, "user-profile.html": true };
  var PORTAL_REGION = api.caPortal ? "ca" : region === "uk" && (onDashboard || /\/sx-portal-uk\//.test(location.pathname)) ? "uk" : null;
  if (PORTAL_REGION) {
    var keepPortal = function (e) {
      var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!link) return;
      var url;
      try {
        url = new URL(link.getAttribute("href"), document.baseURI);
      } catch (err) {
        return;
      }
      var file = url.pathname.split("/").pop();
      if (url.origin !== location.origin || url.pathname.indexOf("/dashboard/") === -1) return;
      if (PORTAL_REGION === "ca" && CA_COPY_PAGES[file]) {
        link.href = url.pathname.replace("/dashboard/", "/sx-portal-ca/") + url.search + url.hash;
      } else if (CA_SHELL_PAGES[file]) {
        url.searchParams.set("region", PORTAL_REGION);
        link.href = url.toString();
      }
    };
    document.addEventListener("pointerdown", keepPortal, true);
    document.addEventListener("click", keepPortal, true);
    document.addEventListener("auxclick", keepPortal, true);
  }

  }

  return api;
})();
