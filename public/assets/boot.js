// Loaded in <head>: applies the saved theme before paint, and lets one page hand data to another tool page.
(function () {
  try { var t = localStorage.getItem("bitk.theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) {}
  // Colour scheme (Aurora when not set)
  try { var pal = localStorage.getItem("bitk.palette"); if (/^(antarctica|galapagos|aotearoa)$/.test(pal || "")) document.documentElement.setAttribute("data-palette", pal); } catch (e) {}
  // Reading options (font and spacing), also before paint
  try {
    var f = localStorage.getItem("bitk.font"), sp = localStorage.getItem("bitk.space");
    if (f) document.documentElement.setAttribute("data-font", f);
    if (sp) document.documentElement.setAttribute("data-space", sp);
  } catch (e) {}
  // Tab icon in the scheme's colour (the files in assets/ stay purple for Aurora)
  var LOGO = { antarctica: "#1d5d64", galapagos: "#a3000a", aotearoa: "#2f5700" };
  function setIcon() {
    var c = LOGO[document.documentElement.getAttribute("data-palette") || ""], links = document.querySelectorAll('link[rel="icon"]');
    for (var i = 0; i < links.length; i++) {
      var l = links[i];
      if (!l.getAttribute("data-orig")) l.setAttribute("data-orig", l.getAttribute("href") + "|" + (l.getAttribute("type") || "") + "|" + (l.getAttribute("sizes") || ""));
      var o = l.getAttribute("data-orig").split("|");
      if (!c) { l.setAttribute("href", o[0]); if (o[1]) l.setAttribute("type", o[1]); if (o[2]) l.setAttribute("sizes", o[2]); continue; }
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><clipPath id="c"><circle cx="32" cy="32" r="31"/></clipPath><circle cx="32" cy="32" r="31" fill="' + c + '"/><g clip-path="url(#c)"><path fill="#ffffff" d="M44.6 41.6c3.4-3.6 6.4-8.6 8.2-14.6.6-2 3-2.2 3.4-.2 1 5.6-1 13.4-5.6 19.2z"/><path fill="#ffffff" d="M32 13c-11 0-18 7.6-18 17.4 0 4.6 1.6 8.4 4.4 11.4C12 46 8 53 7 64h50c-1-11-5-18-11.4-22.2 2.8-3 4.4-6.8 4.4-11.4C50 20.6 43 13 32 13z"/><path fill="' + c + '" d="M32 15.6c-9.4 0-15 6.1-15 14.1 0 2.6.7 5 2 7 2.8-4.4 7.4-7 13-7s10.2 2.6 13 7c1.3-2 2-4.4 2-7 0-8-5.6-14.1-15-14.1z"/><path fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round" d="M19.6 44.5C16.5 50 15 56 14.6 66"/><path fill="none" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round" d="M32 44.6c-6 0-9.6 6-9.6 13.4 0 3 .4 5.6 1.2 8M32 44.6c6 0 9.6 6 9.6 13.4 0 3-.4 5.6-1.2 8"/><circle cx="26" cy="26.2" r="2.6" fill="#ffffff"/><circle cx="38" cy="26.2" r="2.6" fill="#ffffff"/><path fill="' + c + '" d="M27.8 32.6h8.4L32 40.4z"/></g></svg>';
      l.setAttribute("type", "image/svg+xml"); l.removeAttribute("sizes");
      l.setAttribute("href", "data:image/svg+xml," + encodeURIComponent(svg));
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setIcon); else setIcon();
  try { new MutationObserver(setIcon).observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] }); } catch (e) {}

  var KEY = "bitk.handoff";
  window.BITK = {
    // Stored in this browser only, read once, and ignored after 2 minutes.
    give: function (obj) { try { obj.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(obj)); return true; } catch (e) { return false; } },
    take: function () {
      try {
        var s = localStorage.getItem(KEY); if (!s) return null;
        localStorage.removeItem(KEY);
        var o = JSON.parse(s); return o && Date.now() - (o.at || 0) < 120000 ? o : null;
      } catch (e) { return null; }
    }
  };
})();
