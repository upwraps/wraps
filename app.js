(() => {
  "use strict";
  const S = window.SITE, $app = document.getElementById("app");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    brush: '<path d="M9.06 11.9 17 4l3 3-7.9 7.94"/><path d="M7 14c-2 0-3 1.5-3 3.5 0 1-.5 2-2 2.5 3 1 7 0 7-3.5a2 2 0 0 0-2-2.5Z"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    upload: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  };
  const ic = (n) => `<svg class="i" viewBox="0 0 24 24">${ICONS[n]}</svg>`;
  const STAR = '<svg viewBox="0 0 24 24"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';
  const stars = (n) => `<span class="stars">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= n ? "" : "off"}">${STAR}</span>`).join("")}</span>`;
  const fmtDate = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const toast = (t) => { const d = document.createElement("div"); d.className = "toast card"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };

  // ---------- sound ----------
  let actx;
  const click = () => {
    if (localStorage.getItem("sound") !== "on") return;
    try {
      actx = actx || new AudioContext();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 660; o.type = "sine";
      g.gain.setValueAtTime(0.05, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.08);
      o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.09);
    } catch {}
  };
  document.addEventListener("click", (e) => { if (e.target.closest("button,a")) click(); });

  // ---------- data ----------
  const releases = (window.RELEASES || []).map((r, i) => ({ ...r, slot: i + 1, id: r.name ? slug(r.name) : "" }));
  const filled = releases.filter((r) => r.name);

  // ============================================================
  //  DISCORD GATE (OAuth2 implicit grant, checks server membership)
  // ============================================================
  const configured = !/PUT_YOUR/.test(S.discordClientId + S.discordGuildId);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) || location.protocol === "file:";
  // always the folder URL with a trailing slash, e.g. https://you.github.io/wraps/ (must match Discord's Redirects list exactly)
  const redirectUri = location.origin + location.pathname.replace(/index\.html$/, "").replace(/([^/])$/, "$1/");
  const AUTH_KEY = "wr_auth";

  function loginUrl() {
    const state = crypto.getRandomValues(new Uint32Array(2)).join("");
    sessionStorage.setItem("wr_state", state);
    sessionStorage.setItem("wr_next", location.hash.startsWith("#/") ? location.hash : "#/");
    const p = new URLSearchParams({ client_id: S.discordClientId, response_type: "token", redirect_uri: redirectUri, scope: "identify guilds", state, prompt: "none" });
    return "https://discord.com/oauth2/authorize?" + p;
  }

  async function api(path, token) {
    const r = await fetch("https://discord.com/api/v10" + path, { headers: { Authorization: "Bearer " + token } });
    if (r.status === 401) throw new Error("expired");
    if (!r.ok) throw new Error("Discord said " + r.status);
    return r.json();
  }

  async function verify(token, expiresAt) {
    const [user, guilds] = await Promise.all([api("/users/@me", token), api("/users/@me/guilds", token)]);
    const inServer = guilds.some((g) => g.id === S.discordGuildId);
    const auth = { token, expiresAt, user: { id: user.id, name: user.global_name || user.username, avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64` : "" }, inServer, checked: Date.now() };
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    return auth;
  }

  function readAuth() {
    try { const a = JSON.parse(localStorage.getItem(AUTH_KEY)); if (a && a.expiresAt > Date.now()) return a; } catch {}
    localStorage.removeItem(AUTH_KEY); return null;
  }

  function logout() { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem("wr_preview"); location.hash = "#/"; boot(); }

  let AUTH = null;

  async function boot() {
    // returning from Discord?
    if (location.hash.includes("access_token=")) {
      const h = new URLSearchParams(location.hash.slice(1));
      const ok = h.get("state") && h.get("state") === sessionStorage.getItem("wr_state");
      const next = sessionStorage.getItem("wr_next") || "#/";
      history.replaceState(null, "", location.pathname + next);
      if (!ok) return gate("Login check failed, try again.");
      gateLoading();
      try { AUTH = await verify(h.get("access_token"), Date.now() + (+h.get("expires_in") || 604800) * 1000); }
      catch (e) { return gate("Couldn't reach Discord: " + e.message); }
    } else if (location.hash.includes("error=")) {
      const h = new URLSearchParams(location.hash.slice(1));
      history.replaceState(null, "", location.pathname + "#/");
      // prompt=none fails if the user never authorized; retry with the consent screen
      if (h.get("error") === "interaction_required" || h.get("error") === "consent_required") { location.href = loginUrl().replace("&prompt=none", ""); return; }
      return gate(h.get("error") === "access_denied" ? "You cancelled the Discord login." : "Discord login failed.");
    } else {
      AUTH = readAuth();
      // recheck membership every 10 minutes
      if (AUTH && Date.now() - AUTH.checked > 6e5) {
        try { AUTH = await verify(AUTH.token, AUTH.expiresAt); } catch (e) { if (e.message === "expired") { localStorage.removeItem(AUTH_KEY); AUTH = null; } }
      }
    }
    if (!AUTH && isLocal && sessionStorage.getItem("wr_preview")) AUTH = { preview: true, inServer: true, user: { name: "Preview", avatar: "" } };
    if (!AUTH) return gate();
    if (!AUTH.inServer) return notInServer();
    shell();
  }

  function gateWrap(inner) { $app.innerHTML = `<div class="gate"><div class="gate-box card">${inner}</div></div>`; }
  function gateLoading() { gateWrap(`<img class="logo" src="logo.svg" alt=""><h1>Checking…</h1><p>Making sure you're in the server.</p><div class="spin"></div>`); }

  function gate(err) {
    gateWrap(`
      <img class="logo" src="logo.svg" alt="">
      <h1>${esc(S.name)}</h1>
      <p>Members only. Log in with Discord to check you're in the server.</p>
      <button class="btn discord" id="login" ${configured ? "" : "disabled"}>${DISCORD_SVG} Log in with Discord</button>
      ${err ? `<div class="msg bad">${esc(err)}</div>` : ""}
      <div class="small">Not in the server? <a href="${esc(S.discordInvite)}" target="_blank" rel="noopener" style="color:var(--accent)">Join here</a></div>
      ${configured ? "" : `<div class="setup"><b>Setup needed:</b> put your Discord client ID and server ID in <span class="mono">config.js</span>. See README.md.</div>`}
      ${isLocal ? `<button class="btn sm" id="preview" style="margin-top:12px;width:auto">Preview without login (only works on your PC)</button>` : ""}
    `);
    document.getElementById("login").onclick = () => (location.href = loginUrl());
    const pv = document.getElementById("preview");
    if (pv) pv.onclick = () => { sessionStorage.setItem("wr_preview", "1"); boot(); };
  }

  function notInServer() {
    gateWrap(`
      <img class="logo" src="logo.svg" alt="">
      <h1>Join the server first</h1>
      <p>You're logged in as <b>${esc(AUTH.user.name)}</b>, but you're not in the ${esc(S.name)} Discord yet.</p>
      <a class="btn discord" href="${esc(S.discordInvite)}" target="_blank" rel="noopener">${DISCORD_SVG} Join the Discord</a>
      <button class="btn" id="again" style="margin-top:10px">I joined, check again</button>
      <div class="small"><a href="#" id="out">Use a different account</a></div>
    `);
    document.getElementById("again").onclick = async () => { gateLoading(); try { AUTH = await verify(AUTH.token, AUTH.expiresAt); } catch { return logout(); } AUTH.inServer ? shell() : notInServer(); };
    document.getElementById("out").onclick = (e) => { e.preventDefault(); logout(); };
  }

  const DISCORD_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.3 18.3 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4-2 1 1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.9-9.7-3.6-13.7ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';

  // ============================================================
  //  SHELL + ROUTER
  // ============================================================
  const TABS = [["releases", "Releases"], ["scripts", "Scripts"], ["reviews", "Reviews"], ["suggestions", "Suggestions"], ["faq", "FAQ"], ["ratters", "Known Ratters"], ["scanner", "Scanner"], ["updates", "Updates"]];

  function shell() {
    const ann = S.announcement && localStorage.getItem("wr_ann") !== S.announcement;
    $app.innerHTML = `
      <header class="top"><div class="top-in">
        <a class="brand" href="#/"><img src="logo.svg" alt="">${esc(S.name)}</a>
        <nav class="nav" id="nav">${TABS.map(([k, l]) => `<a href="#/${k}" data-k="${k}">${l}</a>`).join("")}</nav>
        <div class="top-r">
          <a class="icon-btn" href="${esc(S.discordInvite)}" target="_blank" rel="noopener" title="Discord">${DISCORD_SVG}</a>
          <button class="icon-btn" id="cust" title="Customize theme, font and sound">${ic("brush")}</button>
          <button class="me" id="me" title="Log out">${AUTH.user.avatar ? `<img src="${esc(AUTH.user.avatar)}" alt="">` : ""}<span>${esc(AUTH.user.name)}</span>${ic("logout")}</button>
          <button class="icon-btn burger" id="burger">${ic("menu")}</button>
        </div>
      </div>
      ${ann ? `<div class="announce"><div><span>${esc(S.announcement)}</span><button id="ann-x" title="Close announcement">${ic("x")}</button></div></div>` : ""}
      </header>
      <main id="main"></main>
      <footer><div><span>© ${new Date().getFullYear()} ${esc(S.name)}</span><span>Members only · <a href="${esc(S.discordInvite)}" target="_blank" rel="noopener">Discord</a></span></div></footer>`;
    document.getElementById("cust").onclick = customize;
    document.getElementById("me").onclick = () => { if (confirm("Log out?")) logout(); };
    document.getElementById("burger").onclick = () => document.getElementById("nav").classList.toggle("open");
    const ax = document.getElementById("ann-x");
    if (ax) ax.onclick = () => { localStorage.setItem("wr_ann", S.announcement); ax.closest(".announce").remove(); };
    window.onhashchange = route;
    route();
  }

  function route() {
    const [, page = "", arg] = (location.hash || "#/").split("/");
    document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.dataset.k === page));
    document.getElementById("nav").classList.remove("open");
    const main = document.getElementById("main");
    main.style.animation = "none"; void main.offsetWidth; main.style.animation = "";
    const fn = PAGES[page] || PAGES[""];
    main.innerHTML = "";
    fn(main, arg && decodeURIComponent(arg));
    document.title = (page ? (TABS.find((t) => t[0] === page) || [, ""])[1] + " · " : "") + S.name;
    scrollTo(0, 0);
  }

  const head = (t, p, right = "") => `<div class="page-h"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ""}</div>${right}</div>`;
  const searchBox = (id, ph) => `<div class="search">${ic("search")}<input class="input" id="${id}" placeholder="${ph}"></div>`;

  // ---------- release card ----------
  const thumb = (r) => r.image ? `style="background-image:url('${esc(r.image)}')"` : "";
  const relCard = (r) => `
    <a class="rel card" href="#/releases/${r.id}">
      <div class="thumb" ${thumb(r)}>${r.image ? "" : esc(r.name.slice(0, 2).toUpperCase())}</div>
      <div class="body">
        <div class="row" style="justify-content:space-between"><h3>${esc(r.name)}</h3><span class="status ${esc(r.status)}">${esc(r.status)}</span></div>
        <p>${esc(r.description || r.category || "")}</p>
        <div class="meta"><div class="row" style="gap:5px">${(r.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div><span class="mono">${esc(r.version ? "v" + r.version : "")}</span></div>
      </div>
    </a>`;
  const slotCard = (r) => `<div class="slot"><div><b>#${String(r.slot).padStart(2, "0")}</b>Open slot</div></div>`;

  // ============================================================
  //  PAGES
  // ============================================================
  const PAGES = {
    "": (el) => {
      const latest = (window.UPDATES || [])[0];
      el.innerHTML = `
        <section class="hero">
          <div>
            <h1>Clients and tools,<br><em>checked</em> before you run them.</h1>
            <p>Everything ${esc(S.name)} puts out, in one place. Scan any jar in your browser, and check the ratter list before you trust a download.</p>
            <div class="row"><a class="btn primary" href="#/releases">${ic("download")} Browse releases</a><a class="btn" href="#/scanner">Scan a jar</a></div>
          </div>
          <div class="stats">
            <div class="stat card"><b>${filled.length}</b><span>releases</span></div>
            <div class="stat card"><b>${(window.SCRIPTS || []).length}</b><span>scripts</span></div>
            <div class="stat card"><b>${(window.RATTERS || []).length}</b><span>known ratters</span></div>
            <div class="stat card"><b>${(window.REVIEWS || []).length ? ((window.REVIEWS.reduce((a, r) => a + r.stars, 0) / window.REVIEWS.length).toFixed(1) + "★") : "—"}</b><span>average review</span></div>
          </div>
        </section>
        <div class="sec-h"><h2>Latest releases</h2><a href="#/releases">See all →</a></div>
        ${filled.length ? `<div class="grid">${[...filled].sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 4).map(relCard).join("")}</div>` : `<div class="empty">No releases yet. They'll show up here once they're added.</div>`}
        ${latest ? `<div class="sec-h"><h2>What's new</h2><a href="#/updates">All updates →</a></div>
        <a class="card pad" href="#/updates" style="display:block"><div class="row" style="justify-content:space-between"><b>${esc(latest.title)}</b><span class="muted mono" style="font-size:12.5px">${fmtDate(latest.date)}</span></div><p class="muted" style="margin:6px 0 0">${esc(latest.body)}</p></a>` : ""}`;
    },

    releases: (el, id) => {
      if (id) return releaseDetail(el, id);
      const cats = [...new Set(filled.map((r) => r.category).filter(Boolean))];
      let q = "", cat = "", showSlots = localStorage.getItem("wr_slots") !== "off";
      el.innerHTML = head("Releases", `${filled.length} of ${releases.length} slots used`, searchBox("q", "Search releases")) +
        `<div class="row" style="justify-content:space-between;margin-bottom:18px"><div class="chips" id="cats"></div><label class="slot-toggle"><button class="sw-t ${showSlots ? "on" : ""}" id="st"></button>Show open slots</label></div><div class="grid" id="g"></div>`;
      const draw = () => {
        document.getElementById("cats").innerHTML = ["", ...cats].map((c) => `<button class="chip ${c === cat ? "on" : ""}" data-c="${esc(c)}">${esc(c || "All")}</button>`).join("");
        const list = releases.filter((r) => r.name ? (!cat || r.category === cat) && (r.name + " " + r.description + " " + r.category).toLowerCase().includes(q) : showSlots && !q && !cat);
        document.getElementById("g").innerHTML = list.length ? list.map((r) => (r.name ? relCard(r) : slotCard(r))).join("") : `<div class="empty" style="grid-column:1/-1">Nothing matches.</div>`;
      };
      el.querySelector("#q").oninput = (e) => { q = e.target.value.toLowerCase(); draw(); };
      el.querySelector("#cats").onclick = (e) => { const b = e.target.closest(".chip"); if (b) { cat = b.dataset.c; draw(); } };
      el.querySelector("#st").onclick = (e) => { showSlots = !showSlots; e.currentTarget.classList.toggle("on", showSlots); localStorage.setItem("wr_slots", showSlots ? "on" : "off"); draw(); };
      draw();
    },

    scripts: (el) => {
      const list = window.SCRIPTS || [];
      el.innerHTML = head("Scripts", "Copy and paste.", list.length ? searchBox("q", "Search scripts") : "") + `<div class="grid" id="g" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))"></div>`;
      const draw = (q = "") => {
        const l = list.filter((s) => (s.name + s.description).toLowerCase().includes(q));
        el.querySelector("#g").innerHTML = l.length ? l.map((s, i) => `
          <div class="card pad script"><div class="row" style="justify-content:space-between"><b>${esc(s.name)}</b><button class="btn sm" data-i="${list.indexOf(s)}">${ic("copy")} Copy</button></div>
          ${s.description ? `<p class="muted" style="margin:6px 0 0;font-size:13.5px">${esc(s.description)}</p>` : ""}
          <pre>${esc(s.code)}</pre></div>`).join("") : `<div class="empty" style="grid-column:1/-1">No scripts yet.</div>`;
      };
      el.onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) { navigator.clipboard.writeText(list[b.dataset.i].code); toast("Copied"); } };
      const q = el.querySelector("#q"); if (q) q.oninput = (e) => draw(e.target.value.toLowerCase());
      draw();
    },

    reviews: (el) => {
      const list = window.REVIEWS || [];
      let fs = 0, pick = 0;
      const avg = list.length ? list.reduce((a, r) => a + r.stars, 0) / list.length : 0;
      el.innerHTML = head("Reviews", list.length ? `${avg.toFixed(1)} average from ${list.length} review${list.length === 1 ? "" : "s"}` : "What people think.") + `
        <div class="two">
          <div><div class="chips" id="sf" style="margin-bottom:14px"></div><div id="rl" style="display:flex;flex-direction:column;gap:10px"></div></div>
          <div class="card pad sticky"><h3 style="margin:0 0 4px">Leave a review</h3><p class="muted" style="margin:0 0 14px;font-size:13.5px">Posting as ${esc(AUTH.user.name)}</p>
            ${S.reviewsWebhook ? `
            <div class="field"><label class="f">Rating</label><div class="star-pick" id="sp">${[1, 2, 3, 4, 5].map((i) => `<button data-s="${i}">${STAR}</button>`).join("")}</div></div>
            <div class="field"><label class="f">Release</label><select class="input" id="rr"><option value="">General</option>${filled.map((r) => `<option>${esc(r.name)}</option>`).join("")}</select></div>
            <div class="field"><label class="f">Review</label><textarea class="input" id="rt" maxlength="800" placeholder="How was it?"></textarea></div>
            <button class="btn primary" id="rs" style="width:100%">Send review</button><div id="rm"></div>` : `<p class="muted" style="font-size:13.5px">Reviews are collected in the Discord for now.</p><a class="btn discord" href="${esc(S.discordInvite)}" target="_blank" rel="noopener" style="width:100%">${DISCORD_SVG} Open Discord</a>`}
          </div>
        </div>`;
      const draw = () => {
        el.querySelector("#sf").innerHTML = [0, 5, 4, 3, 2, 1].map((s) => `<button class="chip ${s === fs ? "on" : ""}" data-f="${s}">${s ? s + "★" : "All"}</button>`).join("");
        const l = list.filter((r) => !fs || r.stars === fs);
        el.querySelector("#rl").innerHTML = l.length ? l.map((r) => `
          <div class="card rev"><div class="row" style="justify-content:space-between"><div class="who"><div class="av">${esc((r.name || "?")[0].toUpperCase())}</div>${esc(r.name)}</div>${stars(r.stars)}</div>
          <p>${esc(r.text)}</p><div class="row muted" style="font-size:12.5px;margin-top:8px">${r.release ? `<span class="tag">${esc(r.release)}</span>` : ""}<span>${fmtDate(r.date)}</span></div></div>`).join("") : `<div class="empty">No reviews yet.</div>`;
      };
      el.querySelector("#sf").onclick = (e) => { const b = e.target.closest("[data-f]"); if (b) { fs = +b.dataset.f; draw(); } };
      const sp = el.querySelector("#sp");
      if (sp) {
        sp.onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; pick = +b.dataset.s; sp.querySelectorAll("button").forEach((x) => x.classList.toggle("on", +x.dataset.s <= pick)); };
        el.querySelector("#rs").onclick = () => sendHook(S.reviewsWebhook, el.querySelector("#rm"), () => {
          const text = el.querySelector("#rt").value.trim();
          if (!pick) return "Pick a star rating.";
          if (text.length < 3) return "Write a few words.";
          return { title: "★".repeat(pick) + "☆".repeat(5 - pick) + "  " + (el.querySelector("#rr").value || "General"), description: text, color: 0xfacc15 };
        }, () => { el.querySelector("#rt").value = ""; });
      }
      draw();
    },

    suggestions: (el) => {
      el.innerHTML = head("Suggestions", "Want a feature, a fix or a new release? Tell us.") + `
        <div class="card pad" style="max-width:640px">
          ${S.suggestionsWebhook ? `
          <div class="field"><label class="f">Type</label><div class="chips" id="ty">${["Feature", "Release request", "Bug", "Site", "Other"].map((t, i) => `<button class="chip ${i ? "" : "on"}" data-t="${t}">${t}</button>`).join("")}</div></div>
          <div class="field"><label class="f">Title</label><input class="input" id="st" maxlength="100" placeholder="Short summary"></div>
          <div class="field"><label class="f">Details</label><textarea class="input" id="sd" maxlength="1500" placeholder="What should it do, and why?"></textarea></div>
          <div class="row" style="justify-content:space-between"><span class="muted" style="font-size:13px">Sending as ${esc(AUTH.user.name)}</span><button class="btn primary" id="ss">Send suggestion</button></div>
          <div id="sm"></div>` : `<p class="muted" style="margin-top:0">Suggestions go in the Discord for now.</p><a class="btn discord" href="${esc(S.discordInvite)}" target="_blank" rel="noopener">${DISCORD_SVG} Open Discord</a>`}
        </div>`;
      if (!S.suggestionsWebhook) return;
      let type = "Feature";
      el.querySelector("#ty").onclick = (e) => { const b = e.target.closest("[data-t]"); if (!b) return; type = b.dataset.t; el.querySelectorAll("#ty .chip").forEach((c) => c.classList.toggle("on", c === b)); };
      el.querySelector("#ss").onclick = () => sendHook(S.suggestionsWebhook, el.querySelector("#sm"), () => {
        const t = el.querySelector("#st").value.trim(), d = el.querySelector("#sd").value.trim();
        if (t.length < 3) return "Add a title.";
        return { title: `[${type}] ${t}`, description: d || "(no details)", color: 0x818cf8 };
      }, () => { el.querySelector("#st").value = ""; el.querySelector("#sd").value = ""; });
    },

    faq: (el) => {
      const list = window.FAQ || [];
      el.innerHTML = head("FAQ", "Common questions.", searchBox("q", "Search questions")) + `<div id="fl" style="max-width:820px"></div>`;
      const draw = (q = "") => {
        const l = list.filter((f) => (f.q + f.a).toLowerCase().includes(q));
        const groups = [...new Set(l.map((f) => f.group || "general"))];
        el.querySelector("#fl").innerHTML = l.length ? groups.map((g) => `<div class="faq-g"><h3>${esc(g)}</h3>${l.filter((f) => (f.group || "general") === g).map((f) => `<details class="q" ${q ? "open" : ""}><summary>${esc(f.q)}</summary><div>${esc(f.a)}</div></details>`).join("")}</div>`).join("") : `<div class="empty">Nothing matches. Ask in the Discord.</div>`;
      };
      el.querySelector("#q").oninput = (e) => draw(e.target.value.toLowerCase());
      draw();
    },

    ratters: (el) => {
      const list = [...(window.RATTERS || [])].sort((a, b) => (b.added || "").localeCompare(a.added || ""));
      el.innerHTML = head("Known Ratters", "People caught spreading RATs and stealers. Don't run their stuff.", searchBox("q", "Search name, ID or client")) + `<div class="card" style="overflow:auto"><table class="t"><thead><tr><th>Name</th><th>Type</th><th class="hide-m">Discord IDs</th><th class="hide-m">Fake clients</th><th>Reason</th><th>Added</th></tr></thead><tbody id="tb"></tbody></table></div>`;
      const draw = (q = "") => {
        const l = list.filter((r) => [r.name, r.type, r.reason, ...(r.ids || []), ...(r.clients || [])].join(" ").toLowerCase().includes(q));
        el.querySelector("#tb").innerHTML = l.length ? l.map((r) => `<tr>
          <td><b>${esc(r.name)}</b></td><td><span class="danger-pill">${esc(r.type || "RAT")}</span></td>
          <td class="hide-m mono" style="font-size:12.5px">${(r.ids || []).map(esc).join("<br>") || "—"}</td>
          <td class="hide-m">${(r.clients || []).map(esc).join(", ") || "—"}</td>
          <td>${esc(r.reason || "")}${r.proof ? ` <a href="${esc(r.proof)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">proof</a>` : ""}</td>
          <td class="muted" style="white-space:nowrap">${fmtDate(r.added)}</td></tr>`).join("") : `<tr><td colspan="6" class="muted" style="text-align:center;padding:40px">${list.length ? "No matches." : "No one on the list yet."}</td></tr>`;
      };
      el.querySelector("#q").oninput = (e) => draw(e.target.value.toLowerCase());
      draw();
    },

    scanner: (el) => {
      el.innerHTML = head("Scanner", "Drop a .jar to check it for common RAT and stealer patterns. It runs in your browser, so the file never leaves your PC.") + `
        <label class="drop card" id="drop"><input type="file" id="fi" accept=".jar,.zip" hidden>${ic("upload").replace('class="i"', 'class="i" style="width:34px;height:34px"')}<div><b>Drop a jar here</b> or click to pick one</div><div class="muted" style="font-size:13px;margin-top:4px">.jar or .zip</div></label>
        <div id="res" style="margin-top:16px"></div>
        <p class="muted" style="font-size:12.5px;margin-top:18px">This catches the usual tricks (webhooks, token grabbing, hidden downloaders), not everything. A clean result isn't a guarantee. Obfuscated jars can hide code from it.</p>`;
      const drop = el.querySelector("#drop"), fi = el.querySelector("#fi");
      fi.onchange = () => fi.files[0] && scanFile(fi.files[0], el.querySelector("#res"));
      ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
      ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
      drop.addEventListener("drop", (e) => e.dataTransfer.files[0] && scanFile(e.dataTransfer.files[0], el.querySelector("#res")));
    },

    updates: (el) => {
      const list = window.UPDATES || [];
      el.innerHTML = head("Updates", "Changes to the site and releases.") + (list.length ? `<div class="tl" style="max-width:780px">${list.map((u) => `
        <div class="up card pad"><div class="row" style="justify-content:space-between"><h3>${esc(u.title)}</h3><span class="muted mono" style="font-size:12.5px">${fmtDate(u.date)}</span></div>
        ${u.body ? `<p class="muted" style="margin:6px 0 0">${esc(u.body)}</p>` : ""}
        ${(u.added || []).length ? `<ul>${u.added.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}</div>`).join("")}</div>` : `<div class="empty">No updates yet.</div>`);
    },
  };

  function releaseDetail(el, id) {
    const r = filled.find((x) => x.id === id);
    if (!r) { el.innerHTML = `<a class="back" href="#/releases">${ic("back")} Releases</a><div class="empty">That release doesn't exist.</div>`; return; }
    const revs = (window.REVIEWS || []).filter((v) => v.release === r.name);
    el.innerHTML = `
      <a class="back" href="#/releases">${ic("back")} Releases</a>
      <div class="detail">
        <div>
          <div class="thumb rel" style="pointer-events:none;border:1px solid var(--line);border-radius:var(--radius);overflow:hidden"><div class="thumb" ${thumb(r)} style="aspect-ratio:16/7">${r.image ? "" : esc(r.name.slice(0, 2).toUpperCase())}</div></div>
          <div class="row" style="margin-top:18px;justify-content:space-between"><h1 style="margin:0;font-size:30px;letter-spacing:-.025em">${esc(r.name)}</h1><span class="status ${esc(r.status)}">${esc(r.status)}</span></div>
          ${r.description ? `<p class="muted" style="font-size:16px">${esc(r.description)}</p>` : ""}
          ${(r.notes || []).length ? `<div class="card pad" style="margin-top:16px"><b>What's in ${esc(r.version ? "v" + r.version : "this version")}</b><ul class="notes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
          ${revs.length ? `<div class="sec-h"><h2>Reviews</h2><a href="#/reviews">All reviews →</a></div>${revs.slice(0, 3).map((v) => `<div class="card rev" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><b>${esc(v.name)}</b>${stars(v.stars)}</div><p>${esc(v.text)}</p></div>`).join("")}` : ""}
        </div>
        <div><div class="card pad sticky">
          ${r.category ? `<div class="kv"><span>Category</span>${esc(r.category)}</div>` : ""}
          ${r.version ? `<div class="kv"><span>Version</span><span class="mono" style="color:var(--fg)">${esc(r.version)}</span></div>` : ""}
          ${r.date ? `<div class="kv"><span>Released</span>${fmtDate(r.date)}</div>` : ""}
          ${(r.tags || []).length ? `<div class="kv"><span>Tags</span><div class="row" style="gap:5px">${r.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div></div>` : ""}
          <div class="dl-stack">
            ${r.download ? `<a class="btn primary" href="${esc(r.download)}" ${/^https?:/.test(r.download) ? 'target="_blank" rel="noopener"' : "download"}>${ic("download")} Download</a>` : `<button class="btn" disabled>Download coming soon</button>`}
            ${r.modrinth ? `<a class="btn" href="${esc(r.modrinth)}" target="_blank" rel="noopener">${ic("link")} Modrinth page</a>` : ""}
            ${r.source ? `<a class="btn" href="${esc(r.source)}" target="_blank" rel="noopener">${ic("code")} Source</a>` : ""}
            <a class="btn" href="#/scanner">Scan it first</a>
          </div>
        </div></div>
      </div>`;
  }

  // ---------- webhook sender ----------
  let lastSend = 0;
  async function sendHook(url, msgEl, build, done) {
    const m = (t, ok) => (msgEl.innerHTML = `<div class="msg ${ok ? "ok" : "bad"}">${esc(t)}</div>`);
    const embed = build();
    if (typeof embed === "string") return m(embed);
    if (Date.now() - lastSend < 30000) return m("Wait a bit before sending another.");
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: S.name + " site", allowed_mentions: { parse: [] }, embeds: [{ ...embed, footer: { text: `${AUTH.user.name}${AUTH.user.id ? " · " + AUTH.user.id : ""}` }, timestamp: new Date().toISOString() }] }) });
      if (!r.ok) throw 0;
      lastSend = Date.now(); m("Sent. Thanks!", true); done();
    } catch { m("Couldn't send. Try again later."); }
  }

  // ============================================================
  //  JAR SCANNER (runs locally with JSZip)
  // ============================================================
  const RULES = [
    ["high", "Discord webhook", /discord(?:app)?\.com\/api\/webhooks\/\d+/i],
    ["high", "Telegram bot API", /api\.telegram\.org\/bot/i],
    ["high", "Reads Discord token storage", /Local Storage[\\/]+leveldb|discord[\\/]+Local Storage|discordcanary|discordptb/i],
    ["high", "Reads browser saved passwords", /Login Data|Web Data|\\Cookies|Local State|encrypted_key/],
    ["high", "Crypto wallet paths", /Exodus|Atomic Wallet|Electrum|MetaMask|nkbihfbeogaeaoehlefnkodbefgpgknn/],
    ["high", "Token regex", /\[\\w-\]\{24\}|mfa\\\.\[\\w-\]|dQw4w9WgXcQ:/],
    ["medium", "Grabs Minecraft session token", /getSessionID|func_111286_b|getAccessToken|field_148258_c/],
    ["medium", "Runs system commands", /java\/lang\/ProcessBuilder|Runtime;?\.?exec|getRuntime\(\)\.exec|java\/lang\/Runtime/],
    ["medium", "Loads classes at runtime", /defineClass|URLClassLoader|MethodHandles\$Lookup.*defineClass/],
    ["medium", "Paste / tunnel / IP grabber host", /pastebin\.com\/raw|hastebin|ngrok\.io|ngrok-free|ipify\.org|ip-api\.com|checkip\.amazonaws|grabify|iplogger/i],
    ["medium", "File host download", /cdn\.discordapp\.com\/attachments|transfer\.sh|anonfiles|gofile\.io|catbox\.moe/i],
    ["low", "Base64 decoding", /java\/util\/Base64\$Decoder|Base64;getDecoder/],
    ["low", "Reads APPDATA / user home", /APPDATA|user\.home/],
    ["low", "Screenshot capture", /java\/awt\/Robot|createScreenCapture/],
  ];

  function loadZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"; s.onload = () => res(window.JSZip); s.onerror = () => rej(new Error("Couldn't load the zip reader.")); document.head.appendChild(s); });
  }

  async function scanFile(file, out) {
    out.innerHTML = `<div class="card pad row"><div class="spin" style="margin:0"></div><span>Scanning ${esc(file.name)}…</span></div>`;
    try {
      const JSZip = await loadZip();
      const buf = await file.arrayBuffer();
      const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const hits = new Map(); let count = 0;
      const dec = new TextDecoder("latin1");
      async function walk(zip, prefix, depth) {
        for (const e of Object.values(zip.files)) {
          if (e.dir) continue;
          count++;
          const data = await e.async("uint8array");
          const path = prefix + e.name;
          if (depth < 2 && /\.(jar|zip)$/i.test(e.name)) { try { await walk(await JSZip.loadAsync(data), path + "!/", depth + 1); } catch {} continue; }
          if (data.length > 8e6) continue;
          const txt = dec.decode(data);
          for (const [sev, label, re] of RULES) {
            const mt = txt.match(re);
            if (mt) { const k = label; if (!hits.has(k)) hits.set(k, { sev, label, where: [] }); const h = hits.get(k); if (h.where.length < 4) h.where.push(path + "  →  " + mt[0].slice(0, 90)); }
          }
        }
      }
      await walk(await JSZip.loadAsync(buf), "", 0);
      const list = [...hits.values()].sort((a, b) => "hml".indexOf(a.sev[0]) - "hml".indexOf(b.sev[0]));
      const high = list.some((h) => h.sev === "high"), med = list.some((h) => h.sev === "medium");
      const v = high ? ["bad", "Looks dangerous", "It has code that steals tokens or sends data out. Don't run it."] : med ? ["sus", "Be careful", "Nothing clearly malicious, but it does things a client usually doesn't need. Check the hits."] : ["clean", "Nothing found", "No known RAT patterns. Still only run things from people you trust."];
      out.innerHTML = `
        <div class="card verdict ${v[0]}"><div style="flex:1"><div class="big">${v[1]}</div><div class="muted">${v[2]}</div></div></div>
        <div class="card pad" style="margin-top:10px;font-size:13px"><div class="kv"><span>File</span>${esc(file.name)}</div><div class="kv"><span>Size</span>${(file.size / 1048576).toFixed(2)} MB</div><div class="kv"><span>Files inside</span>${count}</div><div class="kv"><span>SHA-256</span><span class="mono" style="font-size:11.5px;word-break:break-all;max-width:60%;text-align:right">${hash}</span></div></div>
        ${list.length ? `<div class="card" style="margin-top:10px">${list.map((h) => `<div class="hit"><span class="sev ${h.sev}">${h.sev}</span><b>${esc(h.label)}</b>${h.where.map((w) => `<code>${esc(w)}</code>`).join("")}</div>`).join("")}</div>` : ""}`;
    } catch (e) {
      out.innerHTML = `<div class="card pad msg bad">Couldn't read that file: ${esc(e.message || "not a valid jar/zip")}</div>`;
    }
  }

  // ============================================================
  //  CUSTOMIZE PANEL
  // ============================================================
  const THEMES = [["obsidian", "#0e0e10", "#818cf8"], ["mist", "#f4f5f7", "#4f46e5"], ["aurora", "#0b0b17", "#a78bfa"], ["christmas", "#0a130f", "#e23b3b"], ["summer", "#0a1d2e", "#f5b942"], ["autumn", "#150e09", "#e07b2a"], ["hotdog", "#170c0a", "#e63a2e"]];
  const FONTS = [["inter", "Inter", ""], ["grotesk", "Space Grotesk", "Space+Grotesk:wght@400;500;600;700"], ["manrope", "Manrope", "Manrope:wght@400;500;600;700"], ["plex", "IBM Plex Sans", "IBM+Plex+Sans:wght@400;500;600;700"], ["mono", "JetBrains Mono", ""], ["system", "system-ui", ""]];

  function customize() {
    if (document.querySelector(".panel")) return;
    const bg = document.createElement("div"); bg.className = "panel-bg";
    const p = document.createElement("div"); p.className = "panel card";
    const cur = () => document.documentElement.getAttribute("data-theme") || "obsidian";
    const draw = () => {
      const f = localStorage.getItem("font") || "inter", snd = localStorage.getItem("sound") === "on";
      p.innerHTML = `<h4>Theme</h4><div class="swatches">${THEMES.map(([n, b, a]) => `<button class="sw ${cur() === n ? "on" : ""}" data-t="${n}" title="${n}" style="background:${b};color:${n === "mist" ? "#1a1c21" : "#ececea"}"><span>${n}</span><i style="background:${a}"></i></button>`).join("")}</div>
        <h4>Font</h4><div class="fonts">${FONTS.map(([k, n]) => `<button class="${f === k ? "on" : ""}" data-f="${k}" style="font-family:'${n}',system-ui">${n}</button>`).join("")}</div>
        <h4>Sound</h4><div class="toggle">Click sounds<button class="sw-t ${snd ? "on" : ""}" id="snd"></button></div>`;
    };
    draw();
    p.onclick = (e) => {
      const t = e.target.closest("[data-t]"), f = e.target.closest("[data-f]");
      if (t) {
        document.documentElement.classList.add("theme-anim");
        document.documentElement.setAttribute("data-theme", t.dataset.t); localStorage.setItem("theme", t.dataset.t);
        setTimeout(() => document.documentElement.classList.remove("theme-anim"), 400);
      }
      if (f) {
        const [k, n, url] = FONTS.find((x) => x[0] === f.dataset.f);
        if (url && !document.querySelector(`link[data-font="${k}"]`)) { const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.font = k; l.href = `https://fonts.googleapis.com/css2?family=${url}&display=swap`; document.head.appendChild(l); }
        if (k === "inter") { document.documentElement.style.removeProperty("--font"); localStorage.removeItem("font"); }
        else { document.documentElement.style.setProperty("--font", `'${n}'`); localStorage.setItem("font", k); }
      }
      if (e.target.id === "snd") localStorage.setItem("sound", localStorage.getItem("sound") === "on" ? "off" : "on");
      if (t || f || e.target.id === "snd") draw();
    };
    const close = () => { bg.remove(); p.remove(); document.removeEventListener("keydown", esck); };
    const esck = (e) => e.key === "Escape" && close();
    bg.onclick = close; document.addEventListener("keydown", esck);
    document.body.append(bg, p);
  }

  boot();
})();
