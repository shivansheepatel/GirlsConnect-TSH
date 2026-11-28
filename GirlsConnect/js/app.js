// GirlsConnect student app.
const APP = (() => {
  const { $, $$, esc, icon, avatar, toast, modal, closeModal, resultTag } = UI;
  const D = window.GC_DATA;
  let me = null;
  const S = { view: "feed", garden: null, tag: null, search: "", bloomed: new Set(), open: new Set(), translations: {}, opp: { status: "idle" }, draft: { media: null } };
  const GM = { Skateboarding: "skate", Gaming: "gaming", Volunteering: "volunteer", Football: "sports", Soccer: "sports", Basketball: "sports", Volleyball: "sports", Coding: "stem", Art: "arts", Dance: "arts", Music: "arts" };
  const garden = id => D.gardens.find(g => g.id === id) || D.gardens[0];
  const member = id => D.members.find(m => m.id === id);
  const memAv = m => m && typeof m.avatar === "string" ? { type: "photo", value: m.avatar } : { type: "preset", value: m ? m.avatar : 0 };
  const save = () => AUTH.update(me);

  // ---------------- Bloom the mascot (original drawing), used only in the welcome tour
  function bloom() {
    const petals = [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<ellipse cx="60" cy="22" rx="15" ry="22" fill="${i % 2 ? "#f39bbb" : "#e0457b"}" transform="rotate(${a} 60 56)"/>`).join("");
    return `<svg viewBox="0 0 120 140" width="100%" height="100%" aria-hidden="true"><path d="M60 92 Q58 115 60 136" stroke="#3f9d5a" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M60 112 Q38 98 26 108 Q40 122 60 116Z" fill="#7fc98f"/><path d="M60 104 Q84 88 96 98 Q82 114 60 108Z" fill="#3f9d5a"/>${petals}
      <circle cx="60" cy="56" r="28" fill="#f6c945"/><ellipse cx="50" cy="52" rx="4" ry="5.5" fill="#2b1d27"/><ellipse cx="70" cy="52" rx="4" ry="5.5" fill="#2b1d27"/>
      <ellipse cx="42" cy="62" rx="5" ry="3" fill="#f39bbb"/><ellipse cx="78" cy="62" rx="5" ry="3" fill="#f39bbb"/><path d="M51 63 Q60 72 69 63" stroke="#2b1d27" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`;
  }

  // ---------------- start / shell
  function start(acc) {
    me = acc;
    if (!me.avatar || me.avatar.type === "preset") { me.avatar = { type: "photo", value: "assets/avatars/panda" + ((me.first || "a").charCodeAt(0) % 5 + 1) + ".png" }; AUTH.update(me); }
    ["rsvps", "squads", "posts", "hours", "joined", "interests"].forEach(k => me[k] = me[k] || []);
    ["buddies", "checkins"].forEach(k => me[k] = me[k] || {});
    Object.assign(S, { view: "feed", garden: null, search: "", open: new Set(), translations: {}, opp: { status: "idle" }, draft: { media: null } });
    applyA11y();
    $("#app").innerHTML = `
      <aside class="side">
        <div class="side-brand"><img src="assets/logo.png" alt="">GirlsConnect</div>
        <nav>${[["feed", "home", "Feed"], ["gardens", "garden", "Groups"], ["opps", "calendar", "Opportunities"], ["squads", "group", "Squads"], ["profile", "person", "Profile"], ["safety", "shield", "Safety"]]
          .map(([v, ic, l]) => `<button class="nav" id="nav-${v}" data-view="${v}" data-short="${l === "Opportunities" ? "Events" : l}">${icon(ic, 22)}<span>${l}</span></button>`).join("")}</nav>
        <button class="nav side-foot" id="open-menu" data-short="More">${icon("settings", 22)}<span>Settings</span></button>
      </aside>
      <div class="main"><header class="top"><input id="search" type="search" placeholder="Search posts" aria-label="Search posts">
        <button class="me" id="me-btn" aria-label="Your profile">${avatar(me.avatar, 34, me.first)}<span>${esc(me.first)}</span></button></header>
        <main id="view"></main></div>`;
    $$("#app .nav[data-view]").forEach(b => b.onclick = () => go(b.dataset.view));
    $("#open-menu").onclick = menu;
    $("#me-btn").onclick = () => go("profile");
    $("#search").oninput = e => { S.search = e.target.value.toLowerCase(); if (S.view !== "feed") go("feed"); else render(); };
    go("feed");
    if (me.isNew) { delete me.isNew; save(); setTimeout(tour, 500); } else toast(`Welcome back, ${me.first}`);
  }
  function go(v) { S.view = v; if (v !== "feed") S.garden = null; $$("#app .nav").forEach(n => n.classList.toggle("on", n.dataset.view === v)); render(); window.scrollTo(0, 0); }
  function render() {
    $("#me-btn").innerHTML = `${avatar(me.avatar, 34, me.first)}<span>${esc(me.first)}</span>`;
    $("#view").innerHTML = { feed, gardens, opps, squads, profile, safety, about }[S.view]();
    bind();
  }

  // ---------------- FEED
  function allPosts() {
    const others = AUTH.all().filter(a => a.role === "student" && a.id !== me.id).flatMap(a => (a.posts || []).filter(p => p.status === "live").map(p => ({ ...p, _acc: a })));
    const mine = me.posts.filter(p => p.status !== "removed").map(p => ({ ...p, _acc: me }));
    return [...mine, ...others, ...D.posts];
  }
  function authorOf(p) {
    if (p._acc) return { name: p._acc.first, av: p._acc.avatar };
    const m = member(p.author); return { name: m ? m.name : "Member", av: memAv(m) };
  }
  function postHTML(p) {
    const g = garden(p.garden), a = authorOf(p), on = S.bloomed.has(String(p.id)), tr = S.translations[p.id];
    const pending = p.status === "review";
    return `<article class="post ${pending ? "pending" : ""}" data-post="${p.id}">
      <header class="post-head">${avatar(a.av, 36, a.name)}<div><b>${esc(a.name)}</b><span class="muted small"> in <span class="dot" style="background:${g.color}"></span>${esc(g.name)}, ${esc(p.time || "now")}</span></div>
        ${p.feedback ? `<span class="tag soft">Asking for feedback</span>` : ""}</header>
      ${pending ? `<div class="note warn small">${icon("clock", 16)}<div>Only you can see this. A moderator is checking your photo or video.</div></div>` : ""}
      <h3>${esc(p.title)}</h3>${p.body ? `<p>${esc(p.body)}</p>` : ""}
      ${(p.tags || []).length ? `<div class="post-tags">${p.tags.map(t => `<button class="ptag ${S.tag === t ? "on" : ""}" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}</div>` : ""}
      ${p.media ? `<div class="media">${p.media.type === "video" ? `<video src="${esc(p.media.src)}" controls muted loop playsinline preload="metadata"></video>` : `<img src="${esc(p.media.src)}" alt="${esc(p.media.alt || "")}" loading="lazy">`}${p.privacyNote ? `<span class="media-note">${esc(p.privacyNote)}</span>` : ""}</div>` : ""}
      ${tr ? `<div class="translation"><small>${icon("translate", 14)} ${esc(tr.lang)}</small><p>${esc(tr.text)}</p></div>` : ""}
      <footer class="post-actions">
        <button class="${on ? "on" : ""}" data-bloom="${p.id}" aria-pressed="${on}">${icon("bloom", 18)} ${p.blooms + (on ? 1 : 0)}</button>
        <button data-comments="${p.id}">${icon("comment", 18)} ${p.comments.length}</button>
        <button data-translate="${p.id}">${icon("translate", 18)} Translate</button>
        <button data-report="${p.id}">${icon("flag", 18)} Report</button></footer>
      ${S.open.has(String(p.id)) ? `<div class="comments">${p.comments.map(c => { const m = member(c.by); const n = c.byName || (m ? m.name : "Member"); return `<div class="comment">${avatar(c.byAv || memAv(m), 26, n)}<p><b>${esc(n)}</b> ${esc(c.text)}</p></div>`; }).join("") || `<p class="muted small">No comments yet.</p>`}
        <form class="c-form" data-cform="${p.id}"><input placeholder="Write something kind" aria-label="Write a comment"><button class="btn primary sm">Send</button></form><div class="c-out"></div></div>` : ""}
    </article>`;
  }
  function feedMain() {
    let posts = allPosts();
    if (S.garden) posts = posts.filter(p => p.garden === S.garden);
    else posts = posts.filter(p => me.joined.includes(p.garden) || p._acc === me);
    if (S.tag) posts = allPosts().filter(p => (p.tags || []).includes(S.tag));
    if (S.search) posts = allPosts().filter(p => (p.title + " " + (p.body || "") + " " + authorOf(p).name).toLowerCase().includes(S.search));
    const g = S.garden && garden(S.garden);
    return `${g ? `<div class="page-head"><button class="link" id="back-feed">Back to my feed</button><h1><span class="dot lg" style="background:${g.color}"></span>${esc(g.name)}</h1><p class="muted">${esc(g.desc)}</p></div>`
      : `<img class="banner" src="assets/banner.jpg" alt="GirlsConnect banner by Team TSH">`}
      <section class="composer" id="composer">
        <input id="c-title" maxlength="120" placeholder="Ask your groups something, or share what you're up to" aria-label="Post title">
        <textarea id="c-body" rows="3" placeholder="Add details (optional)" aria-label="Post details"></textarea>
        <input id="c-tags" maxlength="80" placeholder="Tags, separated by spaces (e.g. skateboarding beginner)" aria-label="Tags">
        <div id="c-media"></div>
        <div class="composer-row">
          <select id="c-garden" aria-label="Group">${D.gardens.map(x => `<option value="${x.id}" ${(S.garden || me.joined[0]) === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
          <label class="btn ghost sm">${icon("camera", 18)} Photo<input type="file" id="c-photo" accept="image/*" hidden></label>
          <label class="btn ghost sm">${icon("video", 18)} Video<input type="file" id="c-video" accept="video/*" hidden></label>
          <button class="btn primary sm" id="c-post">Post</button></div>
        <div id="c-check"></div>
      </section>
      <div class="tagbar"><span class="small muted">Tags:</span>${[...new Set(allPosts().flatMap(p => p.tags || []))].slice(0, 14).map(t => `<button class="ptag ${S.tag === t ? "on" : ""}" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}${S.tag ? `<button class="link small" data-tag="">Clear</button>` : ""}</div>
      ${posts.length ? posts.map(postHTML).join("") : `<div class="empty">${icon("garden", 32)}<p>${S.search ? "No posts match your search." : "Join a group to fill your feed."}</p>${S.search ? "" : `<button class="btn primary" data-go="gardens">Browse groups</button>`}</div>`}`;
  }  function feedSide() {
    const vh = vHours(), mySquads = D.squads.filter(q => me.squads.includes(q.id)), sugg = D.squads.filter(q => !me.squads.includes(q.id) && me.joined.includes(q.garden)).slice(0, 3);
    const tagCount = {}; allPosts().forEach(p => (p.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
    const trending = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const local = D.localOpps || [], pick = [0, 4, 8, 7].map(i => local[i]).filter(Boolean);
    return `<aside class="feed-side">
      <section class="panel side-card hello"><div class="hello-row">${avatar(me.avatar, 56, me.first)}<div><b>Hi ${esc(me.first)}!</b><small>${esc(me.school || "")}</small></div></div>
        <div class="mini-stats"><div><b>${me.posts.length}</b><span>posts</span></div><div><b>${me.squads.length}</b><span>squads</span></div><div><b>${me.rsvps.length}</b><span>events</span></div></div></section>
      <section class="panel side-card"><h3>${icon("heart", 18)} Volunteer hours</h3><div class="hours"><b>${vh}</b><span>of 40 verified</span></div>
        <div class="meter"><div style="width:${Math.min(100, vh / 40 * 100)}%"></div></div><button class="link small" data-go="profile">Log hours</button></section>
      <section class="panel side-card"><h3>${icon("calendar", 18)} Volunteer near you</h3><ul class="side-list">${pick.map(o => `<li><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(o.organization)}</b><small>${esc(o.title)}</small></a></li>`).join("")}</ul>
        <button class="link small" data-go="opps">See all ${local.length}</button></section>
      <section class="panel side-card"><h3>${icon("star", 18)} Trending tags</h3><div class="post-tags">${trending.map(([t, n]) => `<button class="ptag ${S.tag === t ? "on" : ""}" data-tag="${esc(t)}">#${esc(t)} <small>${n}</small></button>`).join("")}</div></section>
      <section class="panel side-card"><h3>${icon("group", 18)} ${mySquads.length ? "Your squads" : "Squads for you"}</h3><ul class="side-list">${(mySquads.length ? mySquads : sugg).slice(0, 3).map(q => `<li><span class="dot" style="background:${garden(q.garden).color}"></span><div><b>${esc(q.name)}</b><small>${esc(q.vibe)}</small></div></li>`).join("") || `<li class="muted small">Join a group to see squads.</li>`}</ul>
        <button class="link small" data-go="squads">Browse squads</button></section>
      <section class="panel side-card tip"><h3>${icon("shield", 18)} Safety tip</h3><p class="small">Never post your phone number, address or school schedule. Meet only at public events, and tap "I'm here" so your parent knows you arrived.</p></section>
    </aside>`;
  }
  function feed() { return `<div class="feed-wrap"><div class="feed-col">${feedMain()}</div>${feedSide()}</div>`; }


  // pipeline progress shown while a post is checked
  function pipeline(el, steps) {
    const names = ["1 Hash check", "2 Text & context", "3 Image & frame scan", "4 Image + caption together"];
    el.innerHTML = `<ul class="checklist compact">${names.map(n => { const s = steps && steps.find(x => x.step === n); return `<li>${s ? resultTag(s.result) : '<span class="spin"></span>'}<div><b>${n.slice(2)}</b>${s && s.detail ? `<small>${esc(s.detail)}</small>` : ""}</div></li>`; }).join("")}</ul>`;
  }
  async function addMedia(file, kind) {
    const box = $("#c-media");
    box.innerHTML = `<p class="muted small">Preparing your ${kind}...</p>`;
    try {
      if (kind === "photo") {
        const src = await API.resize(await API.fileToDataURL(file), 1280, .85), el = await API.loadImage(src);
        S.draft.media = { type: "image", src, images: [src], frames: [], dhashes: [API.dhash(el)] };
      } else {
        if (file.size > 60e6) { box.innerHTML = ""; return toast("That video is too big. Keep it under 60 MB."); }
        const frames = await API.videoFrames(file, 3), els = await Promise.all(frames.map(API.loadImage));
        S.draft.media = { type: "video", src: URL.createObjectURL(file), images: [], frames, dhashes: els.map(API.dhash) };
      }
      box.innerHTML = `<div class="attach">${S.draft.media.type === "video" ? `<video src="${S.draft.media.src}" muted playsinline></video>` : `<img src="${S.draft.media.src}" alt="">`}
        <div><b>${kind === "photo" ? "Photo" : "Video"} attached</b><small class="muted">It's checked for safety when you post${kind === "video" ? " (3 frames are scanned)" : ""}.</small>
        <label class="f inline"><span>Describe it for people who can't see it</span><input id="c-alt" placeholder="Alt text"></label><button class="link small" id="c-rm">Remove</button></div></div>`;
      $("#c-rm").onclick = () => { S.draft.media = null; box.innerHTML = ""; };
    } catch (e) { box.innerHTML = ""; toast("Couldn't read that file."); }
  }
  async function publish() {
    const title = $("#c-title").value.trim(), body = $("#c-body").value.trim(), gid = $("#c-garden").value, m = S.draft.media;
    if (!title) return toast("Add a title first.");
    const btn = $("#c-post"), out = $("#c-check");
    btn.disabled = true; pipeline(out);
    const r = await API.moderate({ text: title + (body ? "\n" + body : ""), images: m ? m.images : [], frames: m ? m.frames : [], dhashes: m ? m.dhashes : [], author: me.first, where: garden(gid).name });
    btn.disabled = false; pipeline(out, r.steps);
    if (r.decision === "block") {
      out.insertAdjacentHTML("beforeend", `<div class="note bad">${icon("shield", 18)}<div><b>Not posted.</b> ${esc(r.reason)}${r.kinder && r.kinder !== title + "\n" + body && r.kinder !== title ? `<br><button class="link" id="use-kinder">Use a kinder version</button>` : ""}</div></div>`);
      if ($("#use-kinder")) $("#use-kinder").onclick = () => { const [t, ...rest] = r.kinder.split("\n"); $("#c-title").value = t; $("#c-body").value = rest.join("\n"); out.innerHTML = ""; };
      return;
    }
    const tags = [...new Set(($("#c-tags").value || "").toLowerCase().replace(/#/g, " ").split(/[\s,]+/).map(t => t.replace(/[^a-z0-9]/g, "")).filter(t => t.length > 1 && API.localText(t).result !== "block"))].slice(0, 5);
    const post = { id: "p" + Date.now(), garden: gid, title, body, tags, time: "now", blooms: 0, comments: [], status: r.decision === "review" ? "review" : "live", reportId: r.report || null,
      media: m ? { type: m.type, src: m.src, alt: ($("#c-alt") || {}).value || "" } : null, feedback: /\?$/.test(title) };
    me.posts.unshift(post); if (!me.joined.includes(gid)) me.joined.push(gid); save();
    S.draft.media = null;
    toast(r.decision === "review" ? "Saved. It goes live after a moderator checks your media." : r.offline ? "Posted after the on-device check." : "Posted. It passed all 4 safety checks.");
    render();
  }

  // ---------------- GROUPS
  function gardens() {
    return `<div class="page-head"><h1>Groups</h1><p class="muted">Girls-only communities. Join the ones you like to fill your feed.</p></div>
      <ul class="rows">${D.gardens.map(g => { const j = me.joined.includes(g.id); return `<li class="row"><span class="dot lg" style="background:${g.color}"></span>
        <div class="grow"><b>${esc(g.name)}</b><p class="muted small">${esc(g.desc)}</p></div>
        <button class="btn ghost sm" data-gview="${g.id}">View</button><button class="btn ${j ? "ghost" : "primary"} sm" data-join="${g.id}">${j ? "Leave" : "Join"}</button></li>`; }).join("")}</ul>`;
  }

  // ---------------- OPPORTUNITIES (real, from the web)
  function oppRow(x, i, list) {
    const going = me.rsvps.some(r => r.url === x.url);
    return `<li class="row opp"><div class="grow"><b>${esc(x.title)}</b><p class="muted small">${esc(x.organization || "")}</p>
      <p class="small">${icon("clock", 14)} ${esc(x.when || "See website")} &nbsp; ${icon("pin", 14)} ${esc(x.where || "")} ${x.ages ? `&nbsp; Ages: ${esc(x.ages)}` : ""}</p>
      ${x.why ? `<p class="small">${esc(x.why)}</p>` : ""}
      <p class="small">${x.source ? `<span class="tag ok">${icon("check", 12)} From Google Search: ${esc(x.source)}</span> ` : `<span class="tag ok">${icon("check", 12)} Picked by Team TSH</span> `}${x.counts_for_hours ? `<span class="tag soft">Counts for volunteer hours</span>` : ""}</p></div>
      <div class="row-actions"><a class="btn ghost sm" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${icon("link", 16)} Open website</a>
      <button class="btn ${going ? "ghost" : "primary"} sm" data-interest="${list}:${i}">${going ? "Saved" : "I'm going"}</button></div></li>`;
  }
  function opps() {
    const o = S.opp, local = D.localOpps || [];
    const localHTML = `<h3>${icon("star", 18)} Local opportunities in Waterloo Region</h3><ul class="rows">${local.map((x, i) => oppRow(x, i, "local")).join("")}</ul>`;
    const head = `<div class="page-head"><h1>Opportunities</h1><p class="muted">Real places to volunteer near you. Tap "I'm going" and ask a friend to come too.</p></div>${localHTML}
      <h3>${icon("calendar", 18)} Search for more with Gemini</h3>
      <form class="search-row" id="opp-form"><input id="opp-city" value="${esc(o.city || me.city || "Waterloo, ON")}" aria-label="City"><button class="btn primary" ${API.ai() ? "" : "disabled"}>${o.status === "done" ? "Search again" : "Find more"}</button></form>`;
    if (!API.ai()) return head + `<p class="muted small">Add a Gemini key in config.js to search Google for more.</p>`;
    if (o.status === "idle") return head;
    if (o.status === "loading") return head + `<div class="skeleton"></div><div class="skeleton"></div><p class="muted small center">Searching Google. This can take 20 seconds.</p>`;
    if (o.status === "error") return head + `<div class="note warn">${icon("info", 18)}<div><b>Gemini couldn't search right now.</b> ${esc(o.error)} The local list above still works.</div></div>`;
    const d = o.data;
    return head + `${d.fromCache ? `<div class="note warn">${icon("clock", 18)}<div><b>Showing your last search</b>, because Gemini is busy right now.</div></div>` : ""}
      <p class="muted small">${d.items.length} more listings found for ${esc(d.city)}.</p>
      ${d.items.length ? `<ul class="rows">${d.items.map((x, i) => oppRow(x, i, "search")).join("")}</ul>` : `<p class="muted">No extra listings this time.</p>`}`;
  }
  async function findOpps(city) {
    S.opp = { status: "loading", city }; render();
    try { S.opp = { status: "done", city, data: await API.opportunities(city, me.interests) }; }
    catch (e) { S.opp = { status: "error", city, error: e.message }; }
    if (S.view === "opps") render();
  }
  function goingTo(x) {
    const ev = { id: "ev" + Date.now(), title: x.title, org: x.organization, when: x.when, where: x.where, url: x.url };
    me.rsvps.unshift(ev); save(); render();
    const friends = D.members.filter(m => m.likes.some(l => me.joined.includes(l)));
    modal(`<h3>Want to go with someone?</h3><p>Ask a girl from your groups to come with you. She gets a request in your squad chat. Nobody gets your contact info.</p>
      <ul class="rows">${friends.map(m => `<li class="row">${avatar(memAv(m), 36, m.name)}<div class="grow"><b>${esc(m.name)}</b></div><button class="btn ghost sm" data-ask="${m.id}">Ask</button></li>`).join("")}</ul>
      <button class="btn ghost" data-close>I'll go on my own</button>`);
    $$("[data-ask]").forEach(b => b.onclick = () => { const m = member(b.dataset.ask); me.buddies[ev.id] = { name: m.name, status: "requested" }; save(); closeModal(); toast(`Request sent to ${m.name}`); });
  }

  // ---------------- SQUADS
  function matchPct(s) { const mine = me.joined; return Math.min(98, 55 + (mine.includes(s.garden) ? 30 : 0) + s.tags.filter(t => me.interests.some(i => i.toLowerCase().startsWith(t.slice(0, 4)))).length * 8); }
  function squads() {
    const list = [...D.squads].sort((a, b) => matchPct(b) - matchPct(a));
    return `<div class="page-head"><h1>Squads</h1><p class="muted">Small crews matched to your interests. Group chat only, no private messages.</p></div>
      <ul class="rows">${list.map(s => { const j = me.squads.includes(s.id), n = s.members + (j ? 1 : 0), full = n >= s.max && !j; return `<li class="row">
        <span class="dot lg" style="background:${garden(s.garden).color}"></span>
        <div class="grow"><b>${esc(s.name)}</b><p class="muted small">${esc(s.vibe)}</p><p class="small">${esc(s.level)}, ${n} of ${s.max} members</p></div>
        <span class="match">${matchPct(s)}%<small>match</small></span>
        <button class="btn ${j ? "ghost" : "primary"} sm" data-squad="${s.id}" ${full ? "disabled" : ""}>${j ? "Leave" : full ? "Full" : "Join"}</button></li>`; }).join("")}</ul>
      <button class="btn ghost" id="new-squad">${icon("plus", 16)} Start a squad</button>`;
  }

  // ---------------- PROFILE
  function badges() {
    const b = [["Verified student", true], ["First post", me.posts.length > 0], ["Squad member", me.squads.length > 0], ["Goes to events", me.rsvps.length > 0], ["10+ volunteer hours", vHours() >= 10]];
    return b.filter(x => x[1]).map(x => `<span class="badge">${icon("star", 16)} ${x[0]}</span>`).join("");
  }
  const vHours = () => me.hours.filter(h => h.status === "verified").reduce((a, h) => a + h.hours, 0);
  function profile() {
    const verified = vHours(), pending = me.hours.filter(h => h.status !== "verified");
    return `<section class="profile-top">
        <div class="pf-av">${avatar(me.avatar, 96, me.first)}<button class="btn ghost sm" id="edit-av">${icon("camera", 16)} Change</button></div>
        <div class="grow"><h1>${esc(me.first)}</h1><p class="muted">${esc(me.school)}${me.city ? `, ${esc(me.city)}` : ""}</p>
          ${me.pendingAvatar ? `<p class="small"><span class="tag warn">New photo waiting for a moderator</span></p>` : ""}
          <p>${esc(me.headline || "Add a headline so girls know what you're into.")}</p>${me.bio ? `<p class="muted">${esc(me.bio)}</p>` : ""}
          <div class="chips">${me.interests.map(i => `<span class="chip static">${esc(i)}</span>`).join("")}</div></div>
        <button class="btn ghost sm" id="edit-pf">Edit profile</button></section>
      <div class="badges">${badges()}</div>
      <div class="grid-2">
        <section class="panel"><h3>Volunteer hours</h3>
          <div class="hours"><b>${verified}</b><span>of 40 hours verified</span></div><div class="meter"><div style="width:${Math.min(100, verified / 40 * 100)}%"></div></div>
          <ul class="timeline">${me.hours.map(h => `<li><b>${h.hours} h, ${esc(h.org)}</b><small>${esc(h.date || "")} ${h.status === "verified" ? '<span class="tag ok">Verified by supervisor</span>' : '<span class="tag warn">Waiting for supervisor</span>'}</small></li>`).join("") || `<li class="muted">No hours yet.</li>`}</ul>
          <div class="row2"><button class="btn ghost sm" id="log-hours">${icon("plus", 16)} Log hours</button><button class="btn ghost sm" id="cert" ${verified ? "" : "disabled"}>Hours certificate</button></div>
          ${pending.length ? `<p class="muted small">Supervisors confirm hours in the GirlsConnect Organizer Portal. Unconfirmed hours never count.</p>` : ""}</section>
        <section class="panel"><h3>My events</h3>${me.rsvps.length ? `<ul class="timeline">${me.rsvps.map(e => { const c = me.checkins[e.id] || {}, b = me.buddies[e.id]; return `<li><b>${esc(e.title)}</b><small>${esc(e.org || "")}${e.when ? ", " + esc(e.when) : ""}${b ? `. Buddy: ${esc(b.name)} (${b.status === "requested" ? "request sent" : "going"})` : ""}</small>
            <div class="row-actions"><button class="btn ${c.here ? "ok" : "ghost"} sm" data-check="${e.id}:here">${c.here ? icon("check", 14) + " Checked in" : "I'm here"}</button><button class="btn ${c.home ? "ok" : "ghost"} sm" data-check="${e.id}:home">${c.home ? icon("check", 14) + " Home safe" : "Home safe"}</button><button class="link small" data-unrsvp="${e.id}">Remove</button></div></li>`; }).join("")}</ul>
            <p class="muted small">Check-ins are sent to ${esc(me.consent ? me.consent.signedBy : "your parent")}.</p>` : `<p class="muted">Nothing yet. Find something on the Opportunities page.</p><button class="btn ghost sm" data-go="opps">Find opportunities</button>`}</section>
      </div>
      <section class="panel"><h3>Account</h3><ul class="facts-list">
        <li>${icon("check", 18, "ok-ic")}<div><b>Verified student</b><small>${esc(me.school)}, student number ending ${esc(me.studentIdLast4 || "")}</small></div></li>
        <li>${icon("check", 18, "ok-ic")}<div><b>Parent approved</b><small>${me.consent ? `${esc(me.consent.signedBy)}, ${esc(me.consent.date)}` : ""}</small></div></li></ul></section>`;
  }
  function editAvatar() {
    modal(`<h3>Choose your picture</h3><p class="muted">Pick an illustration, or upload a photo. Photos are checked for safety first.</p>
      <div class="av-grid">${UI.AV.map((_, i) => `<button class="av-pick ${me.avatar.type === "preset" && me.avatar.value === i ? "on" : ""}" data-av="${i}" aria-label="Avatar ${i + 1}">${avatar({ type: "preset", value: i }, 64)}</button>`).join("")}</div>
      <p class="small"><b>Red panda pack</b></p><div class="av-grid">${[1, 2, 3, 4, 5].map(n => `<button class="av-pick ${me.avatar.value === "assets/avatars/panda" + n + ".png" ? "on" : ""}" data-panda="${n}" aria-label="Red panda ${n}">${avatar({ type: "photo", value: "assets/avatars/panda" + n + ".png" }, 64)}</button>`).join("")}</div>
      <label class="btn ghost">${icon("upload", 18)} Upload a photo<input type="file" id="av-file" accept="image/*" hidden></label>
      <div id="av-out"></div>`);
    $$("[data-panda]").forEach(b => b.onclick = () => { me.avatar = { type: "photo", value: "assets/avatars/panda" + b.dataset.panda + ".png" }; delete me.pendingAvatar; save(); closeModal(); render(); toast("Picture updated"); });
    $$("[data-av]").forEach(b => b.onclick = () => { me.avatar = { type: "preset", value: +b.dataset.av }; delete me.pendingAvatar; save(); closeModal(); render(); toast("Picture updated"); });
    $("#av-file").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const out = $("#av-out"); pipeline(out);
      const src = await API.resize(await API.fileToDataURL(f), 512, .85), el = await API.loadImage(src);
      const r = await API.moderate({ images: [src], dhashes: [API.dhash(el)], author: me.first, where: "profile photo" });
      pipeline(out, r.steps);
      if (r.decision === "allow") { me.avatar = { type: "photo", value: src }; delete me.pendingAvatar; save(); closeModal(); render(); toast("Picture updated"); }
      else if (r.decision === "review") { me.pendingAvatar = { value: src, reportId: r.report }; save(); out.insertAdjacentHTML("beforeend", `<div class="note warn">${icon("clock", 18)}<div>Your photo shows up after a moderator checks it. Your current picture stays until then.</div></div>`); render(); }
      else out.insertAdjacentHTML("beforeend", `<div class="note bad">${icon("shield", 18)}<div><b>This photo can't be used.</b> ${esc(r.reason)}</div></div>`);
    };
  }
  function editProfile() {
    const all = ["Skateboarding", "Gaming", "Volunteering", "Football", "Soccer", "Basketball", "Volleyball", "Coding", "Art", "Dance", "Music"];
    modal(`<h3>Edit profile</h3><form id="pf" class="form" novalidate>
      <label class="f"><span>Headline</span><input id="pf-h" maxlength="80" value="${esc(me.headline || "")}" placeholder="Grade 10. Skater. Future engineer."></label>
      <label class="f"><span>About you</span><textarea id="pf-b" rows="3" maxlength="300">${esc(me.bio || "")}</textarea></label>
      <label class="f"><span>City</span><input id="pf-c" value="${esc(me.city || "")}" placeholder="Waterloo, ON"><small>Only your city. Never your address.</small></label>
      <div class="f"><span>Interests</span><div class="chips">${all.map(i => `<button type="button" class="chip" aria-pressed="${me.interests.includes(i)}" data-i="${i}">${i}</button>`).join("")}</div></div>
      <div id="pf-out"></div><button class="btn primary">Save</button></form>`);
    $(".modal-card .chips").onclick = e => { const b = e.target.closest(".chip"); if (b) b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); };
    $("#pf").onsubmit = async e => {
      e.preventDefault();
      const h = $("#pf-h").value.trim(), b = $("#pf-b").value.trim(), c = $("#pf-c").value.trim(), ints = $$(".modal-card .chip[aria-pressed=true]").map(x => x.dataset.i);
      if (!ints.length) return toast("Pick at least one interest.");
      if (h || b) {
        const r = await API.moderate({ text: [h, b].filter(Boolean).join("\n"), author: me.first, where: "profile" });
        if (r.decision === "block") return $("#pf-out").innerHTML = `<div class="note bad">${icon("shield", 18)}<div>${esc(r.reason)}</div></div>`;
      }
      Object.assign(me, { headline: h, bio: b, city: c, interests: ints });
      ints.forEach(i => GM[i] && !me.joined.includes(GM[i]) && me.joined.push(GM[i]));
      save(); closeModal(); render(); toast("Profile saved");
    };
  }
  function logHours() {
    modal(`<h3>Log volunteer hours</h3><p class="muted">Your supervisor confirms them. Only confirmed hours count toward your 40.</p><form id="lh" class="form" novalidate>
      <label class="f"><span>Organization and role</span><input id="lh-o" placeholder="Food bank, sorting donations"></label>
      <div class="row2"><label class="f"><span>Date</span><input id="lh-d" type="date"></label><label class="f"><span>Hours</span><input id="lh-h" type="number" min="0.5" max="12" step="0.5" value="2"></label></div>
      <label class="f"><span>Supervisor's work email</span><input id="lh-s" type="email" placeholder="name@organization.org"></label>
      <button class="btn primary">Send to supervisor</button></form>`);
    $("#lh-d").valueAsDate = new Date();
    $("#lh").onsubmit = e => {
      e.preventDefault();
      const o = $("#lh-o").value.trim(), d = $("#lh-d").value, h = parseFloat($("#lh-h").value), s = $("#lh-s").value.trim();
      if (!o) return toast("Add the organization.");
      if (!(h > 0 && h <= 12)) return toast("Hours must be between 0.5 and 12.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return toast("Add your supervisor's email.");
      me.hours.unshift({ org: o, date: d, hours: h, supervisor: s, status: "waiting" }); save(); closeModal(); render(); toast("Sent to your supervisor");
    };
  }
  function certificate() {
    const v = me.hours.filter(h => h.status === "verified");
    modal(`<div class="cert" id="cert"><div class="cert-top"><img src="assets/logo.png" alt=""><div><b>GirlsConnect Hours Record</b><small>Community involvement, supervisor-verified</small></div></div>
      <h2>${esc(me.first)}</h2><p class="muted">${esc(me.school)}</p><div class="cert-big">${vHours()} <small>verified hours</small></div>
      <table class="table"><thead><tr><th>Organization</th><th>Date</th><th>Hours</th></tr></thead><tbody>${v.map(h => `<tr><td>${esc(h.org)}</td><td>${esc(h.date || "")}</td><td>${h.hours}</td></tr>`).join("")}</tbody></table>
      <p class="muted small">Bring this to your guidance office with your school's community involvement form.</p></div>
      <button class="btn primary" id="print">Print or save as PDF</button>`, "wide");
    $("#print").onclick = () => { try { window.print(); } catch (e) { toast("Printing isn't available in this preview."); } };
  }

  // ---------------- SAFETY
  function safety() {
    return `<div class="page-head"><h1>Safety</h1><p class="muted">How GirlsConnect keeps this space for girls only, and kind.</p></div>
      <section class="panel"><h3>Who can be here</h3><ul class="facts-list">
        <li>${icon("person", 18, "ok-ic")}<div><b>Verified students, 13 to 18</b><small>A WRDSB or WCDSB school email with a code, a photo of the school ID card and the student number.</small></div></li>
        <li>${icon("group", 18, "ok-ic")}<div><b>Verified parents</b><small>Government ID, barcode or MRZ check, tamper checks, then signed consent. No consent, no sign-in.</small></div></li>
        <li>${icon("comment", 18, "ok-ic")}<div><b>No private messages from strangers</b><small>Chat only happens inside squads you join.</small></div></li></ul></section>
      <section class="panel"><h3>Every post is checked in 4 steps</h3><ol class="how">
        <li><b>Hash check.</b> Files that were banned before are blocked instantly.</li>
        <li><b>Text check.</b> Hate, bullying, grooming, self-harm and personal info, including sneaky spellings.</li>
        <li><b>Image and video check.</b> Photos and video frames are scanned for nudity, violence and weapons.</li>
        <li><b>Together check.</b> The picture and the words are judged together.</li></ol>
        <label class="f"><span>Try it: type a message</span><textarea id="t-text" rows="2">ur so s t u p 1 d lol, text me 519-555-0134</textarea></label>
        <button class="btn primary sm" id="t-run">Check it</button><div id="t-out"></div></section>
      <section class="panel"><h3>If something feels wrong</h3><p>Tap <b>Report</b> on any post. A trained moderator reviews every report. If you're ever in danger, call 911.</p>
        <p>Need to talk to someone? Kids Help Phone is free and open 24/7: call <b>1-800-668-6868</b> or text <b>686868</b>.</p></section>`;
  }
  function about() {
    return `<div class="page-head"><h1>About GirlsConnect</h1><p class="muted">Built by Team TSH at HerHacks 2026.</p></div>
      <section class="panel"><h3>Why we built it</h3><p>One of us skateboards and could never find a girl group to practice with. The skatepark and game lobbies were always full of guys, and online games got toxic. Another one of us needed her 40 volunteer hours and couldn't find places where other girls her age were going.</p></section>
      <section class="panel"><h3>How it works</h3><ul class="facts-list">
        <li>${icon("shield", 18)}<div><b>Runs in the browser</b><small>No server. The app talks to Google Gemini directly with the key in config.js.</small></div></li>
        <li>${icon("star", 18)}<div><b>Google Gemini API</b><small>Reads parents' IDs, scores text and images, judges image and caption together, finds real opportunities with Google Search, and translates posts.</small></div></li>
        <li>${icon("link", 18)}<div><b>Nimble WebRouter</b><small>Optional extra web search for opportunities.</small></div></li>
        <li>${icon("eye", 18)}<div><b>In the browser</b><small>Photo quality checks, barcode reading (ZXing), image fingerprints, video frame extraction and the live selfie.</small></div></li></ul>
      <p class="muted small">AI tools used: Claude helped write code. Gemini and WebRouter power features in the app.</p></section>`;
  }

  // ---------------- settings, accessibility, tour
  function menu() {
    modal(`<h3>Settings</h3><div class="menu">
      <button data-act="key">${icon("star", 18)} Gemini key ${API.hasKey() ? "(connected)" : "(not set)"}</button><button data-act="a11y">${icon("eye", 18)} Accessibility</button><button data-act="tour">${icon("bloom", 18)} Replay the tour</button>
      <button data-act="about">${icon("story", 18)} About GirlsConnect</button><button data-act="del">${icon("x", 18)} Delete my account</button><button data-act="out">${icon("out", 18)} Sign out</button></div>`);
    $$("[data-act]").forEach(b => b.onclick = () => { closeModal(); ({ a11y, tour, key: keyBox, del: delAccount, about: () => go("about"), out: AUTH.signOut })[b.dataset.act](); });
  }
  function delAccount() {
    modal(`<h3>Delete your account?</h3><p>Your profile, posts, hours and events are deleted from this device. Your parent's dashboard will no longer show you. This can't be undone.</p>
      <div class="row2"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="del-yes">Delete</button></div>`);
    $("#del-yes").onclick = () => { AUTH.remove(me.id); closeModal(); toast("Account deleted"); AUTH.signOut(); };
  }
  function keyBox() {
    modal(`<h3>Gemini key</h3><p class="muted">Paste your key from aistudio.google.com/apikey. It's saved only in this browser. You can also put it in <code>config.js</code>.</p>
      <label class="f"><span>Key</span><input id="gk" type="password" placeholder="AQ...."></label><div id="gk-out"></div>
      <div class="row2"><button class="btn ghost" data-close>Close</button><button class="btn primary" id="gk-save">Save and test</button></div>`);
    $("#gk-save").onclick = async () => {
      const out = $("#gk-out"); API.setKey($("#gk").value); out.innerHTML = `<p class="muted small">Testing...</p>`;
      try { await API.testKey(); out.innerHTML = `<div class="note ok">${icon("check", 18)}<div>Gemini is connected.</div></div>`; }
      catch (e) { out.innerHTML = `<div class="note bad">${icon("info", 18)}<div>${esc(e.message)}</div></div>`; }
    };
  }
  function applyA11y() { const a = me.a11y || {}; ["big", "contrast", "calm", "readable"].forEach(k => document.body.classList.toggle("a11y-" + k, !!a[k])); }
  function a11y() {
    const a = me.a11y = me.a11y || {};
    const opt = (k, t, d) => `<label class="cb"><input type="checkbox" data-a="${k}" ${a[k] ? "checked" : ""}><span><b>${t}</b><br><small class="muted">${d}</small></span></label>`;
    modal(`<h3>Accessibility</h3><div class="form">${opt("big", "Bigger text", "Makes all text larger")}${opt("contrast", "High contrast", "Darker text and stronger outlines")}${opt("calm", "Reduce motion", "Turns off animations")}${opt("readable", "Easy-read font", "A clearer font that can help with dyslexia")}</div><button class="btn primary" data-close>Done</button>`);
    $$("[data-a]").forEach(c => c.onchange = () => { a[c.dataset.a] = c.checked; save(); applyA11y(); });
  }
  let step = 0;
  function tour() { step = 0; $("#tour").classList.remove("hidden"); $("#tour-mascot").innerHTML = bloom(); showStep(); }
  function showStep() {
    const s = D.tutorial[step], spot = $("#tour-spot"), box = $("#tour-box");
    $("#tour-text").textContent = s.text; $("#tour-step").textContent = `${step + 1} of ${D.tutorial.length}`;
    $("#tour-next").textContent = step === D.tutorial.length - 1 ? "Let's go" : "Next";
    const el = s.target && document.getElementById(s.target);
    if (el && el.offsetParent !== null) {
      const r = el.getBoundingClientRect();
      Object.assign(spot.style, { left: r.left - 4 + "px", top: r.top - 4 + "px", width: r.width + 8 + "px", height: r.height + 8 + "px" });
      const mobile = innerWidth < 760, w = Math.min(420, innerWidth - 24);
      Object.assign(box.style, mobile ? { left: "12px", top: Math.max(12, r.top - 220) + "px" } : { left: Math.min(r.right + 16, innerWidth - w - 12) + "px", top: Math.min(Math.max(12, r.top - 30), innerHeight - 220) + "px" });
    } else {
      Object.assign(spot.style, { left: innerWidth / 2 + "px", top: innerHeight / 2 + "px", width: "0px", height: "0px" });
      Object.assign(box.style, { left: Math.max(12, innerWidth / 2 - 210) + "px", top: innerHeight / 2 - 110 + "px" });
    }
  }
  $("#tour-next").onclick = () => { step++; if (step >= D.tutorial.length) $("#tour").classList.add("hidden"); else showStep(); };
  $("#tour-skip").onclick = () => $("#tour").classList.add("hidden");
  addEventListener("resize", () => { if (!$("#tour").classList.contains("hidden")) showStep(); });

  // ---------------- events
  function findPost(id) { return allPosts().find(p => String(p.id) === String(id)); }
  function bind() {
    $$("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
    $$("[data-tag]").forEach(b => b.onclick = () => { S.tag = b.dataset.tag || null; S.view = "feed"; render(); });
    $$("[data-gview]").forEach(b => b.onclick = () => { S.view = "feed"; $$("#app .nav").forEach(n => n.classList.toggle("on", n.dataset.view === "feed")); S.garden = b.dataset.gview; render(); });
    if ($("#back-feed")) $("#back-feed").onclick = () => { S.garden = null; render(); };
    $$("[data-join]").forEach(b => b.onclick = () => { const id = b.dataset.join; me.joined = me.joined.includes(id) ? me.joined.filter(x => x !== id) : [...me.joined, id]; save(); render(); });
    $$("[data-bloom]").forEach(b => b.onclick = () => { const id = b.dataset.bloom; S.bloomed.has(id) ? S.bloomed.delete(id) : S.bloomed.add(id); render(); });
    $$("[data-comments]").forEach(b => b.onclick = () => { const id = b.dataset.comments; S.open.has(id) ? S.open.delete(id) : S.open.add(id); render(); });
    $$("[data-cform]").forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const inp = $("input", f), text = inp.value.trim(); if (!text) return;
      const out = f.nextElementSibling; out.innerHTML = `<p class="muted small">Checking...</p>`;
      const r = await API.moderate({ text, author: me.first, where: "comment" });
      if (r.decision !== "allow") { out.innerHTML = `<div class="note bad small">${icon("shield", 16)}<div>${esc(r.reason || "This comment can't be posted.")}</div></div>`; return; }
      const p = findPost(f.dataset.cform); const target = p._acc ? (p._acc.posts.find(x => x.id === p.id)) : D.posts.find(x => x.id === p.id);
      target.comments.push({ byName: me.first, byAv: me.avatar, text }); if (p._acc) AUTH.update(p._acc); render(); toast("Comment posted");
    });
    $$("[data-translate]").forEach(b => b.onclick = () => {
      const p = findPost(b.dataset.translate), langs = ["French", "Spanish", "Punjabi", "Gujarati", "Hindi", "Arabic", "Mandarin Chinese", "Tagalog", "Ukrainian", "Somali", "Urdu", "Portuguese"];
      modal(`<h3>Translate this post</h3><label class="f"><span>Language</span><select id="tl">${langs.map(l => `<option>${l}</option>`).join("")}</select></label><div id="tl-out"></div><button class="btn primary" id="tl-go">Translate</button>`);
      $("#tl-go").onclick = async () => {
        const btn = $("#tl-go"); btn.disabled = true; btn.textContent = "Translating...";
        try { S.translations[p.id] = { lang: $("#tl").value, text: await API.translate(p.title + (p.body ? "\n" + p.body : ""), $("#tl").value) }; closeModal(); render(); }
        catch (e) { btn.disabled = false; btn.textContent = "Translate"; $("#tl-out").innerHTML = `<div class="note warn">${icon("info", 18)}<div>${esc(e.message)}</div></div>`; }
      };
    });
    $$("[data-report]").forEach(b => b.onclick = () => {
      const p = findPost(b.dataset.report);
      modal(`<h3>Report this post</h3><p class="muted">A trained moderator looks at every report. The author isn't told who reported it.</p><form id="rp" class="form" novalidate>
        <label class="f"><span>What's wrong?</span><select id="rp-r"><option>Bullying or mean comments</option><option>Hate or slurs</option><option>Sharing personal info</option><option>Someone seems to be an adult or not a student</option><option>Sexual or unsafe content</option><option>Something else</option></select></label>
        <label class="f"><span>Anything else? (optional)</span><textarea id="rp-d" rows="2"></textarea></label><button class="btn primary">Send report</button></form>`);
      $("#rp").onsubmit = async e => { e.preventDefault(); await API.report({ reason: $("#rp-r").value, details: $("#rp-d").value.trim(), author: authorOf(p).name, where: garden(p.garden).name, text: p.title + (p.body ? "\n" + p.body : ""), reporter: me.first, post_id: String(p.id) }); closeModal(); toast("Report sent to the moderators"); };
    });
    const warnBad = () => { const t = ($("#c-title").value + " " + $("#c-body").value).trim(); const r = t ? API.localText(t) : { result: "pass" };
      $("#c-post").disabled = r.result === "block"; $("#c-check").innerHTML = r.result === "block" ? `<div class="note bad">${icon("shield", 18)}<div><b>Blocked.</b> ${esc(r.reason)}</div></div>` : ""; };
    if ($("#c-title")) { $("#c-title").oninput = warnBad; $("#c-body").oninput = warnBad; }
    if ($("#c-photo")) { $("#c-photo").onchange = e => { const f = e.target.files[0]; if (f) addMedia(f, "photo"); e.target.value = ""; }; $("#c-video").onchange = e => { const f = e.target.files[0]; if (f) addMedia(f, "video"); e.target.value = ""; }; $("#c-post").onclick = publish; }
    if ($("#opp-form")) $("#opp-form").onsubmit = e => { e.preventDefault(); if (API.ai()) findOpps($("#opp-city").value.trim() || "Waterloo, ON"); };
    $$("[data-interest]").forEach(b => b.onclick = () => { const [l, i] = b.dataset.interest.split(":"); const x = l === "local" ? D.localOpps[+i] : S.opp.data.items[+i]; if (me.rsvps.some(r => r.url === x.url)) return go("profile"); goingTo(x); });
    $$("[data-squad]").forEach(b => b.onclick = () => { const id = b.dataset.squad; me.squads = me.squads.includes(id) ? me.squads.filter(x => x !== id) : [...me.squads, id]; save(); render(); });
    if ($("#new-squad")) $("#new-squad").onclick = () => {
      modal(`<h3>Start a squad</h3><form id="ns" class="form" novalidate><label class="f"><span>Name</span><input id="ns-n" maxlength="40"></label>
        <label class="f"><span>Group</span><select id="ns-g">${D.gardens.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select></label>
        <label class="f"><span>What's it about?</span><input id="ns-v" maxlength="100"></label><div id="ns-out"></div><button class="btn primary">Create</button></form>`);
      $("#ns").onsubmit = async e => {
        e.preventDefault(); const n = $("#ns-n").value.trim(), v = $("#ns-v").value.trim(); if (!n) return toast("Give it a name.");
        const r = await API.moderate({ text: n + "\n" + v, author: me.first, where: "squad name" });
        if (r.decision === "block") return $("#ns-out").innerHTML = `<div class="note bad">${icon("shield", 18)}<div>${esc(r.reason)}</div></div>`;
        const s = { id: "s" + Date.now(), name: n, garden: $("#ns-g").value, members: 0, max: 12, level: "Everyone", vibe: v || "New squad, come say hi.", tags: [$("#ns-g").value] };
        D.squads.unshift(s); me.squads.push(s.id); save(); closeModal(); render(); toast("Squad created");
      };
    };
    if ($("#edit-av")) { $("#edit-av").onclick = editAvatar; $("#edit-pf").onclick = editProfile; $("#log-hours").onclick = logHours; $("#cert").onclick = certificate; }
    $$("[data-check]").forEach(b => b.onclick = () => {
      const [id, k] = b.dataset.check.split(":"); me.checkins[id] = me.checkins[id] || {};
      if (me.checkins[id][k]) return; me.checkins[id][k] = new Date().toISOString(); save(); render();
      toast(me.consent && me.consent.alerts ? `${me.consent.signedBy} was notified` : "Checked in");
    });
    $$("[data-unrsvp]").forEach(b => b.onclick = () => { me.rsvps = me.rsvps.filter(r => r.id !== b.dataset.unrsvp); delete me.checkins[b.dataset.unrsvp]; delete me.buddies[b.dataset.unrsvp]; save(); render(); });
    if ($("#t-run")) $("#t-run").onclick = async () => { const out = $("#t-out"); pipeline(out); const r = await API.moderate({ text: $("#t-text").value, author: me.first, where: "safety page test", test: true }); pipeline(out, r.steps); out.insertAdjacentHTML("beforeend", `<p class="small"><b>Result:</b> ${resultTag(r.decision)} ${esc(r.reason || "")}</p>`); };
  }
  return { start };
})();
