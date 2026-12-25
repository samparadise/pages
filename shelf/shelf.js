/* Watch and read lists: samparadise.com/watch/ and samparadise.com/read/
   Shared by both. The page sets window.SHELF = { file, verb, nowLabel, listName, findLabel, find },
   and the list lives in that page's list.json (Sal keeps it in sync with Sam's brain list):
   {
     "updated": "YYYY-MM-DD",
     "items": [{ "title", "year", "kind", "by", "where", "why", "added", "link",
                 "status": "todo" | "now" | "done", "done": "YYYY-MM-DD", "stars": 1-5, "note" }],
     "suggestions": [{ "title", "year", "kind", "by", "where", "why", "link" }],
     "skipped": [{ "title", "year", "note" }]   // not shown; keeps Sal from suggesting them again
   }
   "link" overrides the "where to watch / find it" link; by default it's cfg.find + the title.
   Sam's controls: open the page once with ?me on his phone (?notme hides them). Every unrated item
   gets 5 stars (seen it: rate it), a skip button (not interested) and, on suggestions, an add
   button. Each drafts a Telegram message to Sal, who updates list.json from it.

   Info panel: tapping an item opens a panel (bottom sheet on phones, side panel on wider screens)
   built from the item plus its entry in cfg.details (that page's details.json, optional):
   {
     "updated": "YYYY-MM-DD",
     "items": { "<slug>": { "checked": "YYYY-MM-DD", "genre", "length", "creators", "cast": [],
                "pages", "published", "formats" (books, instead of "length"),
                "synopsis", "critics", "scores": [{ "name", "value", "url" }],
                "watch": [{ "service", "how", "url" }], "similar": [{ "title", "year", "why" }],
                "links": [{ "label", "url" }] } }
   }
   <slug> is the title, lowercased, non-letters/digits turned into "-", plus "-" and the first
   four-digit year if there is one: "The Expanse" 2015–2022 → "the-expanse-2015". All text is set
   with textContent and only https links are rendered. Deep link: /watch/#item=<slug>. */
