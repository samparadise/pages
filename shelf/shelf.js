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
   button. Each drafts a Telegram message to Sal, who updates list.json from it. */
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

	function row(it, isSuggestion) {
		var li = el("li", "shelf-item");
		li.dataset.status = isSuggestion ? "suggestion" : (it.status || "todo");
		li.dataset.search = [it.title, it.by, it.kind, it.where, it.why, it.note].join(" ").toLowerCase();

		var body = el("div", "shelf-body");
		var title = el("span", "recipe-list-title", it.title);
		if (it.status === "now") title.appendChild(el("span", "recipe-flag", cfg.nowLabel));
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

	fetch(cfg.file + "?v=" + Date.now())
		.then(function (r) { return r.json(); })
		.then(function (data) {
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
