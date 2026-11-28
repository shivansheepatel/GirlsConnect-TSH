// GirlsConnect moderator dashboard: reports queue, ID manual reviews, audit log, banned-media fingerprints.
const MOD = (() => {
  const { $, $$, esc, icon, toast, fmtTime, resultTag } = UI;
  let data = { reports: [], reviews: [], audit: [], blocklist: 0 }, tab = "reports", filter = "open";

  async function start() { await load(); render(); }
  async function load() {
    try { data = await API.modData(); } catch (e) { toast("Couldn't load the queue: " + e.message); }
  }

  function render() {
    const open = data.reports.filter(r => r.status === "open");
    $("#mod").innerHTML = `
      <header class="bar"><div class="bar-brand"><img src="assets/logo.png" alt="">GirlsConnect <span class="bar-role mod">Moderator</span></div>
        <div class="bar-right"><button class="btn ghost sm" id="m-refresh">${icon("clock", 16)} Refresh</button><button class="btn ghost sm" id="m-out">${icon("out", 16)} Sign out</button></div></header>
      <main class="dash wide">
        ${false ? `<div class="note warn">${icon("info", 18)}<div><b>Local mode.</b> The server isn't running, so you only see reports made on this device. ID reviews and the audit log need <code>python server.py</code>.</div></div>` : ""}
        <div class="stats big">
          <div><b>${open.length}</b><span>open reports</span></div><div><b>${data.reviews.length}</b><span>IDs waiting for review</span></div>
          <div><b>${data.reports.filter(r => r.source === "auto").length}</b><span>auto-flagged posts</span></div><div><b>${data.blocklist}</b><span>banned media fingerprints</span></div></div>
        <div class="tabs">${[["reports", "Reports", open.length], ["reviews", "ID reviews", data.reviews.length], ["audit", "Audit log", data.audit.length], ["how", "How moderation works", ""]]
          .map(([k, l, n]) => `<button class="tab ${tab === k ? "on" : ""}" data-tab="${k}">${l}${n !== "" ? ` <span class="count">${n}</span>` : ""}</button>`).join("")}</div>
        <div id="m-body">${{ reports: reports, reviews: reviews, audit: audit, how: how }[tab]()}</div>
      </main>`;
    $("#m-out").onclick = AUTH.signOut;
    $("#m-refresh").onclick = async () => { await load(); render(); toast("Queue refreshed"); };
    $$("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    bind();
  }

  function reports() {
    const list = data.reports.filter(r => filter === "open" ? r.status === "open" : r.status !== "open");
    return `<div class="seg"><button class="${filter === "open" ? "on" : ""}" data-f="open">Open</button><button class="${filter === "done" ? "on" : ""}" data-f="done">Handled</button></div>
      ${list.length ? list.map(r => `<article class="panel report">
        <div class="rep-head"><span class="tag ${r.source === "auto" ? "warn" : ""}">${r.source === "auto" ? "Auto-flagged" : "User report"}</span>${r.decision ? resultTag(r.decision) : ""}
          <span class="muted small">${fmtTime(r.created)}${r.author ? `, by ${esc(r.author)}` : ""}${r.where ? `, in ${esc(r.where)}` : ""}</span>${r.status !== "open" ? `<span class="tag">${esc(r.status)}</span>` : ""}</div>
        <p class="rep-reason"><b>${esc(r.reason || "Reported")}</b>${r.details ? `: ${esc(r.details)}` : ""}</p>
        ${r.text ? `<blockquote>${esc(r.text)}</blockquote>` : ""}
        ${r.has_preview || r.preview ? `<button class="link" data-preview="${r.id}">${icon("eye", 16)} View flagged media</button><div class="rep-media" id="pv-${r.id}"></div>` : ""}
        ${r.steps ? `<details class="sec"><summary>Moderation pipeline</summary><ul class="checklist">${r.steps.map(s => `<li>${resultTag(s.result)}<div><b>${esc(s.step)}</b><small>${esc(s.detail || "")}</small></div></li>`).join("")}</ul></details>` : ""}
        ${r.status === "open" ? `<div class="actions">
          ${r.source === "auto" && r.decision === "review" ? `<button class="btn primary sm" data-act="approve" data-id="${r.id}">${icon("check", 16)} Approve post</button>` : ""}
          <button class="btn danger sm" data-act="remove" data-id="${r.id}">Remove content</button>
          <button class="btn ghost sm" data-act="warn" data-id="${r.id}">Warn author</button>
          <button class="btn ghost sm" data-act="ban" data-id="${r.id}">Ban author</button>
          ${(r.hashes && r.hashes.length) || r.preview ? `<button class="btn ghost sm" data-act="blocklist" data-id="${r.id}">Ban this image everywhere</button>` : ""}
          <button class="btn ghost sm" data-act="dismiss" data-id="${r.id}">Dismiss</button></div>` : ""}
      </article>`).join("") : `<div class="empty">${icon("check", 32)}<p>${filter === "open" ? "No open reports. Nice." : "Nothing handled yet."}</p></div>`}`;
  }

  function reviews() {
    if (data.local) return `<div class="empty">${icon("shield", 32)}<p>ID reviews come from the server. Start <code>python server.py</code>.</p></div>`;
    return data.reviews.length ? data.reviews.map(v => `<article class="panel report">
      <div class="rep-head"><span class="tag warn">Manual review</span><span class="muted small">${fmtTime(v.created)}, parent of ${esc(v.student)}, ${esc(v.document || "")}</span><b class="conf">${v.confidence ?? "-"} / 100</b></div>
      <p><b>Waiting on:</b> ${esc((v.reasons || []).join(", "))}</p>
      <button class="btn primary sm" data-review="${v.id}">Open review</button></article>`).join("")
      : `<div class="empty">${icon("check", 32)}<p>No IDs waiting for review.</p></div>`;
  }

  function audit() {
    if (data.local) return `<div class="empty">${icon("story", 32)}<p>The audit log is kept on the server.</p></div>`;
    return data.audit.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>Check</th><th>Engine</th><th>Result</th><th>Score</th><th>Why</th><th>Decided by</th></tr></thead><tbody>
      ${data.audit.map((a, i) => `<tr><td>${fmtTime(a.created)}</td><td>${a.kind === "student_card" ? "Student card" : "Parent ID"}<br><small class="muted">${esc(a.student || "")}${a.id_last4 ? ", ID " + esc(a.id_last4) : ""}</small></td>
        <td>${esc(a.engine || "")}</td><td>${resultTag(a.status)}</td><td>${a.confidence ?? ""}</td>
        <td>${esc((a.reasons || []).join(", ")) || "All checks passed"}${(a.checks || []).length ? `<br><button class="link small" data-audit="${i}">Show ${a.checks.length} checks</button>` : ""}</td><td>${esc(a.decided_by || "")}</td></tr>`).join("")}
      </tbody></table></div><p class="muted small">No ID images or full ID numbers are stored in this log. Only results, reasons and the last 4 digits.</p>`
      : `<div class="empty">${icon("story", 32)}<p>No verifications yet.</p></div>`;
  }

  function how() {
    return `<section class="panel"><h3>Every post, comment, photo and video goes through 4 steps</h3>
      <ol class="how"><li><b>Hash check.</b> Each file's fingerprint (SHA-256 plus a perceptual hash, so resized copies still match) is compared with media that was already banned. A match is blocked before it's ever shown.</li>
      <li><b>Text and context.</b> On-device rules catch personal info and known slurs, including sneaky spellings like "s t u p 1 d". Then Gemini scores hate, harassment, sexual content, grooming, self-harm, violence and personal info.</li>
      <li><b>Image and frame scan.</b> Gemini vision checks photos and 3 frames from every video for nudity, graphic violence, weapons, drugs, self-harm, hate symbols and personal info.</li>
      <li><b>Image and caption together.</b> Gemini looks at the picture and the words at the same time, so a harmless photo with a cruel caption is still caught.</li></ol>
      <p class="muted">Score 2 or 3 in any category blocks the post. A score of 1 in grooming, self-harm, hate, nudity or weapons sends it here for a human to decide. Everything flagged lands in Reports with the full pipeline result.</p></section>`;
  }

  function bind() {
    $$("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; render(); });
    $$("[data-preview]").forEach(b => b.onclick = async () => {
      const r = data.reports.find(x => x.id === b.dataset.preview), box = $("#pv-" + r.id);
      let src = r.preview;
      if (!src) { try { src = (await API.modMedia(r.id)).preview; } catch (e) {} }
      box.innerHTML = src ? `<img src="${esc(src)}" alt="Flagged media">` : `<p class="muted small">The preview was deleted (previews last 24 hours).</p>`;
      b.remove();
    });
    $$("[data-act]").forEach(b => b.onclick = async () => {
      const r = data.reports.find(x => x.id === b.dataset.id), act = b.dataset.act;
      try {
        if (act === "blocklist") {
          let h = (r.hashes || [])[0];
          if (!h && r.preview) { const im = await API.loadImage(r.preview); h = { sha256: await API.sha256(r.preview), dhash: API.dhash(im) }; }
          await API.modAction({ kind: "blocklist", sha256: h.sha256, dhash: h.dhash, label: (r.reason || "banned") + " (" + r.id + ")" });
          await API.modAction({ kind: "report", id: r.id, action: "remove" });
          applyToPosts(r.id, "remove");
          toast("Banned. Any future upload of this image is blocked at step 1.");
        } else {
          await API.modAction({ kind: "report", id: r.id, action: act === "approve" ? "dismiss" : act });
          applyToPosts(r.id, act);
          toast({ approve: "Post approved and now visible", remove: "Content removed", warn: "Author warned", ban: "Author banned", dismiss: "Report dismissed" }[act]);
        }
        await load(); render();
      } catch (e) { toast(e.message); }
    });
    $$("[data-review]").forEach(b => b.onclick = () => openReview(data.reviews.find(v => v.id === b.dataset.review)));
    $$("[data-audit]").forEach(b => b.onclick = () => {
      const a = data.audit[+b.dataset.audit];
      UI.modal(`<h3>${a.kind === "student_card" ? "Student card" : "Parent ID"} check</h3><p class="muted">${fmtTime(a.created)}, ${esc(a.engine || "")}</p>
        <ul class="checklist">${a.checks.map(c => `<li>${resultTag(c.result)}<div><b>${esc(c.section ? c.section + ": " : "")}${esc(c.name)}</b><small>${esc(c.detail || "")}</small></div></li>`).join("")}</ul>`, "wide");
    });
  }

  // When a moderator acts on an auto-flagged post, update the post on the student's side (same device in this prototype).
  function applyToPosts(reportId, act) {
    const ok = act === "approve" || act === "dismiss";
    AUTH.all().forEach(acc => {
      (acc.posts || []).forEach(p => { if (p.reportId === reportId) { p.status = ok ? "live" : "removed"; AUTH.update(acc); } });
      if (acc.pendingAvatar && acc.pendingAvatar.reportId === reportId) { if (ok) acc.avatar = { type: "photo", value: acc.pendingAvatar.value }; delete acc.pendingAvatar; AUTH.update(acc); }
    });
  }

  async function openReview(v) {
    UI.modal(`<h3>ID review: parent of ${esc(v.student)}</h3><p class="muted">Check the ID photo and the reasons it was flagged. Approve only if it looks like a real, valid ID.</p>
      <div class="compare"><figure><div class="ph" id="rv-id">Loading...</div><figcaption>ID photo</figcaption></figure></div>
      <details class="sec"><summary>Automatic checks (${v.confidence ?? "-"} / 100)</summary><ul class="checklist">${(v.checks || []).map(c => `<li>${resultTag(c.result)}<div><b>${esc(c.section)}: ${esc(c.name)}</b><small>${esc(c.detail || "")}</small></div></li>`).join("")}</ul></details>
      <label class="f"><span>Note for the audit log</span><input id="rv-note" placeholder="Optional"></label>
      <div class="row2"><button class="btn danger" id="rv-no">Reject</button><button class="btn primary" id="rv-yes">Approve</button></div>
      <p class="muted small">The image is deleted the moment you decide.</p>`, "wide");
    try {
      const m = await API.modMedia(v.id);
      $("#rv-id").innerHTML = m.id_front ? `<img src="${esc(m.id_front)}" alt="ID front">` : "Deleted";

    } catch (e) { $("#rv-id").textContent = "Couldn't load"; }
    const decide = async action => {
      try { await API.modAction({ kind: "review", id: v.id, action, note: $("#rv-note").value.trim() }); UI.closeModal(); toast(action === "approve" ? "Approved. The student can sign in now." : "Rejected."); await load(); render(); }
      catch (e) { toast(e.message); }
    };
    $("#rv-yes").onclick = () => decide("approve");
    $("#rv-no").onclick = () => decide("reject");
  }
  return { start };
})();
