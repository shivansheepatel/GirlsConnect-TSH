// GirlsConnect shared UI helpers: DOM, escaping, hand-drawn icon set, illustrated avatars, toast, modal.
const UI = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Two-tone filled icons drawn for this app (24x24). The lighter shape uses opacity, the main shape uses currentColor.
  const P = {
    home: '<path opacity=".35" d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M12 2.7 2.6 10.3l1.3 1.5L12 5.2l8.1 6.6 1.3-1.5zM9.5 20v-5.5h5V20z"/>',
    garden: '<circle opacity=".35" cx="12" cy="8.5" r="5.5"/><circle cx="12" cy="8.5" r="2.3"/><path d="M11.2 13.5h1.6V22h-1.6z"/><path d="M12 19c-2.8 0-5-1.7-5.5-4 2.8-.4 5 .9 5.5 4zm0-1.2c.5-2.6 2.6-4 5.4-3.6-.5 2.3-2.6 3.6-5.4 3.6z"/>',
    calendar: '<rect opacity=".35" x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18v2H3zM7 2.5h2V7H7zm8 0h2V7h-2zM7 13.5h3v3H7z"/>',
    group: '<circle opacity=".35" cx="16.5" cy="8" r="3.2"/><path opacity=".35" d="M12.5 19.5c.2-3.4 1.9-5.5 4-5.5s3.9 2 4 5.5z"/><circle cx="9" cy="7.5" r="3.6"/><path d="M2.5 20c.3-4.3 2.9-6.8 6.5-6.8s6.2 2.5 6.5 6.8z"/>',
    person: '<circle cx="12" cy="7.5" r="4"/><path opacity=".35" d="M4 21c.4-5 3.7-8 8-8s7.6 3 8 8z"/>',
    shield: '<path opacity=".35" d="M12 2.5 4 5.5v6c0 5 3.4 8.9 8 10.2 4.6-1.3 8-5.2 8-10.2v-6z"/><path d="m10.6 15.6-3.4-3.4 1.4-1.4 2 2 4.8-4.8 1.4 1.4z"/>',
    settings: '<path opacity=".35" d="m19.4 13.5 1.7 1.3-2 3.4-2-.8a7 7 0 0 1-2 1.1L14.8 21h-4l-.3-2.5a7 7 0 0 1-2-1.1l-2 .8-2-3.4 1.7-1.3a7 7 0 0 1 0-2.3L4.5 9.9l2-3.4 2 .8a7 7 0 0 1 2-1.1L10.8 3h4l.3 2.2a7 7 0 0 1 2 1.1l2-.8 2 3.4-1.7 1.3a7 7 0 0 1 0 2.3z"/><circle cx="12.8" cy="12" r="3"/>',
    camera: '<path opacity=".35" d="M3 7h4l1.5-2.5h7L17 7h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
    video: '<rect opacity=".35" x="2.5" y="6" width="13" height="12" rx="2"/><path d="m16.5 10.5 5-3v9l-5-3z"/>',
    flag: '<path d="M5 2.5h2V22H5z"/><path opacity=".35" d="M7 4h12l-3 4.5 3 4.5H7z"/>',
    translate: '<path opacity=".35" d="M3 4h10v10H3z"/><path d="M6 6.5h4V8H9.2c-.3 1.5-1 2.8-2 3.8l-.9-1c.7-.7 1.2-1.6 1.4-2.8H6zM15.5 9h2l4 11h-2l-1-2.8h-4l-1 2.8h-2zm.4 6.6h2.7L17.3 12z"/>',
    bloom: '<path opacity=".35" d="M12 3.5c1.5 0 2.5 1.6 2.3 3.4 1.6-.9 3.6-.4 4.1 1s-.6 3-2.3 3.6c1.7.6 2.8 2.2 2.3 3.6s-2.5 1.9-4.1 1c.2 1.8-.8 3.4-2.3 3.4s-2.5-1.6-2.3-3.4c-1.6.9-3.6.4-4.1-1s.6-3 2.3-3.6C6.2 10.9 5.1 9.3 5.6 7.9s2.5-1.9 4.1-1C9.5 5.1 10.5 3.5 12 3.5z"/><circle cx="12" cy="11.5" r="2.6"/>',
    comment: '<path opacity=".35" d="M3 4h18v12H9l-5 4v-4H3z"/><path d="M7 8h10v1.6H7zm0 3h7v1.6H7z"/>',
    check: '<path d="m9.5 16.6-4.8-4.8 1.6-1.6 3.2 3.2 7.9-7.9 1.6 1.6z"/>',
    x: '<path d="m6.3 4.9 5.7 5.7 5.7-5.7 1.4 1.4-5.7 5.7 5.7 5.7-1.4 1.4-5.7-5.7-5.7 5.7-1.4-1.4 5.7-5.7-5.7-5.7z"/>',
    clock: '<circle opacity=".35" cx="12" cy="12" r="9.5"/><path d="M11 6.5h2V12l3.5 2.1-1 1.7L11 13.1z"/>',
    pin: '<path opacity=".35" d="M12 2.5a7 7 0 0 0-7 7c0 5.3 7 12 7 12s7-6.7 7-12a7 7 0 0 0-7-7z"/><circle cx="12" cy="9.5" r="2.8"/>',
    link: '<path d="M10.6 13.4a1 1 0 0 0 1.4 0l4.6-4.6-1.4-1.4-4.6 4.6a1 1 0 0 0 0 1.4z"/><path opacity=".35" d="M14 3h7v7l-2.6-2.6-5 5-2.8-2.8 5-5zM5 6h6v2H5v11h11v-6h2v8H3V6z"/>',
    upload: '<path opacity=".35" d="M4 15h2v4h12v-4h2v6H4z"/><path d="M11 16V7.3L7.9 10.4 6.5 9 12 3.5 17.5 9l-1.4 1.4L13 7.3V16z"/>',
    info: '<circle opacity=".35" cx="12" cy="12" r="9.5"/><path d="M11 10.5h2V17h-2zM11 7h2v2h-2z"/>',
    out: '<path opacity=".35" d="M4 3h10v4h-2V5H6v14h6v-2h2v4H4z"/><path d="m16 7.5 4.5 4.5-4.5 4.5-1.4-1.4 2.1-2.1H9v-2h7.7l-2.1-2.1z"/>',
    star: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" opacity=".35"/><path d="m12 7.6 1.3 2.8 3 .3-2.2 2.1.6 3L12 14.3l-2.7 1.5.6-3-2.2-2.1 3-.3z"/>',
    heart: '<path d="M12 20.5S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20.5 9c0 6-8.5 11.5-8.5 11.5z"/>',
    plus: '<path d="M11 4h2v16h-2z"/><path d="M4 11h16v2H4z"/>',
    story: '<path opacity=".35" d="M5 3h11l3 3v15H5z"/><path d="M8 9h8v1.6H8zm0 3.2h8v1.6H8zm0 3.2h5v1.6H8z"/>',
    eye: '<path opacity=".35" d="M12 5C6.5 5 2.7 9.4 1.5 12c1.2 2.6 5 7 10.5 7s9.3-4.4 10.5-7C21.3 9.4 17.5 5 12 5z"/><circle cx="12" cy="12" r="3.5"/>',
    bell: '<path opacity=".35" d="M12 3a6 6 0 0 0-6 6v4.5L4 17h16l-2-3.5V9a6 6 0 0 0-6-6z"/><path d="M9.5 18.5h5a2.5 2.5 0 0 1-5 0z"/>'
  };
  const icon = (name, size = 20, cls = "") => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[name] || ""}</svg>`;

  // Illustrated avatars: 8 hand-built variants (skin tone, hair style and colour, background).
  const AV = [
    { bg: "#ffd8e6", skin: "#f1c6a3", hair: "#3b2418", style: "bun" },
    { bg: "#e3f4e6", skin: "#c98e63", hair: "#1d130e", style: "puff" },
    { bg: "#fff1c2", skin: "#8d5a3b", hair: "#120c09", style: "braids" },
    { bg: "#ffe3d3", skin: "#f5d3b8", hair: "#b5651d", style: "long" },
    { bg: "#e6eefc", skin: "#e0ac85", hair: "#2a1a12", style: "bob" },
    { bg: "#fde2ef", skin: "#a96f4b", hair: "#3a1f12", style: "curly" },
    { bg: "#e9f7d9", skin: "#f3cfae", hair: "#e3b04b", style: "pony" },
    { bg: "#ffe9b8", skin: "#6e4630", hair: "#0f0a08", style: "short" }
  ];
  function hair(st, c) {
    return {
      bun: `<circle cx="32" cy="13" r="7" fill="${c}"/><path d="M15 33c0-11 7-17 17-17s17 6 17 17c-3-6-9-9-17-9s-14 3-17 9z" fill="${c}"/>`,
      puff: `<circle cx="32" cy="22" r="19" fill="${c}"/>`,
      braids: `<path d="M15 33c0-11 7-17 17-17s17 6 17 17c-3-6-9-9-17-9s-14 3-17 9z" fill="${c}"/><rect x="12" y="30" width="6" height="22" rx="3" fill="${c}"/><rect x="46" y="30" width="6" height="22" rx="3" fill="${c}"/>`,
      long: `<path d="M13 52V32c0-11 8-18 19-18s19 7 19 18v20h-8V30c-3-3-7-5-11-5s-8 2-11 5v22z" fill="${c}"/>`,
      bob: `<path d="M14 42V31c0-10 8-16 18-16s18 6 18 16v11h-6V29c-3-2-7-4-12-4s-9 2-12 4v13z" fill="${c}"/>`,
      curly: `<g fill="${c}"><circle cx="20" cy="24" r="7"/><circle cx="28" cy="18" r="7"/><circle cx="37" cy="18" r="7"/><circle cx="45" cy="24" r="7"/><circle cx="16" cy="33" r="6"/><circle cx="48" cy="33" r="6"/></g>`,
      pony: `<path d="M15 33c0-11 7-17 17-17s17 6 17 17c-3-6-9-9-17-9s-14 3-17 9z" fill="${c}"/><path d="M48 24c7 2 9 12 5 22-1-8-4-12-8-15z" fill="${c}"/>`,
      short: `<path d="M15 31c0-10 7-15 17-15s17 5 17 15c-4-4-10-6-17-6s-13 2-17 6z" fill="${c}"/>`
    }[st];
  }
  function avatar(av, size = 40, name = "") {
    if (av && av.type === "photo" && av.value) return `<img class="av" src="${esc(av.value)}" width="${size}" height="${size}" alt="${esc(name)}">`;
    const v = AV[(av && Number.isInteger(av.value) ? av.value : 0) % AV.length];
    const back = ["long", "bob", "braids"].includes(v.style);
    return `<svg class="av" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${esc(name || "avatar")}">
      <rect width="64" height="64" rx="32" fill="${v.bg}"/>${back ? hair(v.style, v.hair) : ""}
      <path d="M18 64c1-9 7-14 14-14s13 5 14 14z" fill="${v.hair === "#e3b04b" ? "#7fc98f" : "#f27aa4"}"/>
      <rect x="28" y="42" width="8" height="9" rx="3" fill="${v.skin}"/>
      <ellipse cx="32" cy="33" rx="13" ry="14" fill="${v.skin}"/>${back ? "" : hair(v.style, v.hair)}
      <circle cx="27" cy="34" r="1.6" fill="#2b1d27"/><circle cx="37" cy="34" r="1.6" fill="#2b1d27"/>
      <path d="M28 39.5c2.4 2 5.6 2 8 0" stroke="#2b1d27" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="24" cy="38" r="2" fill="#f27aa4" opacity=".45"/><circle cx="40" cy="38" r="2" fill="#f27aa4" opacity=".45"/></svg>`;
  }

  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2800); }
  function modal(html, cls = "") {
    const m = $("#modal"), c = $("#modal-card");
    c.className = "modal-card " + cls; c.innerHTML = `<button class="modal-x" data-close aria-label="Close">${icon("x", 18)}</button>` + html;
    m.classList.remove("hidden"); const f = c.querySelector("input,select,textarea,button:not(.modal-x)"); if (f) f.focus();
  }
  function closeModal() { $("#modal").classList.add("hidden"); }
  document.addEventListener("click", e => { if (e.target.id === "modal" || e.target.closest("[data-close]")) closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").classList.contains("hidden")) closeModal(); });

  const fmtTime = iso => { try { return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return iso; } };
  const resultTag = r => `<span class="tag ${r === "pass" || r === "allow" || r === "approved" ? "ok" : r === "fail" || r === "block" || r === "rejected" ? "bad" : r === "n/a" ? "" : "warn"}">${esc({ pass: "Pass", fail: "Fail", review: "Review", "n/a": "N/A", allow: "Allowed", block: "Blocked", approved: "Approved", rejected: "Rejected", manual_review: "Manual review", pending: "Pending", open: "Open" }[r] || r)}</span>`;

  return { $, $$, esc, icon, avatar, AV, toast, modal, closeModal, fmtTime, resultTag };
})();