(function () {
	var cfg = window.SHELF;
	var params = new URLSearchParams(location.search);
	if (params.has("me")) localStorage.setItem("shelf-me", "1");
	if (params.has("notme")) localStorage.removeItem("shelf-me");
	var me = localStorage.getItem("shelf-me") === "1";

	var listEl = document.getElementById("shelf-list");
	var sugEl = document.getElementById("shelf-suggestions");
	var box = document.querySelector(".recipe-search");
	var chips = Array.prototype.slice.call(document.querySelectorAll(".recipe-filter button"));
	var empty = document.querySelector(".recipe-empty");
	var filter = "todo";

	function el(tag, cls, text) {
		var e = document.createElement(tag);
		if (cls) e.className = cls;
		if (text != null) e.textContent = text;
		return e;
	}

	function stars(n) {
		var s = "";
		for (var i = 1; i <= 5; i++) s += i <= n ? "★" : "☆";
		return s;
	}

	function name(it) {
		return it.title + (it.year ? " (" + String(it.year).split(/[–-]/)[0] + ")" : "");
	}

	function slug(it) {
		var y = String(it.year || "").match(/\d{4}/);
		var s = String(it.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
		return y ? s + "-" + y[0] : s;
	}

	function safeUrl(u) {
		return typeof u === "string" && /^https:\/\//i.test(u) ? u : "";
	}

	function link(text, href, cls) {
		var a = el("a", cls || "shelf-find", text);
		a.href = href;
		a.target = "_blank";
		a.rel = "noopener";
		return a;
	}

	var details = {};
	var bySlug = {};

	function row(it, isSuggestion) {
		var li = el("li", "shelf-item");
		li.dataset.status = isSuggestion ? "suggestion" : (it.status || "todo");
		li.dataset.search = [it.title, it.by, it.kind, it.where, it.why, it.note].join(" ").toLowerCase();
		bySlug[slug(it)] = { it: it, suggestion: isSuggestion };

		var body = el("div", "shelf-body");
		body.setAttribute("role", "button");
		body.tabIndex = 0;
		body.setAttribute("aria-label", "More about " + it.title);
		body.addEventListener("click", function (e) {
			if (e.target.closest("a, button")) return;
			openPanel(it, isSuggestion, true);
		});
		body.addEventListener("keydown", function (e) {
			if ((e.key === "Enter" || e.key === " ") && e.target === body) {
				e.preventDefault();
				openPanel(it, isSuggestion, true);
			}
		});
		var title = el("span", "recipe-list-title", it.title);
		if (it.status === "now") title.appendChild(el("span", "recipe-flag", cfg.nowLabel));
		title.appendChild(el("span", "shelf-more", "›"));
		body.appendChild(title);

		var m = el("span", "recipe-list-meta", [it.year, it.kind, it.by, it.where].filter(Boolean).join(" · "));
		var href = it.link || (cfg.find ? cfg.find + encodeURIComponent(it.title) : "");
		if (href && it.status !== "done") {
			var a = el("a", "shelf-find", cfg.findLabel + " ↗");
			a.href = href;
			a.target = "_blank";
			a.rel = "noopener";
			if (m.textContent) m.appendChild(document.createTextNode(" · "));
			m.appendChild(a);
		}
		if (m.childNodes.length) body.appendChild(m);

		if (it.status === "done") {
			var verdict = el("span", "shelf-verdict");
			// On Sam's phone the stars on the right show (and change) the rating instead
			if (it.stars && !me) verdict.appendChild(el("span", "shelf-stars", stars(it.stars)));
			if (it.note) verdict.appendChild(el("span", "shelf-note", it.note));
			if (it.done) verdict.appendChild(el("span", "shelf-date", it.done));
			body.appendChild(verdict);
		} else if (it.why) {
			body.appendChild(el("span", "shelf-why", it.why));
		}
		li.appendChild(body);

		if (me) li.appendChild(controls(li, it, isSuggestion));
		return li;
	}

	function controls(li, it, isSuggestion) {
		var c = el("div", "shelf-controls");
		var done = it.status === "done";
		var rate = el("div", "shelf-rate" + (done && it.stars ? " is-rated" : ""));
		rate.setAttribute("aria-label", done ? "Change your rating" : "Seen it? Rate it");
		for (var i = 1; i <= 5; i++) {
			(function (n) {
				var b = el("button", done && it.stars >= n ? "on" : null, done && it.stars >= n ? "★" : "☆");
				b.type = "button";
				b.title = (done ? "Rate it " : "Seen it: ") + n + "/5";
				b.addEventListener("click", function () { openForm(li, it, "rate", n); });
				rate.appendChild(b);
			})(i);
		}
		c.appendChild(rate);
		if (done) return c;
		var btns = el("div", "shelf-btns");
		if (isSuggestion) {
			var add = el("button", "shelf-mini", "+ List");
			add.type = "button";
			add.title = "Add to my list";
			add.addEventListener("click", function () { openForm(li, it, "add"); });
			btns.appendChild(add);
		}
		var skip = el("button", "shelf-mini", "Skip");
		skip.type = "button";
		skip.title = "Not interested";
		skip.addEventListener("click", function () { openForm(li, it, "skip"); });
		btns.appendChild(skip);
		c.appendChild(btns);
		return c;
	}

	function openForm(li, it, mode, preset) {
		var old = document.querySelector(".shelf-form");
		if (old) old.remove();
		var form = el("div", "shelf-form");
		var picked = preset || 0;
		var labels = {
			rate: "Seen it. Tap to change the stars, and say what you thought.",
			skip: "Not interested? Say why if you like (it helps the suggestions).",
			add: "Add it to your list?"
		};
		form.appendChild(el("p", "shelf-form-label", labels[mode]));

		var starRow = null;
		if (mode === "rate") {
			starRow = el("div", "shelf-star-pick");
			var paint = function () {
				Array.prototype.forEach.call(starRow.children, function (b, j) {
					b.textContent = j < picked ? "★" : "☆";
				});
			};
			for (var i = 1; i <= 5; i++) {
				(function (n) {
					var b = el("button", null, "☆");
					b.type = "button";
					b.setAttribute("aria-label", n + " stars");
					b.addEventListener("click", function () { picked = n; paint(); });
					starRow.appendChild(b);
				})(i);
			}
			paint();
			form.appendChild(starRow);
		}

		var note = null;
		if (mode !== "add") {
			note = el("textarea", "shelf-note-input");
			note.rows = 2;
			note.placeholder = mode === "rate" ? "What did you think? (optional)" : "Why not? (optional)";
			if (mode === "rate" && it.note) note.value = it.note;
			form.appendChild(note);
		}

		var actions = el("div", "shelf-actions");
		var send = el("button", "shelf-send", "Send to Sal");
		send.type = "button";
		var cancel = el("button", "shelf-secondary", "Cancel");
		cancel.type = "button";
		send.addEventListener("click", function () {
			var extra = note && note.value.trim() ? " — " + note.value.trim() : "";
			var text;
			if (mode === "rate") text = cfg.verb + ": " + name(it) + (picked ? " — " + picked + "/5" : "") + extra;
			else if (mode === "skip") text = "Skip (" + cfg.listName + "): " + name(it) + extra;
			else text = "Add to my " + cfg.listName + " list: " + name(it);
			var url = "https://t.me/share/url?url=" + encodeURIComponent(location.origin + location.pathname) +
				"&text=" + encodeURIComponent(text);
			window.open(url, "_blank");
			form.remove();
		});
		cancel.addEventListener("click", function () { form.remove(); });
		actions.appendChild(send);
		actions.appendChild(cancel);
		form.appendChild(actions);
		li.appendChild(form);
		if (note) note.focus();
	}

	/* ---- Info panel ---- */
	var backdrop = el("div", "shelf-backdrop");
	var panel = el("aside", "shelf-panel");
	panel.setAttribute("role", "dialog");
	panel.setAttribute("aria-modal", "true");
	panel.setAttribute("aria-hidden", "true");
	panel.tabIndex = -1;
	document.body.appendChild(backdrop);
	document.body.appendChild(panel);
	var openSlug = null, pushed = false, lastFocus = null;

	function section(parent, heading) {
		var s = el("section", "shelf-panel-section");
		if (heading) s.appendChild(el("h3", null, heading));
		parent.appendChild(s);
		return s;
	}

	function sendToSal(text) {
		window.open("https://t.me/share/url?url=" + encodeURIComponent(location.origin + location.pathname) +
			"&text=" + encodeURIComponent(text), "_blank");
	}

	function fill(it, isSuggestion) {
		var d = (details.items || {})[slug(it)] || {};
		panel.textContent = "";

		var head = el("div", "shelf-panel-head");
		var close = el("button", "shelf-panel-close", "×");
		close.type = "button";
		close.setAttribute("aria-label", "Close");
		close.addEventListener("click", function () { closePanel(true); });
		head.appendChild(el("p", "shelf-panel-kicker", [it.kind, it.year].filter(Boolean).join(" · ")));
		head.appendChild(close);
		panel.appendChild(head);

		var h = el("h2", "shelf-panel-title", it.title);
		h.id = "shelf-panel-title";
		panel.setAttribute("aria-labelledby", h.id);
		panel.appendChild(h);
		var who = d.creators || it.by;
		if (who) panel.appendChild(el("p", "shelf-panel-by", who));

		// Where it stands on Sam's list
		var st = el("div", "shelf-panel-status");
		if (isSuggestion) st.appendChild(el("span", "shelf-chip", "Sal's suggestion"));
		else if (it.status === "now") st.appendChild(el("span", "shelf-chip is-now", cfg.nowLabel));
		else if (it.status === "done") {
			st.appendChild(el("span", "shelf-chip", cfg.verb + (it.done ? " " + it.done : "")));
			if (it.stars) st.appendChild(el("span", "shelf-stars", stars(it.stars)));
		} else st.appendChild(el("span", "shelf-chip", "On the list" + (it.added ? " since " + it.added : "")));
		panel.appendChild(st);
		if (it.status === "done" && it.note) panel.appendChild(el("p", "shelf-panel-note", "“" + it.note + "”"));
		if (it.why) {
			var w = section(panel, isSuggestion ? "Why Sal picked it" : "Why it's here");
			w.appendChild(el("p", null, it.why));
		}

		if (me) {
			var ctl = el("div", "shelf-panel-controls");
			ctl.appendChild(controls(ctl, it, isSuggestion));
			panel.appendChild(ctl);
		}

		var facts = [d.genre, d.length || d.pages].filter(Boolean).join(" · ");
		if (facts || d.published || d.formats || (d.cast && d.cast.length)) {
			var f = section(panel, null);
			if (facts) f.appendChild(el("p", "shelf-panel-facts", facts));
			if (d.published) f.appendChild(el("p", "shelf-panel-cast", "Published " + d.published));
			if (d.formats) f.appendChild(el("p", "shelf-panel-cast", d.formats));
			if (d.cast && d.cast.length) f.appendChild(el("p", "shelf-panel-cast", "With " + d.cast.join(", ")));
		}

		if (d.synopsis) section(panel, "The story").appendChild(el("p", null, d.synopsis));

		if (d.critics || (d.scores && d.scores.length)) {
			var c = section(panel, "What critics say");
			if (d.critics) c.appendChild(el("p", null, d.critics));
			if (d.scores && d.scores.length) {
				var sc = el("div", "shelf-scores");
				d.scores.forEach(function (s) {
					var inner = el("span", "shelf-score");
					inner.appendChild(el("b", null, s.value));
					inner.appendChild(document.createTextNode(" " + s.name));
					var u = safeUrl(s.url);
					if (u) {
						var a = link("", u, "shelf-score-link");
						a.appendChild(inner);
						sc.appendChild(a);
					} else sc.appendChild(inner);
				});
				c.appendChild(sc);
			}
		}

		var wh = section(panel, cfg.whereLabel || cfg.findLabel);
		if (d.watch && d.watch.length) {
			var ul = el("ul", "shelf-watch list-unstyled");
			d.watch.forEach(function (x) {
				var li = el("li");
				var u = safeUrl(x.url);
				if (u) li.appendChild(link(x.service, u));
				else li.appendChild(el("span", null, x.service));
				if (x.how) li.appendChild(el("span", "shelf-how", " · " + x.how));
				ul.appendChild(li);
			});
			wh.appendChild(ul);
		} else if (it.where) wh.appendChild(el("p", null, it.where));
		var find = safeUrl(it.link) || (cfg.find ? cfg.find + encodeURIComponent(it.title) : "");
		var fp = el("p", "shelf-panel-small");
		if (d.checked) fp.appendChild(document.createTextNode("Checked " + d.checked + ". "));
		if (find) fp.appendChild(link((cfg.findName ? "Search " + cfg.findName : cfg.findLabel) + " ↗", find));
		if (fp.childNodes.length) wh.appendChild(fp);

		if (d.similar && d.similar.length) {
			var sm = section(panel, "If you like this");
			var sl = el("ul", "shelf-similar list-unstyled");
			d.similar.forEach(function (x) {
				var li = el("li");
				var nm = x.title + (x.year ? " (" + x.year + ")" : "");
				var t = el("div", "shelf-similar-title");
				var known = bySlug[slug(x)];
				if (known) {
					var b = el("button", "shelf-linklike", nm);
					b.type = "button";
					b.addEventListener("click", function () { openPanel(known.it, known.suggestion, false); });
					t.appendChild(b);
				} else t.appendChild(el("span", null, nm));
				if (me && !known) {
					var add = el("button", "shelf-mini", "+ List");
					add.type = "button";
					add.title = "Add to my list";
					add.addEventListener("click", function () { sendToSal("Add to my " + cfg.listName + " list: " + nm); });
					t.appendChild(add);
				}
				li.appendChild(t);
				if (x.why) li.appendChild(el("span", "shelf-why", x.why));
				sl.appendChild(li);
			});
			sm.appendChild(sl);
		}

		if (d.links && d.links.length) {
			var lk = el("p", "shelf-panel-links");
			d.links.forEach(function (x) {
				var u = safeUrl(x.url);
				if (!u) return;
				if (lk.childNodes.length) lk.appendChild(document.createTextNode(" · "));
				lk.appendChild(link(x.label + " ↗", u));
			});
			if (lk.childNodes.length) panel.appendChild(lk);
		}

		if (!d.synopsis) panel.appendChild(el("p", "shelf-panel-small", "More details coming soon."));
		panel.scrollTop = 0;
	}

	function openPanel(it, isSuggestion, push) {
		var s = slug(it);
		fill(it, isSuggestion);
		if (!openSlug) lastFocus = document.activeElement;
		var hash = "#item=" + s;
		if (push && location.hash !== hash) {
			history[openSlug && pushed ? "replaceState" : "pushState"](null, "", location.pathname + location.search + hash);
			pushed = true;
		} else if (!push && openSlug && location.hash !== hash) {
			history.replaceState(null, "", location.pathname + location.search + hash);
		}
		openSlug = s;
		document.body.classList.add("shelf-open");
		panel.setAttribute("aria-hidden", "false");
		requestAnimationFrame(function () { panel.classList.add("is-open"); backdrop.classList.add("is-open"); });
		panel.focus({ preventScroll: true });
	}

	function closePanel(fromUser) {
		if (!openSlug) return;
		openSlug = null;
		panel.classList.remove("is-open");
		backdrop.classList.remove("is-open");
		panel.setAttribute("aria-hidden", "true");
		document.body.classList.remove("shelf-open");
		var old = document.querySelector(".shelf-form");
		if (old) old.remove();
		if (fromUser) {
			if (pushed) history.back();
			else history.replaceState(null, "", location.pathname + location.search + (filter === "todo" ? "" : "#" + filter));
		}
		pushed = false;
		if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
	}

	function itemFromHash() {
		var m = location.hash.match(/^#item=(.+)$/);
		return m ? bySlug[decodeURIComponent(m[1])] : null;
	}

	backdrop.addEventListener("click", function () { closePanel(true); });
	document.addEventListener("keydown", function (e) { if (e.key === "Escape" && openSlug) closePanel(true); });
	window.addEventListener("popstate", function () {
		var hit = itemFromHash();
		if (hit) openPanel(hit.it, hit.suggestion, false);
		else { pushed = false; closePanel(false); }
	});

	function apply() {
		var q = box.value.trim().toLowerCase();
		var shown = 0;
		Array.prototype.forEach.call(listEl.children, function (li) {
			var bucket = li.dataset.status === "done" ? "done" : "todo";
			var hit = (filter === "all" || filter === bucket) && (!q || li.dataset.search.indexOf(q) !== -1);
			li.hidden = !hit;
			if (hit) shown++;
		});
		Array.prototype.forEach.call(sugEl.children, function (li) {
			li.hidden = !!q && li.dataset.search.indexOf(q) === -1;
		});
		empty.hidden = shown > 0;
	}

	var getDetails = cfg.details
		? fetch(cfg.details + "?v=" + Date.now())
			.then(function (r) { return r.ok ? r.json() : {}; })
			.catch(function () { return {}; })
		: Promise.resolve({});

	Promise.all([fetch(cfg.file + "?v=" + Date.now()).then(function (r) { return r.json(); }), getDetails])
		.then(function (both) {
			var data = both[0];
			details = both[1] || {};
			var items = data.items || [];
			// In progress first, then to-do (newest added first), then done (most recent first)
			var rank = { now: 0, todo: 1, done: 2 };
			items.sort(function (a, b) {
				var ra = rank[a.status || "todo"], rb = rank[b.status || "todo"];
				if (ra !== rb) return ra - rb;
				if (ra === 2) return (b.done || "").localeCompare(a.done || "");
				return (b.added || "").localeCompare(a.added || "");
			});
			items.forEach(function (it) { listEl.appendChild(row(it, false)); });
			(data.suggestions || []).forEach(function (it) { sugEl.appendChild(row(it, true)); });
			document.getElementById("shelf-suggest-wrap").hidden = !(data.suggestions || []).length;
			if (data.updated) document.getElementById("shelf-updated").textContent = "Updated " + data.updated;
			if (me) document.body.classList.add("shelf-me");

			var counts = { todo: 0, done: 0, all: items.length };
			items.forEach(function (it) { counts[it.status === "done" ? "done" : "todo"]++; });
			chips.forEach(function (c) {
				var n = c.querySelector(".count");
				if (n) n.textContent = counts[c.dataset.filter];
			});

			var start = location.hash.replace("#", "");
			if (counts[start] !== undefined) filter = start;
			chips.forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.filter === filter ? "true" : "false"); });
			apply();
			var hit = itemFromHash();
			if (hit) openPanel(hit.it, hit.suggestion, false);
		});

	box.addEventListener("input", apply);
	chips.forEach(function (c) {
		c.addEventListener("click", function () {
			filter = c.dataset.filter;
			chips.forEach(function (o) { o.setAttribute("aria-pressed", o === c ? "true" : "false"); });
			history.replaceState(null, "", location.pathname + location.search + (filter === "todo" ? "" : "#" + filter));
			apply();
		});
	});
})();
