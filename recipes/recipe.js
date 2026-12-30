// Recipe pages: Print, Share, Keep screen on, and tap-to-check ingredients and steps.
// Also loads /shelf/app-icon.js for the refresh button when opened from the Home Screen.
(function () {
	var helper = document.createElement("script");
	helper.src = "/shelf/app-icon.js?v=2";
	document.head.appendChild(helper);

	var status = document.querySelector(".recipe-status");
	var sayTimer;
	function say(msg, ms) {
		if (!status) return;
		clearTimeout(sayTimer);
		status.textContent = msg;
		sayTimer = setTimeout(function () { status.textContent = ""; }, ms || 2500);
	}

	// Home Screen apps and in-app browsers (like Telegram's) can ignore window.print() without an error.
	// If the browser never starts printing, say how to do it instead of doing nothing.
	var printBtn = document.querySelector("[data-action=print]");
	if (printBtn) printBtn.addEventListener("click", function () {
		var started = false;
		function onStart() { started = true; }
		window.addEventListener("beforeprint", onStart);
		try { window.print(); } catch (e) {}
		setTimeout(function () {
			window.removeEventListener("beforeprint", onStart);
			if (!started) say("Can't print from this view. Tap Share, copy the link, open it in Safari, then tap Print.", 12000);
		}, 1500);
	});

	var shareBtn = document.querySelector("[data-action=share]");
	if (shareBtn) shareBtn.addEventListener("click", function () {
		var data = {
			title: document.querySelector(".recipe-title").textContent.trim(),
			url: location.href.split("#")[0]
		};
		if (navigator.share) {
			navigator.share(data).catch(function () {});
		} else if (navigator.clipboard) {
			navigator.clipboard.writeText(data.url).then(function () { say("Link copied"); });
		} else {
			prompt("Copy this link:", data.url);
		}
	});

	// Keep the screen on while cooking (only shown where the browser supports it)
	var wakeBtn = document.querySelector("[data-action=wake]");
	var lock = null;
	if (wakeBtn && "wakeLock" in navigator) {
		wakeBtn.hidden = false;
		function setPressed(on) { wakeBtn.setAttribute("aria-pressed", on ? "true" : "false"); }
		wakeBtn.addEventListener("click", function () {
			if (lock) { lock.release(); lock = null; setPressed(false); return; }
			navigator.wakeLock.request("screen").then(function (l) {
				lock = l;
				setPressed(true);
				say("Screen stays on");
				l.addEventListener("release", function () { if (lock === l) { lock = null; setPressed(false); } });
			}).catch(function () { say("Couldn't keep the screen on"); });
		});
		document.addEventListener("visibilitychange", function () {
			if (document.visibilityState === "visible" && wakeBtn.getAttribute("aria-pressed") === "true" && !lock) {
				navigator.wakeLock.request("screen").then(function (l) { lock = l; }).catch(function () {});
			}
		});
	}

	// Tap a step to mark it done
	document.querySelectorAll(".recipe-steps li").forEach(function (li) {
		li.addEventListener("click", function () { li.classList.toggle("done"); });
	});
})();
