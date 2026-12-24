/* Watch and read lists: samparadise.com/watch/ and samparadise.com/read/
   Shared by both. The page sets window.SHELF = { file, todoLabel, doneLabel, verb }, and the list
   lives in that page's list.json (Sal keeps it in sync with Sam's brain list):
   {
     "updated": "YYYY-MM-DD",
     "items": [{ "title", "year", "kind", "by", "where", "why", "added",
                 "status": "todo" | "now" | "done", "done": "YYYY-MM-DD", "stars": 1-5, "note" }],
     "suggestions": [{ "title", "year", "kind", "by", "where", "why" }]
   }
   Ticking off: open the page once with ?me on Sam's phone, and each item gets a check button that
   drafts a Telegram message to Sal (stars + a note). Sal updates list.json from that message. */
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

	function meta(it) {
		return [it.year, it.kind, it.by, it.where].filter(Boolean).join(" · ");
	}

	function row(it, isSuggestion) {
		var li = el("li", "shelf-item");
		li.dataset.status = isSuggestion ? "suggestion" : (it.status || "todo");
		li.dataset.search = [it.title, it.by, it.kind, it.where, it.why, it.note].join(" ").toLowerCase();

		var body = el("div", "shelf-body");
		var title = el("span", "recipe-list-title", it.title);
		if (it.status === "now") title.appendChild(el("span", "recipe-flag", cfg.nowLabel));
		body.appendChild(title);
		var m = meta(it);
		if (m) body.appendChild(el("span", "recipe-list-meta", m));
		if (it.status === "done") {
			var verdict = el("span", "shelf-verdict");
			if (it.stars) verdict.appendChild(el("span", "shelf-stars", stars(it.stars)));
			if (it.note) verdict.appendChild(el("span", "shelf-note", it.note));
			if (it.done) verdict.appendChild(el("span", "shelf-date", it.done));
			body.appendChild(verdict);
		} else if (it.why) {
			body.appendChild(el("span", "shelf-why", it.why));
		}
		li.appendChild(body);

		if (me && it.status !== "done") {
			var btn = el("button", "shelf-check", "✓");
			btn.type = "button";
			btn.title = isSuggestion ? "Add to my list, or mark done" : "Mark done";
			btn.addEventListener("click", function () { openForm(li, it, isSuggestion); });
			li.appendChild(btn);
		}
		return li;
	}

	function openForm(li, it, isSuggestion) {
		var old = document.querySelector(".shelf-form");
		if (old) old.remove();
		var form = el("div", "shelf-form");
		var picked = 0;
		var starRow = el("div", "shelf-star-pick");
		for (var i = 1; i <= 5; i++) {
			(function (n) {
				var b = el("button", null, "☆");
				b.type = "button";
				b.setAttribute("aria-label", n + " stars");
				b.addEventListener("click", function () {
					picked = picked === n ? 0 : n;
					Array.prototype.forEach.call(starRow.children, function (c, j) {
						c.textContent = j < picked ? "★" : "☆";
					});
				});
				starRow.appendChild(b);
			})(i);
		}
		var note = el("textarea", "shelf-note-input");
		note.rows = 2;
		note.placeholder = "What did you think? (optional)";
		var actions = el("div", "shelf-actions");
		var send = el("button", "shelf-send", "Send to Sal");
		send.type = "button";
		var add = null;
		if (isSuggestion) {
			add = el("button", "shelf-send shelf-secondary", "Add to my list");
			add.type = "button";
		}
		var cancel = el("button", "shelf-secondary", "Cancel");
		cancel.type = "button";

		function telegram(text) {
			var url = "https://t.me/share/url?url=" + encodeURIComponent(location.origin + location.pathname) +
				"&text=" + encodeURIComponent(text);
			window.open(url, "_blank");
			form.remove();
		}
		send.addEventListener("click", function () {
			var text = cfg.verb + ": " + it.title + (it.year ? " (" + it.year + ")" : "");
			if (picked) text += " — " + picked + "/5";
			if (note.value.trim()) text += " — " + note.value.trim();
			telegram(text);
		});
		if (add) add.addEventListener("click", function () {
			telegram("Add to my " + cfg.listName + " list: " + it.title + (it.year ? " (" + it.year + ")" : ""));
		});
		cancel.addEventListener("click", function () { form.remove(); });

		form.appendChild(el("p", "shelf-form-label", isSuggestion ? "Done it already? Rate it, or add it to your list." : "Done? Rate it and say what you thought."));
		form.appendChild(starRow);
		form.appendChild(note);
		actions.appendChild(send);
		if (add) actions.appendChild(add);
		actions.appendChild(cancel);
		form.appendChild(actions);
		li.appendChild(form);
		note.focus();
	}

	function apply() {
		var q = box.value.trim().toLowerCase();
		var shown = 0;
		Array.prototype.forEach.call(listEl.children, function (li) {
			var s = li.dataset.status;
			var bucket = s === "done" ? "done" : "todo";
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
