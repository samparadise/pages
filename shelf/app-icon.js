/* Home-screen ("Add to Home Screen") icon for /recipes/, /read/ and /watch/.
   iPhone wants a PNG apple-touch-icon, but the icons live as SVGs in /img/apps/. This draws the
   page's SVG onto a 180px canvas and points the apple-touch-icon link at the PNG it makes, so
   Safari picks it up when Sam adds the page to his Home Screen. Usage, in <head>:
   <script src="/shelf/app-icon.js" data-icon="/img/apps/watch.svg"></script> */
(function () {
	var script = document.currentScript;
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
