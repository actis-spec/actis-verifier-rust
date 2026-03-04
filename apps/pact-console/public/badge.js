/**
 * Embeddable ACTIS verification badge.
 * No build step; load as static script. Config via script tag data-* attributes.
 * data-console-base overrides default (https://pact.cloud). Click opens consoleBase/verify/<bundleId>.
 */
(function () {
  "use strict";

  var defaultProdApiBase = "https://pact.cloud";
  var defaultProdConsoleBase = "https://pact.cloud";
  var fetchTimeoutMs = 5000;

  function findBadgeScripts() {
    var scripts = document.getElementsByTagName("script");
    var out = [];
    for (var i = 0; i < scripts.length; i++) {
      var s = scripts[i];
      var src = (s.getAttribute("src") || "").toLowerCase();
      if (src.indexOf("badge.js") !== -1 && s.getAttribute("data-bundle")) {
        out.push(s);
      }
    }
    return out;
  }

  function getConfig(scriptEl) {
    var bundleId = (scriptEl.getAttribute("data-bundle") || "").trim();
    var apiBase = (scriptEl.getAttribute("data-api-base") || defaultProdApiBase).replace(/\/$/, "");
    var consoleBase = (scriptEl.getAttribute("data-console-base") || defaultProdConsoleBase).replace(/\/$/, "");
    var theme = (scriptEl.getAttribute("data-theme") || "dark").toLowerCase();
    if (theme !== "light") theme = "dark";
    var size = (scriptEl.getAttribute("data-size") || "md").toLowerCase();
    if (size !== "sm") size = "md";
    return { bundleId: bundleId, apiBase: apiBase, consoleBase: consoleBase, theme: theme, size: size };
  }

  function pillStyles(theme, state, size) {
    var bg = "#6b7280";
    var fg = "#fff";
    if (state === "verified") {
      bg = "#22c55e";
      fg = "#fff";
    } else if (state === "partial") {
      bg = "#eab308";
      fg = "#000";
    } else if (state === "noncompliant") {
      bg = "#dc2626";
      fg = "#fff";
    } else if (theme === "light" && (state === "loading" || state === "unverified" || state === "missing")) {
      bg = "#e5e7eb";
      fg = "#374151";
    }
    var fontSize = size === "sm" ? "0.7rem" : "0.75rem";
    return (
      "display:inline-block;padding:0.2rem 0.5rem;border-radius:9999px;font-size:" +
      fontSize +
      ";font-weight:500;color:" +
      fg +
      ";background-color:" +
      bg +
      ";cursor:pointer;text-decoration:none;border:none;font-family:system-ui,-apple-system,sans-serif;"
    );
  }

  function createPill(config, state, text) {
    var styles = pillStyles(config.theme, state, config.size);
    var a = document.createElement("a");
    a.setAttribute("style", styles);
    a.setAttribute("href", config.consoleBase + "/verify/" + encodeURIComponent(config.bundleId));
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
    a.textContent = text;
    return a;
  }

  function insertAfter(el, node) {
    if (el.nextSibling) {
      el.parentNode.insertBefore(node, el.nextSibling);
    } else {
      el.parentNode.appendChild(node);
    }
  }

  function fetchWithTimeout(url, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () {
        reject(new Error("timeout"));
      }, ms);
      fetch(url)
        .then(function (res) {
          clearTimeout(t);
          resolve(res);
        })
        .catch(function (err) {
          clearTimeout(t);
          reject(err);
        });
    });
  }

  function runBadge(scriptEl) {
    var config = getConfig(scriptEl);
    var pill = createPill(config, "loading", "Verifying…");
    if (!config.bundleId) {
      pill.textContent = "Missing bundle id";
      pill.style.backgroundColor = "#6b7280";
      pill.style.color = "#fff";
      pill.removeAttribute("href");
      pill.style.cursor = "default";
      insertAfter(scriptEl, pill);
      return;
    }

    insertAfter(scriptEl, pill);

    var apiUrl = config.apiBase + "/v1/verify/" + encodeURIComponent(config.bundleId) + "?format=compact";
    fetchWithTimeout(apiUrl, fetchTimeoutMs)
      .then(function (res) {
        if (res.status === 404) {
          pill.textContent = "Unverified";
          pill.style.backgroundColor = "#6b7280";
          pill.style.color = "#fff";
          return;
        }
        if (!res.ok) {
          pill.textContent = "Unverified";
          pill.style.backgroundColor = "#6b7280";
          pill.style.color = "#fff";
          return;
        }
        return res.json();
      })
      .then(function (data) {
        if (!data) return;
        // Prefer actis_status; map legacy pas_status for display
        var status = data.actis_status ?? data.pas_status;
        if (status === "ACTIS_VERIFIED" || status === "ACTIS_COMPATIBLE" || status === "PAS_COMPATIBLE") {
          pill.textContent = "ACTIS Verified";
          pill.style.backgroundColor = "#22c55e";
          pill.style.color = "#fff";
        } else if (status === "ACTIS_PARTIAL" || status === "PAS_PARTIAL") {
          pill.textContent = "ACTIS Partial";
          pill.style.backgroundColor = "#eab308";
          pill.style.color = "#000";
        } else if (status === "ACTIS_NONCOMPLIANT" || status === "PAS_NONCOMPLIANT") {
          pill.textContent = "ACTIS Noncompliant";
          pill.style.backgroundColor = "#dc2626";
          pill.style.color = "#fff";
        } else {
          pill.textContent = "Unverified";
          pill.style.backgroundColor = "#6b7280";
          pill.style.color = "#fff";
        }
      })
      .catch(function () {
        pill.textContent = "Unverified";
        pill.style.backgroundColor = "#6b7280";
        pill.style.color = "#fff";
      });
  }

  function init() {
    var scripts = findBadgeScripts();
    for (var i = 0; i < scripts.length; i++) {
      runBadge(scripts[i]);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
