// GirlsConnect: sign in, student sign-up, parent identity verification and consent.
// Accounts are kept in this browser (prototype). ID photos go only to Google Gemini for the check.
const AUTH = (() => {
  const { $, $$, esc, icon } = UI;
  const SCHOOLS = window.GC_SCHOOLS, BOARDS = window.GC_BOARDS;
  const label = sc => `${sc.name}, ${sc.city} (${sc.board})`;
  const findSchool = v => SCHOOLS.find(sc => label(sc).toLowerCase() === v.trim().toLowerCase() || sc.name.toLowerCase() === v.trim().toLowerCase());
  const INTERESTS = ["Skateboarding", "Gaming", "Volunteering", "Football", "Soccer", "Basketball", "Volleyball", "Coding", "Art", "Dance", "Music"];
  const MOD_EMAIL = "mod@girlsconnect.example";
  const DEMO = {
    student: { email: "maya@students.riverside.example", password: "bloom123" },
    parent: { email: "priya.patel@example.com", password: "bloom123" },
    moderator: { email: MOD_EMAIL, password: "bloom123" }
  };

  // ---------------- accounts
  let accounts = [];
  try { accounts = JSON.parse(localStorage.getItem("gc_accounts_v3") || "[]"); } catch (e) {}
  const save = () => { try { localStorage.setItem("gc_accounts_v3", JSON.stringify(accounts)); } catch (e) {} };
  async function hash(pw) {
    try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gc-v2:" + pw)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
    catch (e) { let h = 0; for (const c of "gc-v2:" + pw) h = (h * 31 + c.charCodeAt(0)) | 0; return "weak" + h; }
  }
  const seeded = (async () => {
    if (accounts.some(a => a.email === DEMO.student.email)) return;
    const pw = await hash("bloom123");
    accounts.push({
      role: "student", id: "stu_maya", first: "Maya", email: DEMO.student.email, pw, school: "Waterloo Collegiate Institute", board: "WRDSB", birth: "2011-03-14", city: "Waterloo, ON",
      studentVerified: true, studentIdLast4: "1187", parentId: "par_priya", parentName: "Priya Patel", parentContact: DEMO.parent.email,
      parentStatus: "approved", consent: { signedBy: "Priya Patel", date: "2026-11-28", alerts: true },
      avatar: { type: "photo", value: "assets/avatars/panda5.png" }, headline: "Grade 10. Skateboarder. Future engineer.", bio: "Learning kickflips and looking for a Saturday skate crew.",
      interests: ["Skateboarding", "Gaming", "Volunteering", "Coding"], joined: ["skate", "gaming", "volunteer", "sports"],
      hours: [{ org: "Riverside Public Library, Reading Buddies", hours: 12, status: "verified", date: "2026-10-30" }, { org: "Green Streets park clean-up", hours: 6, status: "verified", date: "2026-08-15" }],
      rsvps: [], buddies: {}, checkins: {}, squads: [], posts: []
    });
    accounts.push({ role: "parent", id: "par_priya", name: "Priya Patel", email: DEMO.parent.email, pw, children: ["stu_maya"], verification: { status: "approved", engine: "demo account" }, alerts: true });
    save();
  })();
  const byEmail = e => accounts.find(a => a.email === e.trim().toLowerCase());
  const byId = id => accounts.find(a => a.id === id);
  function update(acc) { const i = accounts.findIndex(a => a.id === acc.id); if (i >= 0) accounts[i] = acc; else accounts.push(acc); save(); }

  // ---------------- screen helpers
  let root, draft = {}, cam = null;
  const SSTEPS = ["About you", "Student ID", "Parent"];
  const PSTEPS = ["Document", "Front", "Back", "Results", "Consent"];
  const stepper = (steps, i) => `<ol class="stepper" aria-label="Step ${i + 1} of ${steps.length}">${steps.map((s, k) => `<li class="${k < i ? "done" : k === i ? "now" : ""}"><span>${k < i ? icon("check", 14) : k + 1}</span>${s}</li>`).join("")}</ol>`;
  const head = (title, sub) => `<h2 class="auth-title">${title}</h2>${sub ? `<p class="auth-sub">${sub}</p>` : ""}`;
  const field = (id, label, attrs = "", hint = "") => `<label class="f"><span>${label}</span><input id="${id}" ${attrs}>${hint ? `<small>${hint}</small>` : ""}</label>`;
  const who = () => `<div class="who">${icon("group", 18)} Parent or guardian</div>`;
  function show(html, wide = false) {
    stopCam(); sidePanel(false);
    root.className = "auth-card" + (wide ? " wide" : "");
    root.innerHTML = html + `<p class="auth-err" id="auth-err" role="alert" hidden></p>`;
    const f = root.querySelector("input:not([type=file]):not([type=checkbox]),select"); if (f) f.focus();
    window.scrollTo(0, 0);
  }
  function err(msg) { const e = $("#auth-err"); if (e) { e.textContent = msg || ""; e.hidden = !msg; } return false; }
  const age = d => { const b = new Date(d + "T00:00"), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
  const okEmail = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
  function busy(btn, on, label) { if (!btn) return; if (!btn.dataset.label) btn.dataset.label = btn.textContent; btn.disabled = on; btn.textContent = on ? label : btn.dataset.label; }
  const offlineNote = what => `<div class="note warn">${icon("info", 18)}<div><b>${what} needs a Gemini key.</b> Paste your key in <code>config.js</code>, save, and reload this page.</div></div>`;
  const checkList = checks => `<ul class="checklist">${checks.map(c => `<li>${UI.resultTag(c.result)}<div><b>${esc(c.name)}</b>${c.detail ? `<small>${esc(c.detail)}</small>` : ""}</div></li>`).join("")}</ul>`;

  // ---------------- camera
  async function startCam(box, facing, onTick) {
    stopCam();
    const v = document.createElement("video"); v.autoplay = true; v.playsInline = true; v.muted = true;
    if (facing === "user") v.classList.add("mirror");
    box.prepend(v);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      v.srcObject = stream; await v.play();
      const timer = onTick ? setInterval(() => { if (v.videoWidth) onTick(v); }, 600) : null;
      cam = { v, stream, timer };
      return v;
    } catch (e) { v.remove(); throw e; }
  }
  function stopCam() { if (cam) { clearInterval(cam.timer); cam.stream.getTracks().forEach(t => t.stop()); cam.v.remove(); cam = null; } }
  function snap(v, mirror = false) {
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext("2d"); if (mirror) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(v, 0, 0);
    return c.toDataURL("image/jpeg", .92);
  }
  // ID / card capture: live camera with a real-time quality meter, or an upload. onResult(dataUrl, quality)
  function captureBlock(id, label) {
    return `<div class="capture" id="${id}">
      <div class="cap-view"><div class="cap-frame"></div><img alt="" hidden><p class="cap-msg">${label}</p></div>
      <div class="cap-meter" aria-live="polite"></div>
      <div class="row2"><button type="button" class="btn ghost" data-cam>${icon("camera", 18)} Use camera</button>
      <label class="btn ghost">${icon("upload", 18)} Upload photo<input type="file" accept="image/*" hidden></label></div>
      <button type="button" class="btn primary" data-snap hidden>Take photo</button></div>`;
  }
  function wireCapture(box, kind, onResult) {
    const img = $("img", box), msg = $(".cap-msg", box), meter = $(".cap-meter", box), snapBtn = $("[data-snap]", box);
    const showQ = q => { meter.innerHTML = q.ok ? `<span class="tag ok">Good photo</span> <small>sharpness ${q.sharpness}, light ${q.brightness}, glare ${q.glare}%</small>` : q.problems.map(p => `<span class="tag bad">${esc(p)}</span>`).join(" "); };
    async function use(dataUrl) {
      stopCam(); snapBtn.hidden = true;
      const src = await API.resize(dataUrl, 2000, .92), el = await API.loadImage(src);
      img.src = src; img.hidden = false; msg.textContent = "";
      const q = API.quality(el, kind); showQ(q); onResult(src, q);
    }
    $("input[type=file]", box).onchange = async e => { const f = e.target.files[0]; if (f) use(await API.fileToDataURL(f)); e.target.value = ""; };
    $("[data-cam]", box).onclick = async () => {
      img.hidden = true; msg.textContent = "Starting camera...";
      try {
        const v = await startCam($(".cap-view", box), "environment", vv => showQ(API.quality(vv, kind)));
        msg.textContent = "Fill the frame with the card. Avoid glare."; snapBtn.hidden = false;
        snapBtn.onclick = () => use(snap(v));
      } catch (e) { msg.textContent = "Camera not available here. Upload a photo instead."; }
    };
  }

  // ================= screens =================
  function welcome() {
    show(`<img class="welcome-banner" src="assets/banner.jpg" alt="GirlsConnect banner by Team TSH">
      <img class="auth-logo" src="assets/logo.png" alt="GirlsConnect logo">
      <h1 class="brand">GirlsConnect</h1>
      <p class="tagline">Find girls who love what you love, and never show up alone.</p>
      <p class="auth-sub">For students aged 13 to 18. Every member is a verified student, and every account is approved by a parent who verified their identity.</p>
      <div class="stack"><button class="btn primary big" id="go-signup">Create a student account</button><button class="btn ghost big" id="go-signin">Sign in</button></div>
      <p class="fine">Made by Team TSH at HerHacks 2026</p>
      <button class="link small" id="reset-demo">Reset demo (delete all accounts and posts on this computer)</button>`);
    $("#reset-demo").onclick = resetDemo;
    $("#go-signup").onclick = () => { draft = {}; stepAbout(); };
    $("#go-signin").onclick = signIn;
    sidePanel(true);
  }
  // Right-hand panel on the welcome screen (wide screens only)
  function sidePanel(on) {
    let el = $("#welcome-side");
    if (!on) { if (el) el.remove(); return; }
    if (el) return;
    const pandas = [1, 2, 3, 4, 5].map(n => `<img src="assets/avatars/panda${n}.png" alt="">`).join("");
    el = document.createElement("aside"); el.id = "welcome-side"; el.className = "welcome-side";
    el.innerHTML = `<div class="ws-box"><h3>What's inside</h3>
        <ul class="ws-list"><li>${icon("garden", 20)}<div><b>Groups</b><small>Skating, gaming, volunteering, sports, coding, art</small></div></li>
        <li>${icon("calendar", 20)}<div><b>Real opportunities</b><small>11 local programs, plus Google Search through Gemini</small></div></li>
        <li>${icon("group", 20)}<div><b>Squads and buddies</b><small>Never show up alone</small></div></li>
        <li>${icon("shield", 20)}<div><b>Safe by design</b><small>Swear words blocked instantly, every post checked</small></div></li>
        <li>${icon("person", 20)}<div><b>Parents in the loop</b><small>Verified ID, consent and check-ins</small></div></li></ul></div>
      <div class="ws-box"><h3>Meet the community</h3><div class="ws-pandas">${pandas}</div><p class="small muted">${(window.GC_SCHOOLS || []).length} WRDSB and WCDSB schools</p></div>
      <div class="ws-box"><h3>Volunteer near you</h3><ul class="ws-opps">${[0, 4, 7, 8].map(i => (window.GC_DATA.localOpps || [])[i]).filter(Boolean).map(o => `<li><b>${esc(o.organization)}</b><small>${esc(o.title)}</small></li>`).join("")}</ul></div>`;
    $("#welcome").appendChild(el);
  }

  // Wipes every account, post, report and verification saved in this browser. Keeps the Gemini key.
  function resetDemo() {
    UI.modal(`<h3>Reset the demo?</h3><p>This deletes every account, post, report and ID check saved on this computer, so you can start fresh. The demo accounts (Maya, Priya, Moderator) come back. Your Gemini key is kept.</p>
      <div class="row2"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="reset-yes">Reset everything</button></div>`);
    $("#reset-yes").onclick = () => {
      try { Object.keys(localStorage).filter(k => k.startsWith("gc_") && k !== "gc_gemini_key").forEach(k => localStorage.removeItem(k)); } catch (e) {}
      location.reload();
    };
  }

  function signIn() {
    show(`${head("Sign in", "Students, parents and moderators all sign in here.")}
      <form id="f" class="form" novalidate>${field("si-email", "Email", 'type="email" autocomplete="username"')}${field("si-pw", "Password", 'type="password" autocomplete="current-password"')}
      <button class="btn primary big" id="si-go">Sign in</button></form>
      <div class="demo-box"><b>Try a demo account</b><div class="row3">
        <button type="button" class="btn ghost" data-demo="student">${icon("person", 18)} Student</button><button type="button" class="btn ghost" data-demo="parent">${icon("group", 18)} Parent</button><button type="button" class="btn ghost" data-demo="moderator">${icon("shield", 18)} Moderator</button></div></div>
      <div class="auth-foot"><button class="link" id="back">Back</button><button class="link" id="new">Create a student account</button></div>`);
    $$("[data-demo]").forEach(b => b.onclick = () => { const d = DEMO[b.dataset.demo]; $("#si-email").value = d.email; $("#si-pw").value = d.password; $("#si-go").focus(); });
    $("#back").onclick = welcome; $("#new").onclick = () => { draft = {}; stepAbout(); };
    $("#f").onsubmit = async e => {
      e.preventDefault(); await seeded;
      const email = $("#si-email").value.trim().toLowerCase(), pw = $("#si-pw").value;
      if (!email || !pw) return err("Enter your email and password.");
      if (email === MOD_EMAIL) {
        try { await API.modLogin(pw); return enter("moderator", {}); } catch (x) { return err(x.message); }
      }
      const a = byEmail(email);
      if (!a || a.pw !== await hash(pw)) return err("That email and password don't match.");
      if (a.role === "parent") return enter("parent", a);
      await refreshStatus(a);
      if (a.parentStatus === "withdrawn") return err("A parent paused this account. Ask them to turn it back on from their dashboard.");
      if (a.parentStatus !== "approved" || !a.consent) return waiting(a);
      enter("student", a);
    };
  }

  async function refreshStatus(stu) {
    if (!stu.verificationId || ["approved", "withdrawn"].includes(stu.parentStatus)) return;
    const s = await API.verificationStatus(stu.verificationId);
    if (s && s.status && s.status !== "unknown") {
      stu.parentStatus = s.status; update(stu);
      const par = byId(stu.parentId); if (par) { par.verification = { ...(par.verification || {}), status: s.status, reasons: s.reasons }; update(par); }
    }
  }

  // ---- student step 1
  function stepAbout() {
    show(`${stepper(SSTEPS, 0)}${head("About you", "Only students aged 13 to 18 can join.")}
      <form id="f" class="form" novalidate>
        <div class="row2">${field("u-first", "First name", 'autocomplete="given-name"')}${field("u-last", "Last name", 'autocomplete="family-name"', "Only your first name is shown.")}</div>
        ${field("u-birth", "Birthday", 'type="date"')}
        <label class="f"><span>School</span><input id="u-school" list="school-list" autocomplete="off" placeholder="Start typing your school's name">
          <datalist id="school-list">${SCHOOLS.map(sc => `<option value="${esc(label(sc))}">`).join("")}</datalist>
          <small>All ${SCHOOLS.length} WRDSB and WCDSB elementary and secondary schools.</small></label>
        <label class="cb small"><input type="checkbox" id="u-other"> My school isn't in the Waterloo Region public or Catholic board</label>
        <label class="f" id="other-wrap" hidden><span>School name</span><input id="u-other-name" autocomplete="off"></label>
        ${field("u-sid", "Student number", 'inputmode="numeric" autocomplete="off"', "Exactly as printed on your school ID card. We check that it's on the card.")}
        ${field("u-email", "School email", 'type="email"', '<span id="dom-hint"></span>')}
        ${field("u-pw", "Password", 'type="password" autocomplete="new-password"', "At least 8 characters.")}
        <button class="btn primary big">Next</button></form>
      <div class="auth-foot"><button class="link" id="back">Back</button></div>`);
    const hint = () => {
      const other = $("#u-other").checked, sc = !other && findSchool($("#u-school").value);
      $("#other-wrap").hidden = !other; $("#u-school").disabled = other;
      $("#dom-hint").textContent = sc ? `${sc.board} student emails end in @${BOARDS[sc.board].domain}` : other ? "The email your school gave you." : "WRDSB emails end in @wrdsb.ca, WCDSB emails end in @wcdsb.ca.";
    };
    $("#u-school").oninput = hint; $("#u-other").onchange = hint;
    Object.entries({ "u-first": draft.first, "u-last": draft.last, "u-birth": draft.birth, "u-sid": draft.sid, "u-email": draft.email, "u-school": draft.schoolLabel }).forEach(([k, v]) => { if (v) $("#" + k).value = v; });
    hint();
    $("#back").onclick = welcome;
    $("#f").onsubmit = e => {
      e.preventDefault();
      const first = $("#u-first").value.trim(), last = $("#u-last").value.trim(), birth = $("#u-birth").value, other = $("#u-other").checked;
      const school = other ? { name: $("#u-other-name").value.trim(), board: "", city: "" } : findSchool($("#u-school").value);
      const sid = $("#u-sid").value.replace(/\s/g, ""), email = $("#u-email").value.trim().toLowerCase(), pw = $("#u-pw").value;
      if (!first || !last) return err("Please add your first and last name.");
      if (!birth) return err("Please add your birthday.");
      const a = age(birth); if (!(a >= 13 && a <= 18)) return err("GirlsConnect is only for students aged 13 to 18.");
      if (!school || !school.name) return err(other ? "Type your school's name." : "Pick your school from the list as you type.");
      if (!/^\d{5,12}$/.test(sid)) return err("Your student number should be 5 to 12 digits.");
      if (!okEmail(email)) return err("Please enter a valid school email.");
      if (school.board && !email.endsWith("@" + BOARDS[school.board].domain)) return err(`Use your ${school.board} school email. It ends in @${BOARDS[school.board].domain}.`);
      if (byEmail(email)) return err("An account with that email already exists. Try signing in.");
      if (pw.length < 8) return err("Your password needs at least 8 characters.");
      Object.assign(draft, { first, last, birth, school: school.name, board: school.board, schoolLabel: other ? "" : label(school), sid, email, pwPlain: pw });
      stepCard();
    };
  }

  // ---- student step 2: school email code + photo of the school ID card (same as the earlier version)
  function stepCard() {
    draft.code = draft.code || String(Math.floor(100000 + Math.random() * 900000));
    show(`${stepper(SSTEPS, 1)}${head("Prove you're a student", `We sent a 6-digit code to <b>${esc(draft.email)}</b>. Then add a photo of your school ID card.`)}
      <form id="f" class="form" novalidate>
        ${field("c-code", "6-digit code", 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"')}
        <div class="note">${icon("info", 18)}<div>Prototype: no email service is connected yet, so your code is <b>${draft.code}</b>.</div></div>
      </form>
      ${captureBlock("card-cap", "Front of your school ID card")}
      <ul class="checklist" id="card-res"></ul>
      <button class="btn primary big" id="card-go">Verify me</button>
      <div class="auth-foot"><button class="link" id="back">Back</button></div>`);
    let photo = null, quality = null;
    wireCapture($("#card-cap"), "card", (src, q) => { photo = src; quality = q; err(q.ok ? "" : "Please retake: " + q.problems.join(", ") + "."); });
    $("#back").onclick = stepAbout;
    const go = async () => {
      if ($("#c-code").value.trim() !== draft.code) return err("That code isn't right. Check your school email.");
      if (!photo) return err("Please add a photo of your school ID card.");
      if (!quality.ok) return err("Your card photo isn't clear enough. Retake it.");
      err(""); $("#card-go").disabled = true;
      const steps = [
        draft.board ? `School email is a ${draft.board} address` : "School email entered",
        "Code from your school email confirmed",
        `Card photo is clear (sharpness ${quality.sharpness})`,
        `Student number ending ${draft.sid.slice(-4)} saved`
      ];
      for (const t of steps) { $("#card-res").insertAdjacentHTML("beforeend", `<li>${UI.resultTag("pass")}<div><b>${esc(t)}</b></div></li>`); await new Promise(r => setTimeout(r, 450)); }
      draft.studentVerified = true; photo = null; // the card photo is not kept
      setTimeout(stepParent, 700);
    };
    $("#card-go").onclick = go;
    $("#f").onsubmit = e => { e.preventDefault(); go(); };
  }

  // ---- student step 3: parent contact
  function stepParent() {
    show(`${stepper(SSTEPS, 2)}${head("Add a parent or guardian", "They verify their identity with a government ID, then give consent. You can sign in after that.")}
      <form id="f" class="form" novalidate>${field("p-name", "Parent or guardian's full name", 'autocomplete="off"', "As it appears on their ID.")}${field("p-contact", "Their email", 'type="email"')}
      <button class="btn primary big">Send the request</button></form>`);
    $("#f").onsubmit = async e => {
      e.preventDefault();
      const name = $("#p-name").value.trim(), contact = $("#p-contact").value.trim().toLowerCase();
      if (name.split(/\s+/).length < 2) return err("Please enter their first and last name.");
      if (!okEmail(contact)) return err("Please enter a valid email.");
      if (contact === draft.email) return err("That's your email. Use your parent's.");
      const stu = { role: "student", id: "stu_" + Math.random().toString(36).slice(2, 9), first: draft.first, email: draft.email, pw: await hash(draft.pwPlain),
        school: draft.school, board: draft.board, birth: draft.birth, city: "Waterloo, ON", studentVerified: true, studentIdLast4: draft.sid.slice(-4),
        parentName: name, parentContact: contact, parentStatus: "not_started", avatar: { type: "photo", value: "assets/avatars/panda" + (Math.floor(Math.random() * 5) + 1) + ".png" },
        headline: "", bio: "", interests: [], joined: [], hours: [], rsvps: [], buddies: {}, checkins: {}, squads: [], posts: [] };
      update(stu); draft = {};
      waiting(stu);
    };
  }

  function waiting(stu) {
    const st = { not_started: "Waiting for your parent to start", pending: "Your parent is being verified", manual_review: "A moderator is reviewing your parent's ID", rejected: "Your parent's ID didn't pass", approved: "Waiting for your parent's consent" }[stu.parentStatus] || "Waiting";
    show(`${head("Almost there", `<b>${esc(stu.parentName)}</b> needs to verify their identity and give consent before you can sign in.`)}
      <div class="status-card">${UI.avatar(stu.avatar, 44, stu.first)}<div><b>${esc(stu.first)}</b>, ${esc(stu.school)}<br>
      <span class="tag ok">Student ID verified</span> <span class="tag ${stu.parentStatus === "rejected" ? "bad" : "warn"}">${st}</span></div></div>
      <div class="note">${icon("info", 18)}<div>In a real launch we email ${esc(stu.parentContact)} a private link. This prototype has no email service connected, so the parent opens it here.</div></div>
      <button class="btn primary big" id="as-parent">${stu.parentStatus === "manual_review" ? "Parent: continue to consent" : "Open the parent's link"}</button>
      <div class="auth-foot"><button class="link" id="later">Back to start</button><button class="link" id="recheck">Check status again</button></div>`);
    $("#as-parent").onclick = () => { draft = { stu }; if (stu.parentStatus === "manual_review" && !stu.consent) return parentConsent(); parentDoc(); };
    $("#later").onclick = welcome;
    $("#recheck").onclick = async () => { await refreshStatus(stu); if (stu.parentStatus === "approved" && stu.consent) enter("student", stu); else waiting(stu); };
  }

  // ================= parent verification =================
  function parentDoc() {
    const stu = draft.stu, stripe = API.status() && API.status().stripe;
    show(`${who()}${stepper(PSTEPS, 0)}
      ${head("Verify your identity", `<b>${esc(stu.first)}</b> asked to join GirlsConnect. We need to confirm you're a real adult before she can use it.`)}
      ${API.ai() ? "" : `<div class="note warn">${icon("info", 18)}<div>No Gemini key is set, so we read your barcode ourselves and a moderator finishes the check.</div></div>`}
      <form id="f" class="form" novalidate>
        <label class="f"><span>Document</span><select id="d-type"><option value="drivers_licence">Driver's licence</option><option value="passport">Passport</option><option value="national_id">National ID card</option></select></label>
        <label class="f"><span>Issued in</span><select id="d-country"><option>Canada</option><option>United States</option><option>Other country</option></select></label>
        <div class="note">${icon("shield", 18)}<div>We check photo quality, screen and paper-copy signs, the printed text, the barcode or MRZ, whether they match, and signs of tampering. Photos are deleted after the check and only the result is kept.</div></div>
        <label class="cb"><input type="checkbox" id="idok"> I agree that photos of my ID are checked by Google Gemini and this app, used only for this check, and deleted afterwards. Only the result is kept.</label>
        <button class="btn primary big">Start</button>
        ${stripe ? `<button type="button" class="btn ghost big" id="stripe">Verify with Stripe Identity instead</button>` : ""}
      </form>`);
    $("#f").onsubmit = e => { e.preventDefault(); if (!$("#idok").checked) return err("Please agree to the ID check first. Without it we can't verify you."); draft.doc = { type: $("#d-type").value, country: $("#d-country").value }; parentFront(); };
    if (stripe) $("#stripe").onclick = async () => {
      try { const r = await API.startVerification({ engine: "stripe", studentFirst: stu.first, parentName: stu.parentName });
        window.open(r.url, "_blank", "noopener"); parentResults(r); } catch (x) { err(x.message); }
    };
  }

  function parentFront() {
    const t = draft.doc.type;
    show(`${who()}${stepper(PSTEPS, 1)}
      ${head(t === "passport" ? "Photo page of your passport" : "Front of your ID", "Lay it flat on a dark surface. All four corners in the photo, no glare.")}
      ${captureBlock("front-cap", t === "passport" ? "Include the two lines of letters at the bottom" : "Front of your card")}
      <button class="btn primary big" id="next" disabled>Next</button>`);
    wireCapture($("#front-cap"), "id", (src, q) => { draft.front = src; draft.qFront = q; $("#next").disabled = !q.ok; err(q.ok ? "" : "Please retake: " + q.problems.join(", ") + "."); });
    $("#next").onclick = () => t === "passport" ? submit() : parentBack();
  }

  function parentBack() {
    const dl = draft.doc.type === "drivers_licence";
    show(`${who()}${stepper(PSTEPS, 2)}
      ${head("Back of your ID", dl ? "We read the barcode on the back and compare it with the front." : "We read the lines of letters (MRZ) or the barcode on the back.")}
      ${captureBlock("back-cap", dl ? "Back of your card, whole barcode visible" : "Back of your card")}
      <div id="bc"></div>
      <button class="btn primary big" id="next" disabled>Next</button>`);
    wireCapture($("#back-cap"), "id", async (src, q) => {
      draft.back = src; draft.qBack = q; draft.barcode = null; $("#next").disabled = true;
      if (!q.ok) return err("Please retake: " + q.problems.join(", ") + ".");
      err("");
      if (dl) {
        $("#bc").innerHTML = `<p class="muted">Reading the barcode...</p>`;
        draft.barcode = await API.readPDF417(src);
        $("#bc").innerHTML = draft.barcode ? `<div class="note ok">${icon("check", 18)}<div><b>Barcode decoded.</b> We compare it with the front of your ID.</div></div>`
          : `<div class="note warn">${icon("info", 18)}<div><b>We couldn't read the barcode.</b> Retake it closer and sharper. If it still fails you can continue, and a moderator will review your ID by hand.</div></div>`;
      }
      $("#next").disabled = false;
    });
    $("#next").onclick = submit;
  }

  function parentSelfie() {
    show(`${who()}${stepper(PSTEPS, 3)}
      ${head("Live selfie", "This proves a real person is here, not a photo or a video. Follow the prompts.")}
      <div class="selfie"><div class="cap-view round"><div class="oval"></div><p class="cap-msg">Starting camera...</p></div>
      <ol class="prompts"><li data-i="0">Look straight</li><li data-i="1">Turn your head left</li><li data-i="2">Turn your head right</li></ol></div>
      <button class="btn primary big" id="go" disabled>Start the selfie check</button>`);
    const box = $(".cap-view"), msg = $(".cap-msg", box);
    startCam(box, "user").then(v => { msg.textContent = "Fit your face inside the oval"; $("#go").disabled = false; $("#go").onclick = () => run(v); })
      .catch(() => { msg.textContent = "A live camera is needed for this step. Allow camera access, or use a phone."; });
    async function run(v) {
      $("#go").disabled = true; const frames = [], els = [], items = $$(".prompts li");
      for (let i = 0; i < 3; i++) {
        items.forEach(s => s.classList.toggle("now", +s.dataset.i === i));
        for (let c = 3; c > 0; c--) { msg.textContent = `${items[i].textContent}... ${c}`; await new Promise(r => setTimeout(r, 700)); }
        frames.push(await API.resize(snap(v, true), 720, .85)); els.push(await API.loadImage(frames[i]));
        items[i].classList.add("done");
      }
      draft.motion = Math.max(API.motionScore(els[0], els[1]), API.motionScore(els[1], els[2]));
      if (draft.motion < 4) { msg.textContent = "We didn't see your head move. Turn your head clearly and try again."; items.forEach(s => s.classList.remove("done", "now")); $("#go").disabled = false; return; }
      draft.selfies = frames; stopCam(); submit();
    }
  }

  async function submit() {
    const stu = draft.stu;
    show(`${who()}${stepper(PSTEPS, 3)}${head("Checking your ID", "This takes about 20 seconds. Please keep this page open.")}
      <ul class="checklist live">${["Photo quality and screen detection", "Reading your ID and its barcode or MRZ", "Comparing the front and back", "Looking for tampering"].map(t => `<li><span class="spin"></span><div>${t}</div></li>`).join("")}</ul>`);
    try {
      const r = await API.startVerification({
        engine: "builtin", front: draft.front, back: draft.back || null, barcodeText: draft.barcode || "", 
        clientQuality: { front: draft.qFront, ...(draft.qBack ? { back: draft.qBack } : {}) }, parentName: stu.parentName, studentFirst: stu.first, docType: draft.doc.type, country: draft.doc.country
      });
      ["front", "back", "barcode"].forEach(k => delete draft[k]);
      parentResults(r);
    } catch (x) { show(`${who()}${head("Something went wrong", esc(x.message))}<button class="btn primary big" id="retry">Start again</button>`); $("#retry").onclick = parentDoc; }
  }

  function parentResults(r) {
    const stu = draft.stu;
    stu.verificationId = r.id; stu.parentStatus = r.status; update(stu);
    const sections = {};
    (r.checks || []).forEach(c => (sections[c.section] = sections[c.section] || []).push(c));
    const title = { manual_review: "A moderator needs to double-check your ID", rejected: "Your ID didn't pass", approved: "You're verified", pending: "Finish in the Stripe window" }[r.status] || "Sent";
    show(`${who()}${stepper(PSTEPS, 3)}${head(title,
      r.status === "rejected" ? "Here's exactly why. Try again with a clearer photo or a different ID." :
      r.status === "manual_review" ? "A trained moderator takes a quick look at your ID. Your photos are deleted as soon as they decide, or after 24 hours." :
      r.status === "pending" ? "When Stripe finishes, this page and your dashboard update automatically." : "")}
      ${r.confidence != null ? `<div class="score"><b>${r.confidence}</b><span>confidence score out of 100</span></div>` : ""}
      ${(r.reasons || []).length ? `<div class="note ${r.status === "rejected" ? "bad" : "warn"}">${icon("info", 18)}<div><b>${r.status === "rejected" ? "Why it failed" : "Waiting on"}</b><br>${r.reasons.map(esc).join("<br>")}</div></div>` : ""}
      ${Object.entries(sections).map(([s, cs]) => `<details class="sec" ${r.status === "rejected" ? "open" : ""}><summary>${esc(s)} <span>${cs.filter(c => c.result === "pass").length} of ${cs.length} passed</span></summary>${checkList(cs)}</details>`).join("")}
      ${r.status === "rejected" ? `<button class="btn primary big" id="again">Try again</button>` : `<button class="btn primary big" id="consent">Continue to consent</button>`}`, true);
    if ($("#again")) $("#again").onclick = parentDoc;
    if ($("#consent")) $("#consent").onclick = parentConsent;
  }

  function parentConsent() {
    const stu = draft.stu;
    show(`${who()}${stepper(PSTEPS, 4)}${head(`Consent for ${esc(stu.first)}`, "Tick each item, sign, and make your parent account so you can see her check-ins and manage her account.")}
      <form id="f" class="form" novalidate>
        <label class="cb"><input type="checkbox" id="k1"> I'm ${esc(stu.first)}'s parent or legal guardian.</label>
        <label class="cb"><input type="checkbox" id="k2"> I've read the rules: members are verified students aged 13 to 18, there are no private messages from strangers, and meetups only happen at public events run by an organization.</label>
        <label class="cb"><input type="checkbox" id="k3" checked> Send me a Safety Check-In alert when she arrives at an event and when she gets home.</label>
        ${field("sig", "Type your full name to sign", 'autocomplete="off"', `Must match: ${esc(stu.parentName)}`)}
        ${field("ppw", "Create a parent account password", 'type="password" autocomplete="new-password"', `You'll sign in with ${esc(stu.parentContact)}.`)}
        <div class="row2"><button type="button" class="btn ghost" id="no">Don't allow</button><button class="btn primary">Give consent</button></div></form>`);
    $("#no").onclick = () => {
      accounts = accounts.filter(a => a.id !== stu.id); save();
      show(`${head("Request declined", `${esc(stu.first)}'s account was not created and her details were deleted from this device.`)}<button class="btn ghost big" id="home">Back to start</button>`); $("#home").onclick = welcome;
    };
    $("#f").onsubmit = async e => {
      e.preventDefault();
      if (!$("#k1").checked || !$("#k2").checked) return err("Tick the first two boxes to give consent.");
      if ($("#sig").value.trim().toLowerCase() !== stu.parentName.toLowerCase()) return err(`Type your name exactly as: ${stu.parentName}`);
      if ($("#ppw").value.length < 8) return err("Your password needs at least 8 characters.");
      let par = byEmail(stu.parentContact);
      if (!par) par = { role: "parent", id: "par_" + Math.random().toString(36).slice(2, 9), name: stu.parentName, email: stu.parentContact, pw: await hash($("#ppw").value), children: [], alerts: $("#k3").checked };
      if (!par.children.includes(stu.id)) par.children.push(stu.id);
      par.verification = { id: stu.verificationId, status: stu.parentStatus };
      update(par);
      stu.parentId = par.id; stu.consent = { signedBy: stu.parentName, date: new Date().toISOString().slice(0, 10), alerts: $("#k3").checked }; update(stu);
      const ok = stu.parentStatus === "approved";
      show(`${head("Consent saved", ok ? `${esc(stu.first)} can sign in now.` : `As soon as a moderator approves your ID, ${esc(stu.first)} can sign in. Your dashboard shows the status.`)}
        <div class="stack"><button class="btn primary big" id="dash">Open my parent dashboard</button>${ok ? `<button class="btn ghost big" id="kid">Continue as ${esc(stu.first)}</button>` : ""}</div>`);
      $("#dash").onclick = () => enter("parent", par);
      if ($("#kid")) $("#kid").onclick = () => pickInterests(stu);
    };
  }

  function pickInterests(stu) {
    show(`${head(`What do you love, ${esc(stu.first)}?`, "Pick a few. We'll show you girls and events that match.")}
      <div class="chips" id="ints">${INTERESTS.map(i => `<button type="button" class="chip" aria-pressed="false" data-i="${i}">${i}</button>`).join("")}</div>
      <button class="btn primary big" id="go">Start</button>`);
    $("#ints").onclick = e => { const b = e.target.closest(".chip"); if (b) b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); };
    $("#go").onclick = () => {
      const p = $$("#ints .chip[aria-pressed=true]").map(b => b.dataset.i); if (!p.length) return err("Pick at least one.");
      const gm = { Skateboarding: "skate", Gaming: "gaming", Volunteering: "volunteer", Football: "sports", Soccer: "sports", Basketball: "sports", Volleyball: "sports", Coding: "stem", Art: "arts", Dance: "arts", Music: "arts" };
      stu.interests = p; stu.joined = [...new Set(p.map(i => gm[i]).filter(Boolean))]; stu.isNew = true; update(stu); enter("student", stu);
    };
  }

  // ---------------- routing between the three platforms
  function enter(role, acc) {
    stopCam(); UI.closeModal();
    ["app", "parent", "mod"].forEach(id => $("#" + id).classList.add("hidden"));
    if (role === "student" && (!acc.interests || !acc.interests.length)) { $("#welcome").classList.remove("hidden"); return pickInterests(acc); }
    $("#welcome").classList.add("hidden");
    if (role === "student") { $("#app").classList.remove("hidden"); APP.start(acc); }
    if (role === "parent") { $("#parent").classList.remove("hidden"); PARENT.start(acc); }
    if (role === "moderator") { $("#mod").classList.remove("hidden"); MOD.start(); }
  }
  function signOut() { ["app", "parent", "mod"].forEach(id => $("#" + id).classList.add("hidden")); UI.closeModal(); $("#welcome").classList.remove("hidden"); signIn(); }
  function init() { root = $("#auth"); welcome(); }
  function remove(id) {
    const a = byId(id); if (!a) return;
    if (a.verificationId) API.deleteVerification(a.verificationId);
    accounts = accounts.filter(x => x.id !== id);
    accounts.forEach(x => { if (x.children) x.children = x.children.filter(c => c !== id); });
    save();
  }
  return { init, signOut, byId, update, remove, all: () => accounts, refreshStatus, seeded };
})();
