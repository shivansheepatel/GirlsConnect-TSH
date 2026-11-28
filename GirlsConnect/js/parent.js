// GirlsConnect parent dashboard: what a verified parent sees.
// Parents see safety information (verification, consent, check-ins, events), not their teen's private posts.
const PARENT = (() => {
  const { $, $$, esc, icon, avatar, toast, fmtTime } = UI;
  let me = null, kidIdx = 0;
  const STATUS = { approved: ["ok", "Verified"], manual_review: ["warn", "Moderator reviewing your ID"], pending: ["warn", "Verification in progress"], rejected: ["bad", "Verification failed"], not_started: ["warn", "Not started"], withdrawn: ["bad", "Paused by you"] };

  async function start(acc) {
    me = acc; kidIdx = 0;
    for (const id of me.children) { const k = AUTH.byId(id); if (k) await AUTH.refreshStatus(k); }
    render();
  }

  function render() {
    const kids = me.children.map(AUTH.byId).filter(Boolean);
    const kid = kids[kidIdx];
    const ver = kid ? (kid.parentStatus === "withdrawn" ? "approved" : kid.parentStatus) : (me.verification || {}).status;
    const [vc, vt] = STATUS[ver] || ["warn", ver || "Unknown"];
    $("#parent").innerHTML = `
      <header class="bar"><div class="bar-brand"><img src="assets/logo.png" alt="">GirlsConnect <span class="bar-role">Parent</span></div>
        <div class="bar-right"><span class="muted">${esc(me.name)}</span><button class="btn ghost sm" id="p-out">${icon("out", 16)} Sign out</button></div></header>
      <main class="dash">
        <h1 class="dash-title">Hi ${esc(me.name.split(" ")[0])}</h1>
        ${kids.length > 1 ? `<div class="tabs">${kids.map((k, i) => `<button class="tab ${i === kidIdx ? "on" : ""}" data-kid="${i}">${esc(k.first)}</button>`).join("")}</div>` : ""}
        ${!kid ? `<div class="empty">${icon("person", 32)}<p>No student is linked to your account yet.</p></div>` : `
        <section class="panel">
          <div class="kid-head">${avatar(kid.avatar, 56, kid.first)}<div><h2>${esc(kid.first)}</h2><p class="muted">${esc(kid.school)}</p></div>
            <div class="kid-actions">${kid.parentStatus === "withdrawn"
              ? `<button class="btn primary" id="resume">Turn account back on</button>`
              : `<button class="btn ghost" id="pause">Pause ${esc(kid.first)}'s account</button>`}</div></div>
          <ul class="facts-list">
            <li>${icon("check", 18, "ok-ic")}<div><b>Student ID verified</b><small>${esc(kid.board ? kid.board + " school email, " : "")}school ID card photo, student number ending ${esc(kid.studentIdLast4 || "")}</small></div></li>
            <li>${icon(vc === "ok" ? "check" : "info", 18, vc + "-ic")}<div><b>Your identity: ${esc(vt)}</b><small>${ver === "manual_review" ? "A trained moderator is double-checking your ID." : ver === "rejected" ? esc(((me.verification || {}).reasons || []).join(", ") || "See the reasons in your verification results.") : ver === "approved" ? "Government ID confirmed." : "Finish verification to let her sign in."}</small></div></li>
            <li>${icon(kid.consent ? "check" : "info", 18, kid.consent ? "ok-ic" : "warn-ic")}<div><b>${kid.consent ? "Consent signed" : "Consent not signed yet"}</b><small>${kid.consent ? `by ${esc(kid.consent.signedBy)} on ${esc(kid.consent.date)}` : ""}</small></div></li>
            <li>${icon(kid.parentStatus === "approved" && kid.consent ? "check" : "info", 18, kid.parentStatus === "approved" && kid.consent ? "ok-ic" : "warn-ic")}<div><b>${kid.parentStatus === "withdrawn" ? "Account paused" : kid.parentStatus === "approved" && kid.consent ? "She can sign in" : "She can't sign in yet"}</b></div></li>
          </ul>
          <div class="row-actions"><button class="link" id="refresh">${icon("clock", 16)} Check verification status again</button><button class="link" id="withdraw">${icon("x", 16)} Withdraw consent and delete ${esc(kid.first)}'s account</button></div>
        </section>
        <div class="grid-2">
          <section class="panel"><h3>${icon("bell", 18)} Safety Check-Ins</h3>${checkins(kid)}</section>
          <section class="panel"><h3>${icon("calendar", 18)} Events she's going to</h3>${events(kid)}</section>
        </div>
        <section class="panel"><h3>${icon("star", 18)} Activity summary</h3>
          <div class="stats"><div><b>${(kid.posts || []).length}</b><span>posts</span></div><div><b>${(kid.squads || []).length}</b><span>squads</span></div>
          <div><b>${(kid.hours || []).filter(h => h.status === "verified").reduce((a, h) => a + h.hours, 0)}</b><span>verified volunteer hours</span></div>
          <div><b>${(kid.hours || []).filter(h => h.status !== "verified").reduce((a, h) => a + h.hours, 0)}</b><span>hours waiting for a supervisor</span></div></div>
          <p class="muted small">You see safety and activity info, not her private posts. If a moderator ever finds a safety risk involving her, you'll get an alert here and by email.</p></section>
        <section class="panel"><h3>${icon("settings", 18)} Alerts</h3>
          <label class="switch"><input type="checkbox" id="alerts" ${me.alerts ? "checked" : ""}><span></span> Email me when she checks in at an event and when she gets home</label></section>`}
      </main>`;
    $("#p-out").onclick = AUTH.signOut;
    $$("[data-kid]").forEach(b => b.onclick = () => { kidIdx = +b.dataset.kid; render(); });
    if (!kid) return;
    if ($("#pause")) $("#pause").onclick = () => {
      UI.modal(`<h3>Pause ${esc(kid.first)}'s account?</h3><p>She won't be able to sign in until you turn it back on. Nothing is deleted.</p><div class="row2"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="yes">Pause account</button></div>`);
      $("#yes").onclick = () => { kid.prevStatus = kid.parentStatus; kid.parentStatus = "withdrawn"; AUTH.update(kid); UI.closeModal(); toast(`${kid.first}'s account is paused`); render(); };
    };
    if ($("#resume")) $("#resume").onclick = () => { kid.parentStatus = kid.prevStatus || "approved"; AUTH.update(kid); toast(`${kid.first}'s account is back on`); render(); };
    $("#withdraw").onclick = () => {
      UI.modal(`<h3>Withdraw consent?</h3><p>${esc(kid.first)}'s account and everything in it is deleted from this device. This can't be undone.</p><div class="row2"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="wd-yes">Withdraw and delete</button></div>`);
      $("#wd-yes").onclick = () => { AUTH.remove(kid.id); me = AUTH.byId(me.id) || me; UI.closeModal(); toast("Consent withdrawn. Her account was deleted."); kidIdx = 0; render(); };
    };
    $("#refresh").onclick = async () => { await AUTH.refreshStatus(kid); toast("Status updated"); render(); };
    $("#alerts").onchange = e => { me.alerts = e.target.checked; AUTH.update(me); toast(me.alerts ? "Alerts on" : "Alerts off"); };
  }

  function checkins(kid) {
    const list = Object.entries(kid.checkins || {}).flatMap(([oid, c]) => {
      const ev = (kid.rsvps || []).find(r => r.id === oid); const t = ev ? ev.title : "an event";
      return [c.here && { at: c.here, text: `Arrived at ${t}` }, c.home && { at: c.home, text: `Got home safe from ${t}` }].filter(Boolean);
    }).sort((a, b) => b.at.localeCompare(a.at));
    return list.length ? `<ul class="timeline">${list.map(i => `<li><b>${esc(i.text)}</b><small>${fmtTime(i.at)}</small></li>`).join("")}</ul>`
      : `<p class="muted">No check-ins yet. When she taps "I'm here" or "Home safe" at an event, it shows up here.</p>`;
  }
  function events(kid) {
    const list = kid.rsvps || [];
    return list.length ? `<ul class="timeline">${list.map(e => `<li><b>${esc(e.title)}</b><small>${esc(e.org || "")}${e.when ? ", " + esc(e.when) : ""}${kid.buddies && kid.buddies[e.id] ? `. Going with ${esc(kid.buddies[e.id].name)}` : ""}</small>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">See the listing</a>` : ""}</li>`).join("")}</ul>`
      : `<p class="muted">She hasn't signed up for any events yet.</p>`;
  }
  return { start };
})();
