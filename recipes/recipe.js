// Recipe pages: Print, Share, Keep screen on, and tap-to-check ingredients and steps.
// Also loads /shelf/app-icon.js for the refresh button when opened from the Home Screen.
(function () {
	var helper = document.createElement("script");
	helper.src = "/shelf/app-icon.js?v=2";
	document.head.appendChild(helper);

	var status = document.querySelector(".recipe-status");
	function say(msg) {
		if (!status) return;
		status.textContent = msg;
		setTimeout(function () { status.textContent = ""; }, 2500);
	}

	var printBtn = document.querySelector("[data-action=print]");
	if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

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
