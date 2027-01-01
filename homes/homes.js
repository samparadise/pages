/* Homes: samparadise.com/homes/. Works like /watch/ and /read/ (and reuses shelf.css), with cards
   instead of rows. Sal keeps homes/list.json in sync with the house watchlist and weekly scan in
   Sam's brain:
   {
     "updated": "YYYY-MM-DD",
     "homes": [{ "id", "photo" (https image URL, Redfin's og:image), "name", "address", "area", "status", "price" (number), "facts", "take",
                 "added", "notes": [], "checklist": [{ "label", "state": "yes"|"no"|"?", "note" }],
                 "todo": [{ "label", "done": bool }], "history": [{ "date", "event", "price" }],
                 "links": [{ "label", "url" }], "checked": "YYYY-MM-DD" }],
     "wishlist": [same as homes or suggestions],
     "suggestions": [{ "id", "address", "area", "price", "facts", "why", "seen", "links" }]
   }
   Homes = "Short List"; wishlist = "Wish List"; suggestions = "New to Check Out" (new matches from
   the checks, tagged New for 14 days after "seen"). A house can move between them as is; every
   section takes the same fields. Deep link: /homes/#home=<id>.
   To-do tick boxes start from "done" in the data; ticking one is remembered on that device only.
   Public page: listing facts, Sam's likes and the checklists only. No money or negotiation notes;
   those stay in Sam's private notes, off the site.
   Sam's controls (?me once on his phone, shared with /watch/): Pass / + Shortlist buttons that
   draft a Telegram message to Sal. All text is set with textContent; only https links render. */
