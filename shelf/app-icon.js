/* Home-screen app helpers for /recipes/, /read/ and /watch/ (loaded on recipe pages by recipe.js).
   1. Refresh button: opened from the Home Screen there's no pull-to-refresh, so in that mode this
      adds a ↻ button to the right of the navbar.
   2. Icon: iPhone wants a PNG apple-touch-icon, but the icons live as SVGs in /img/apps/. With
      data-icon set, this draws the SVG onto a 180px canvas and points the apple-touch-icon link
      at the PNG it makes, so Safari picks it up on "Add to Home Screen". Usage, in <head>:
      <script src="/shelf/app-icon.js" data-icon="/img/apps/watch.svg"></script> */
(function () {
	var script = document.currentScript;

	function addRefresh() {
		var standalone = window.navigator.standalone === true ||
			(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
		if (!standalone || document.querySelector(".app-refresh")) return;
		var bar = document.querySelector(".navbar .container") || document.body;
		var btn = document.createElement("button");
		btn.type = "button";
		btn.className = "app-refresh";
		btn.setAttribute("aria-label", "Refresh");
		btn.textContent = "↻";
		btn.style.cssText = "margin-left:auto;background:none;border:1px solid #555;border-radius:50%;" +
			"width:34px;height:34px;color:#95e1d3;font-size:1.15rem;line-height:1;cursor:pointer";
		btn.addEventListener("click", function () {
			btn.style.transform = "rotate(360deg)";
			btn.style.transition = "transform 0.4s";
			location.reload();
		});
		bar.appendChild(btn);
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addRefresh);
	else addRefresh();

	var src = script && script.getAttribute("data-icon");
	if (!src) return;
	var link = document.createElement("link");
	link.rel = "apple-touch-icon";
	link.href = src;
	document.head.appendChild(link);
	var img = new Image();
	img.onload = function () {
		try {
			var c = document.createElement("canvas");
			c.width = 180;
			c.height = 180;
			c.getContext("2d").drawImage(img, 0, 0, 180, 180);
			link.href = c.toDataURL("image/png");
		} catch (e) { /* keep the SVG link */ }
	};
	img.src = src;
})();
