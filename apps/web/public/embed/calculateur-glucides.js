/*!
 * Pace Yourself — calculateur de glucides trail intégrable.
 * Usage : https://pace-yourself.com/calculateur-glucides-trail/integrer
 *
 * Le script cherche le lien <a data-pace-yourself-widget="calculateur-glucides"> qui pointe
 * vers pace-yourself.com et affiche le calculateur juste au-dessus. Le lien reste en place :
 * sans lui, le calculateur ne s'affiche pas.
 *
 * Option marque : data-marque="1DEFY" (et data-produits="slug-gel,slug-boisson,slug-barre")
 * exprime le résultat avec les produits de cette marque, avec un lien d'achat.
 */
(function () {
  "use strict";

  var ATTRIBUTE = "data-pace-yourself-widget";
  var WIDGET = "calculateur-glucides";
  var RESIZE_MESSAGE = "pace-yourself:carb-calculator:resize";
  var FRAME_PATH = "/embed/calculateur-glucides";
  var CALCULATOR_PATH = "/calculateur-glucides-trail";
  var ALLOWED_HOSTS = { "pace-yourself.com": true, "www.pace-yourself.com": true };

  var currentScript = document.currentScript;
  var origin = "https://pace-yourself.com";
  try {
    if (currentScript && currentScript.src) {
      var scriptOrigin = new URL(currentScript.src).origin;
      // Preview deployments serve their own copy; production embeds always point at the main site.
      if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(scriptOrigin) || /^http:\/\/localhost(:\d+)?$/.test(scriptOrigin)) {
        origin = scriptOrigin;
        ALLOWED_HOSTS[new URL(scriptOrigin).hostname] = true;
      }
    }
  } catch (error) {
    // Keep the production origin.
  }

  var frames = [];

  function isValidLink(link) {
    try {
      var url = new URL(link.href, window.location.href);
      if (!ALLOWED_HOSTS[url.hostname]) return false;
      if (url.pathname.replace(/\/$/, "") !== CALCULATOR_PATH) return false;
    } catch (error) {
      return false;
    }
    return true;
  }

  function mount(link) {
    if (link.getAttribute("data-pace-yourself-mounted") === "true") return;
    if (!isValidLink(link)) {
      if (window.console) window.console.warn("[Pace Yourself] Le lien du widget doit pointer vers " + origin + CALCULATOR_PATH);
      return;
    }
    link.setAttribute("data-pace-yourself-mounted", "true");

    var frameUrl = new URL(FRAME_PATH, origin);
    frameUrl.searchParams.set("ref", window.location.hostname);
    // Optional: show the result with one brand's catalog products (and chosen product slugs).
    var brand = link.getAttribute("data-marque");
    var products = link.getAttribute("data-produits");
    if (brand) frameUrl.searchParams.set("marque", brand.slice(0, 80));
    if (brand && products) frameUrl.searchParams.set("produits", products.slice(0, 400));

    var iframe = document.createElement("iframe");
    iframe.src = frameUrl.toString();
    iframe.title = "Calculateur de glucides trail — Pace Yourself";
    iframe.loading = "lazy";
    iframe.setAttribute("scrolling", "no");
    iframe.style.cssText = "display:block;width:100%;max-width:960px;height:900px;border:0;border-radius:16px;overflow:hidden;margin:0 0 8px;";

    link.parentNode.insertBefore(iframe, link);
    if (!link.style.display) link.style.display = "inline-block";
    frames.push(iframe);
  }

  function mountAll() {
    var links = document.querySelectorAll("a[" + ATTRIBUTE + '="' + WIDGET + '"]');
    for (var i = 0; i < links.length; i += 1) mount(links[i]);
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== origin) return;
    var data = event.data;
    if (!data || data.type !== RESIZE_MESSAGE || typeof data.height !== "number") return;
    for (var i = 0; i < frames.length; i += 1) {
      if (frames[i].contentWindow === event.source) {
        frames[i].style.height = Math.max(320, Math.min(4000, Math.ceil(data.height))) + "px";
      }
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAll);
  } else {
    mountAll();
  }
})();