(function () {
	var params = new URLSearchParams(location.search);
	if (params.has("me")) localStorage.setItem("shelf-me", "1");
	if (params.has("notme")) localStorage.removeItem("shelf-me");
	var me = localStorage.getItem("shelf-me") === "1";

	// A house's own page (/homes/<id>/index.html, <body data-home="<id>">) shows the panel's content
	// as the page. Same data, so it stays current. To add one, copy another house's folder and change
	// the id, title, description and image.
	var pageId = document.body.getAttribute("data-home");

	var listEl = document.getElementById("homes-list");
	var sugEl = document.getElementById("homes-suggestions");
	var byId = {};
	var updated = "";

	function el(tag, cls, text) {
		var e = document.createElement(tag);
		if (cls) e.className = cls;
		if (text != null) e.textContent = text;
		return e;
	}

	function safeUrl(u) {
		return typeof u === "string" && /^https:\/\//i.test(u) ? u : "";
	}

	function link(text, href) {
		var a = el("a", "shelf-find", text);
		a.href = href;
		a.target = "_blank";
		a.rel = "noopener";
		return a;
	}

	function money(n) {
		if (typeof n !== "number") return n || "";
		if (n >= 1000000) return "$" + (n / 1000000).toFixed(n % 10000 === 0 ? 2 : 3).replace(/0+$/, "").replace(/\.$/, "") + "M";
		return "$" + Math.round(n / 1000) + "K";
	}

	function fullMoney(n) {
		return typeof n === "number" ? "$" + n.toLocaleString("en-US") : (n || "");
	}

	function days(a, b) {
		return (new Date(b) - new Date(a)) / 86400000;
	}

	function isNew(s) {
		return s.seen && updated && days(s.seen, updated) <= 14;
	}

	function sendToSal(text) {
		window.open("https://t.me/share/url?url=" + encodeURIComponent(location.origin + location.pathname) +
			"&text=" + encodeURIComponent(text), "_blank");
	}

	/* Share sends the address, price, facts and the house's own page (Sam wants people to see the
	   checklist and notes; the listing links are on it). A house without a page yet, like a fresh
	   match from a scheduled check, gets the /homes/#home=<id> link. Phones get the share sheet;
	   elsewhere it copies. */
	var hasPage = {};
	function checkPage(id) {
		if (id in hasPage) return;
		hasPage[id] = id === pageId;
		if (!hasPage[id]) fetch("/homes/" + encodeURIComponent(id) + "/", { method: "HEAD" })
			.then(function (r) { hasPage[id] = r.ok; }, function () { delete hasPage[id]; });
	}

	function shareHome(h, btn) {
		var id = encodeURIComponent(h.id);
		var url = location.origin + "/homes/" + (hasPage[h.id] ? id + "/" : "#home=" + id);
		var text = [h.address, [fullMoney(h.price), h.facts].filter(Boolean).join(" · ")].filter(Boolean).join("\n");
		if (navigator.share) {
			navigator.share({ title: h.address, text: text, url: url }).catch(function () {});
			return;
		}
		function copied() {
			btn.textContent = "Copied";
			setTimeout(function () { btn.textContent = "Share"; }, 2000);
		}
		function manual() { window.prompt("Copy this:", text.replace(/\n/g, " · ") + " " + url); }
		if (navigator.clipboard) navigator.clipboard.writeText(text + "\n" + url).then(copied, manual);
		else manual();
	}

	function score(h) {
		var c = h.checklist || [];
		if (!c.length) return "";
		var yes = c.filter(function (x) { return x.state === "yes"; }).length;
		var no = c.filter(function (x) { return x.state === "no"; }).length;
		return yes + " of " + c.length + " ✓" + (no ? " · " + no + " miss" + (no > 1 ? "es" : "") : "");
	}

	// kind: "short", "wish" or "new", one per section
	function card(h, kind) {
		var isSuggestion = kind === "new";
		byId[h.id] = { h: h, kind: kind };
		var li = el("li", "homes-card");
		li.setAttribute("role", "button");
		li.tabIndex = 0;
		li.setAttribute("aria-label", "More about " + (h.name || h.address));
		li.addEventListener("click", function () { openPanel(h.id, true); });
		li.addEventListener("keydown", function (e) {
			if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPanel(h.id, true); }
		});

		var src = safeUrl(h.photo);
		if (src) {
			var img = el("img", "homes-photo");
			img.src = src;
			img.alt = "";
			img.loading = "lazy";
			img.referrerPolicy = "no-referrer";
			img.addEventListener("error", function () { img.remove(); });
			li.appendChild(img);
		}

		var top = el("div", "homes-card-top");
		top.appendChild(el("span", "homes-name", h.name || h.address.split(",")[0]));
		top.appendChild(el("span", "homes-price", money(h.price)));
		li.appendChild(top);
		if (h.name) li.appendChild(el("span", "homes-address", h.address));
		else if (h.area) li.appendChild(el("span", "homes-address", h.area));
		if (h.facts) li.appendChild(el("span", "homes-facts", h.facts));
		if (h.take || h.why) li.appendChild(el("span", "homes-take", h.take || h.why));

		var badges = el("div", "homes-badges");
		if (isSuggestion && isNew(h)) badges.appendChild(el("span", "shelf-chip is-new", "New"));
		if (h.status && h.status !== "Active") badges.appendChild(el("span", "shelf-chip is-alert", h.status));
		var sc = score(h);
		if (sc) badges.appendChild(el("span", "homes-score", sc));
		if (isSuggestion && h.seen) badges.appendChild(el("span", "homes-score", "Found " + h.seen));
		if (badges.childNodes.length) li.appendChild(badges);
		return li;
	}

	/* ---- Panel (same look as /watch/) ---- */
	var backdrop = el("div", "shelf-backdrop");
	var panel = pageId ? document.getElementById("home-page") : el("aside", "shelf-panel");
	if (!pageId) {
		panel.setAttribute("role", "dialog");
		panel.setAttribute("aria-modal", "true");
		panel.setAttribute("aria-hidden", "true");
		panel.tabIndex = -1;
		document.body.appendChild(backdrop);
		document.body.appendChild(panel);
	}
	var openId = null, pushed = false, lastFocus = null;

	function section(heading) {
		var s = el("section", "shelf-panel-section");
		if (heading) s.appendChild(el("h3", null, heading));
		panel.appendChild(s);
		return s;
	}

	function todoKey(h, i) {
		return "homes-todo-" + h.id + "-" + i;
	}

	function fill(h, kind) {
		var isSuggestion = kind === "new";
		panel.textContent = "";
		checkPage(h.id);
		var head = el("div", "shelf-panel-head");
		head.appendChild(el("p", "shelf-panel-kicker", h.area || ""));
		var close = el("button", "shelf-panel-close", "×");
		close.type = "button";
		close.setAttribute("aria-label", "Close");
		close.addEventListener("click", function () { closePanel(true); });
		if (!pageId) head.appendChild(close);
		panel.appendChild(head);

		var src = safeUrl(h.photo);
		if (src) {
			var ph = el("img", "homes-panel-photo");
			ph.src = src;
			ph.alt = "Photo of " + (h.name || h.address) + ". Tap to enlarge.";
			ph.referrerPolicy = "no-referrer";
			ph.tabIndex = 0;
			ph.setAttribute("role", "button");
			ph.addEventListener("error", function () { ph.remove(); });
			ph.addEventListener("click", function () { openViewer(src); });
			ph.addEventListener("keydown", function (e) {
				if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(src); }
			});
			panel.appendChild(ph);
		}

		var t = el(pageId ? "h1" : "h2", "shelf-panel-title", h.name || h.address.split(",")[0]);
		t.id = "homes-panel-title";
		panel.setAttribute("aria-labelledby", t.id);
		panel.appendChild(t);
		panel.appendChild(el("p", "shelf-panel-by", h.address));

		var st = el("div", "shelf-panel-status");
		st.appendChild(el("span", "homes-price", fullMoney(h.price)));
		if (isSuggestion) st.appendChild(el("span", "shelf-chip" + (isNew(h) ? " is-new" : ""), isNew(h) ? "New match" : "Match"));
		else st.appendChild(el("span", "shelf-chip" + (kind === "short" ? " is-now" : ""), kind === "short" ? "Short List" : "Wish List"));
		if (h.status) st.appendChild(el("span", "shelf-chip" + (h.status !== "Active" ? " is-alert" : ""), h.status));
		panel.appendChild(st);
		if (h.facts) panel.appendChild(el("p", "shelf-panel-cast", h.facts));
		if (h.take) panel.appendChild(el("p", "shelf-panel-note", "“" + h.take + "”"));

		var ctl = el("div", "shelf-btns shelf-panel-controls");
		var shareBtn = el("button", "shelf-mini", "Share");
		shareBtn.type = "button";
		shareBtn.addEventListener("click", function () { shareHome(h, shareBtn); });
		// A link labeled "3D model" (pages in /homes/3d/) gets a button up here instead of a spot at the bottom.
		(h.links || []).forEach(function (x) {
			var u = x.label === "3D model" && safeUrl(x.url);
			if (!u) return;
			var a = link("3D model", u);
			a.className = "shelf-mini";
			a.style.textDecoration = "none";
			ctl.appendChild(a);
		});
		ctl.appendChild(shareBtn);
		panel.appendChild(ctl);
		if (me) {
			var nm = h.address.split(",")[0];
			if (kind !== "short") {
				var add = el("button", "shelf-mini", "+ Short List");
				add.type = "button";
				add.addEventListener("click", function () { sendToSal("Add to my homes Short List: " + nm); });
				ctl.appendChild(add);
			}
			if (kind !== "wish") {
				var wish = el("button", "shelf-mini", "+ Wish List");
				wish.type = "button";
				wish.addEventListener("click", function () { sendToSal("Move to my homes Wish List: " + nm); });
				ctl.appendChild(wish);
			}
			var pass = el("button", "shelf-mini", "Pass");
			pass.type = "button";
			pass.addEventListener("click", function () { sendToSal("Pass on " + nm + " — "); });
			ctl.appendChild(pass);
			var note = el("button", "shelf-mini", "Note");
			note.type = "button";
			note.addEventListener("click", function () { sendToSal("Note on " + nm + ": "); });
			ctl.appendChild(note);
		}

		if (h.why) section(isSuggestion ? "Why Sal picked it" : "Why it's here").appendChild(el("p", null, h.why));

		if (h.notes && h.notes.length) {
			var ul = el("ul", "homes-notes");
			h.notes.forEach(function (n) { ul.appendChild(el("li", null, n)); });
			section("Notes").appendChild(ul);
		}

		if (h.checklist && h.checklist.length) {
			var cl = el("ul", "homes-check");
			h.checklist.forEach(function (c) {
				var li = el("li");
				var cls = c.state === "yes" ? "yes" : c.state === "no" ? "no" : "unknown";
				var mark = el("span", "homes-mark " + cls, c.state === "yes" ? "✓" : c.state === "no" ? "✗" : "?");
				mark.setAttribute("aria-label", c.state === "yes" ? "Yes" : c.state === "no" ? "No" : "Not known yet");
				li.appendChild(mark);
				var txt = el("span", null, c.label);
				if (c.note) txt.appendChild(el("span", "homes-sub", " · " + c.note));
				li.appendChild(txt);
				cl.appendChild(li);
			});
			section("Checklist").appendChild(cl);
		}

		if (h.todo && h.todo.length) {
			var tl = el("ul", "homes-check homes-todo");
			h.todo.forEach(function (x, i) {
				var li = el("li");
				var lab = el("label");
				var box = el("input");
				box.type = "checkbox";
				var saved = localStorage.getItem(todoKey(h, i));
				box.checked = saved === null ? !!x.done : saved === "1";
				box.addEventListener("change", function () {
					if (box.checked === !!x.done) localStorage.removeItem(todoKey(h, i));
					else localStorage.setItem(todoKey(h, i), box.checked ? "1" : "0");
				});
				lab.appendChild(box);
				lab.appendChild(el("span", null, x.label));
				li.appendChild(lab);
				tl.appendChild(li);
			});
			section("To find out").appendChild(tl);
		}

		if (h.history && h.history.length) {
			var tb = el("table", "homes-history");
			h.history.slice().reverse().forEach(function (r) {
				var tr = el("tr");
				tr.appendChild(el("td", null, r.date));
				tr.appendChild(el("td", null, r.event));
				tr.appendChild(el("td", null, fullMoney(r.price)));
				tb.appendChild(tr);
			});
			section("Price history").appendChild(tb);
		}

		var lk = el("p", "shelf-panel-links");
		(h.links || []).forEach(function (x) {
			var u = safeUrl(x.url);
			if (!u || x.label === "3D model") return;
			if (lk.childNodes.length) lk.appendChild(document.createTextNode(" · "));
			lk.appendChild(link(x.label + " ↗", u));
		});
		if (lk.childNodes.length) panel.appendChild(lk);
		var when = h.checked ? "Checked " + h.checked + "." : h.seen ? "Found " + h.seen + "." : "";
		if (when) panel.appendChild(el("p", "shelf-panel-small", when));
		panel.scrollTop = 0;
	}

	function openPanel(id, push) {
		var hit = byId[id];
		if (!hit) return;
		fill(hit.h, hit.kind);
		if (!openId) lastFocus = document.activeElement;
		var hash = "#home=" + id;
		if (push && location.hash !== hash) {
			history[openId && pushed ? "replaceState" : "pushState"](null, "", location.pathname + location.search + hash);
			pushed = true;
		}
		openId = id;
		document.body.classList.add("shelf-open");
		panel.setAttribute("aria-hidden", "false");
		requestAnimationFrame(function () { panel.classList.add("is-open"); backdrop.classList.add("is-open"); });
		panel.focus({ preventScroll: true });
	}

	function closePanel(fromUser) {
		if (!openId) return;
		openId = null;
		panel.classList.remove("is-open");
		backdrop.classList.remove("is-open");
		panel.setAttribute("aria-hidden", "true");
		document.body.classList.remove("shelf-open");
		if (fromUser) {
			if (pushed) history.back();
			else history.replaceState(null, "", location.pathname + location.search);
		}
		pushed = false;
		if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
	}

	function idFromHash() {
		var m = location.hash.match(/^#home=(.+)$/);
		return m ? decodeURIComponent(m[1]) : null;
	}

	// Full-screen photo: tap the panel photo to open, tap anywhere to close.
	var viewer = el("div", "homes-viewer");
	viewer.hidden = true;
	viewer.setAttribute("role", "dialog");
	viewer.setAttribute("aria-label", "Photo, tap to close");
	var viewerImg = el("img");
	viewerImg.alt = "";
	viewerImg.referrerPolicy = "no-referrer";
	viewer.appendChild(viewerImg);
	document.body.appendChild(viewer);
	var viewerFocus = null;

	function openViewer(src) {
		viewerFocus = document.activeElement;
		viewerImg.src = src;
		viewer.hidden = false;
		viewer.tabIndex = -1;
		viewer.focus({ preventScroll: true });
	}

	function closeViewer() {
		if (viewer.hidden) return false;
		viewer.hidden = true;
		if (viewerFocus && viewerFocus.focus) viewerFocus.focus({ preventScroll: true });
		return true;
	}

	viewer.addEventListener("click", closeViewer);

	backdrop.addEventListener("click", function () { closePanel(true); });
	document.addEventListener("keydown", function (e) {
		if (e.key !== "Escape") return;
		if (closeViewer()) return;
		if (openId) closePanel(true);
	});
	window.addEventListener("popstate", function () {
		var id = idFromHash();
		if (id && byId[id]) openPanel(id, false);
		else { pushed = false; closeViewer(); closePanel(false); }
	});

	fetch("/homes/list.json?v=" + Date.now())
		.then(function (r) { return r.json(); })
		.then(function (data) {
			updated = data.updated || "";
			if (pageId) {
				var found = false;
				[["homes", "short"], ["wishlist", "wish"], ["suggestions", "new"]].forEach(function (s) {
					(data[s[0]] || []).forEach(function (h) {
						if (!found && h.id === pageId) { found = true; fill(h, s[1]); }
					});
				});
				if (!found) panel.textContent = "This house isn't on the list anymore.";
				return;
			}
			(data.homes || []).forEach(function (h) { listEl.appendChild(card(h, "short")); });
			var wishes = data.wishlist || [];
			wishes.forEach(function (h) { document.getElementById("homes-wishlist").appendChild(card(h, "wish")); });
			document.getElementById("homes-wish-wrap").hidden = !wishes.length;
			var sugs = (data.suggestions || []).slice().sort(function (a, b) {
				return (b.seen || "").localeCompare(a.seen || "");
			});
			sugs.forEach(function (s) { sugEl.appendChild(card(s, "new")); });
			document.getElementById("homes-suggest-wrap").hidden = !sugs.length;
			if (updated) document.getElementById("homes-updated").textContent = "Updated " + updated;
			var id = idFromHash();
			if (id) openPanel(id, false);
		});
})();
