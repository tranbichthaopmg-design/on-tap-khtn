"use strict";
const A = window.APP, L = A.L;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fold = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const fmt = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const GN = Object.fromEntries(A.groups);
const KEY = "khbd-" + A.id;
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { S = {}; }
S.w = S.w || {}; if (S.snd === undefined) S.snd = true; if (!S.mode) S.mode = "team";
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ---------- sound ---------- */
let AC = null;
function tone(f, t0, d, type = "sine", g = .18) {
  if (!S.snd) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), v = AC.createGain(), t = AC.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .015); v.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(v).connect(AC.destination); o.start(t); o.stop(t + d + .05);
  } catch (e) {}
}
const sfx = {
  ok() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .25, "triangle")); },
  no() { tone(196, 0, .35, "sawtooth", .12); tone(147, .12, .4, "sawtooth", .12); },
  tick() { tone(880, 0, .06, "square", .05); },
  win() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .3, "triangle")); },
  tap() { tone(660, 0, .05, "sine", .06); }
};

/* ---------- confetti ---------- */
function confetti() {
  const c = $("#fx"), x = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight;
  const cols = ["#ff6b5b", "#ffc23d", "#14a38b", "#4fb3ff", "#7a5cff"];
  const P = Array.from({length: 140}, () => ({x: Math.random() * c.width, y: -20 - Math.random() * c.height * .5, r: 4 + Math.random() * 5, vy: 2 + Math.random() * 3, vx: -1.5 + Math.random() * 3, a: Math.random() * 6, c: cols[Math.random() * 5 | 0]}));
  let n = 0;
  (function f() {
    x.clearRect(0, 0, c.width, c.height);
    P.forEach(p => { p.y += p.vy; p.x += p.vx; p.a += .1; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); });
    if (++n < 170) requestAnimationFrame(f); else x.clearRect(0, 0, c.width, c.height);
  })();
}
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2000); }

/* ---------- home ---------- */
let G = "all", cur = -1, cv = 0;
const vids = L.flatMap(l => l.v);
const GR = A.grades && A.grades.length > 1 ? A.grades : null, YN = GR ? Object.fromEntries(GR) : {};
let Y = GR ? (GR.some(g => g[0] === S.y) ? S.y : GR[0][0]) : null;
const inY = l => !GR || l.y === Y;
const setY = y => { if (GR && y !== Y) { Y = y; S.y = y; save(); if (G !== "all" && !L.some(l => inY(l) && l.g === G)) G = "all"; } };
const nQ = vids.reduce((a, v) => a + v.q.length, 0);
$("#apptitle").textContent = A.title; $("#appsub").textContent = A.sub; $("#logo").textContent = A.icon || "🔬";
document.title = A.title;
function stats() {
  const cl = L.filter(inY), cvs = cl.flatMap(l => l.v), w = cvs.filter(v => S.w[v.id]).length, nq = cvs.reduce((a, v) => a + v.q.length, 0);
  $("#stats").innerHTML = `<span class="stat"><b>${cl.length}</b> bài</span><span class="stat"><b>${cvs.length}</b> video</span><span class="stat"><b>${nq}</b> câu đố</span><span class="stat">Đã xem <b>${w}</b>/${cvs.length}</span>`;
}
function grades() {
  const el = $("#grades"); if (!el) return;
  if (!GR) { el.style.display = "none"; return; }
  el.innerHTML = GR.map(([k, n]) => `<button class="gr" aria-pressed="${k === Y}" data-y="${k}">${n}</button>`).join("");
  el.querySelectorAll(".gr").forEach(b => b.onclick = () => { sfx.tap(); setY(b.dataset.y); grades(); tabs(); grid(); });
}
function tabs() {
  const cl = L.filter(inY), ag = A.groups.filter(([k]) => cl.some(l => l.g === k));
  if (ag.length < 2) { $("#tabs").style.display = "none"; return; }
  $("#tabs").style.display = "";
  const gs = [["all", "Tất cả"], ...ag];
  $("#tabs").innerHTML = gs.map(([k, n]) => `<button class="tab" aria-pressed="${k === G}" data-g="${k}">${n} <small>${k === "all" ? cl.length : cl.filter(l => l.g === k).length}</small></button>`).join("");
  document.querySelectorAll(".tab").forEach(b => b.onclick = () => { G = b.dataset.g; sfx.tap(); tabs(); grid(); });
}
function list() {
  const q = fold($("#q").value.trim());
  return L.map((l, i) => i).filter(i => q ? fold(L[i].t + " " + L[i].v.map(v => v.t).join(" ")).includes(q) && (GR || G === "all" || L[i].g === G) : inY(L[i]) && (G === "all" || L[i].g === G));
}
function grid() {
  const ix = list();
  const qq = $("#q").value.trim();
  $("#htitle").textContent = (qq && GR ? "Kết quả tìm ở mọi lớp" : (GR ? YN[Y] + " · " : "") + (G === "all" ? "Tất cả bài" : GN[G])) + " · " + ix.length;
  $("#grid").innerHTML = ix.length ? ix.map(i => {
    const l = L[i], w = l.v.filter(v => S.w[v.id]).length, d = l.v.reduce((a, v) => a + v.d, 0), nq = l.v.reduce((a, v) => a + v.q.length, 0);
    return `<button class="card g-${l.g}" data-i="${i}"><div class="thumb" style="background-image:url('v/${l.v[0].id}.jpg')">${w === l.v.length ? '<span class="done">✓ Đã xem</span>' : ""}<span class="badge">${l.v.length} video · ${fmt(d)}</span></div>
      <div class="cb"><span class="chip">${GR && qq ? esc(YN[l.y]) + " · " : ""}${esc(GN[l.g])}</span><h3>${esc(l.t)}</h3>
      <div class="prog"><i style="width:${100 * w / l.v.length}%"></i></div>
      <div class="meta">${(n => `<span>🎬 ${l.v.length - n} khởi động</span>${n ? `<span>🧪 ${n} thí nghiệm</span>` : ""}`)(l.v.filter(v => v.k === "tn").length)}<span>🎮 ${nq} câu</span></div></div></button>`;
  }).join("") : `<div class="empty">Không tìm thấy bài phù hợp.</div>`;
  document.querySelectorAll(".card").forEach(c => c.onclick = () => { sfx.tap(); open(+c.dataset.i, 0); });
  if (S.last && L[S.last[0]] && !$("#q").value) {
    const l = L[S.last[0]], v = l.v[S.last[1]] || l.v[0];
    $("#resume").innerHTML = `<button class="resume" id="res"><img src="v/${v.id}.jpg" alt=""><div class="grow"><small>▶ Xem tiếp</small><b>${esc(l.t)}</b><span style="color:var(--mut);font-size:13px">${esc(v.t)}</span></div></button>`;
    $("#res").onclick = () => open(S.last[0], S.last[1]);
  } else $("#resume").innerHTML = "";
  stats();
}
$("#q").oninput = grid;
$("#snd").onclick = () => { S.snd = !S.snd; save(); $("#snd").textContent = S.snd ? "🔊" : "🔇"; toast(S.snd ? "Đã bật âm thanh" : "Đã tắt âm thanh"); };
$("#snd").textContent = S.snd ? "🔊" : "🔇";

/* ---------- lesson ---------- */
const V = $("#vid");
function show(id) { document.querySelectorAll(".scr").forEach(s => s.classList.toggle("on", s.id === id)); window.scrollTo(0, 0); }
const nb = (i, d) => { for (let j = i + d; j >= 0 && j < L.length; j += d) if (!GR || L[j].y === L[i].y) return j; return -1; };
function open(i, vi) {
  cur = i; show("lesson"); if (GR) { setY(L[i].y); grades(); tabs(); }
  $("#ltitle").textContent = (GR ? YN[L[i].y].replace("Lớp ", "KHTN ") + " · " : "") + L[i].t;
  $("#prev").disabled = nb(i, -1) < 0; $("#next").disabled = nb(i, 1) < 0;
  pickV(vi || 0, false);
}
function pickV(vi, play) {
  const l = L[cur], v = l.v[vi]; cv = vi; stopGame();
  S.last = [cur, vi]; save();
  V.pause(); V.poster = `v/${v.id}.jpg`; V.src = `v/${v.id}.mp4`; V.load();
  if (play) V.play().catch(() => {});
  $("#vtitle").textContent = v.t;
  $("#vkind").textContent = v.k === "kd" ? "🎬 Khởi động" : "🧪 Thí nghiệm · minh họa";
  $("#vkind").className = "kind k-" + v.k;
  $("#vhint").innerHTML = v.k === "kd"
    ? "<b>❓ Câu hỏi trong video</b><br>Video đặt câu hỏi gợi mở ở cuối. Thầy cô tạm dừng cho lớp thảo luận, rồi mở trò chơi để kiểm tra nhanh."
    : "<b>👀 Quan sát kĩ</b><br>Cho học sinh ghi lại dụng cụ, cách tiến hành và hiện tượng. Xem xong mở trò chơi để chốt kiến thức.";
  $("#strip").innerHTML = l.v.length > 1 ? l.v.map((x, k) => `<button class="vt" data-k="${k}" aria-current="${k === vi}"><div class="thumb" style="background-image:url('v/${x.id}.jpg')"><span class="badge">${fmt(x.d)}</span>${S.w[x.id] ? '<span class="done">✓</span>' : ""}</div><span>${x.k === "kd" ? "🎬 " : "🧪 "}${esc(x.t)}</span></button>`).join("") : "";
  document.querySelectorAll(".vt").forEach(b => b.onclick = () => { sfx.tap(); pickV(+b.dataset.k, true); });
  const a = document.querySelector('.vt[aria-current=true]'); if (a) a.scrollIntoView({block: "nearest", inline: "center"});
  intro();
}
V.addEventListener("ended", () => {
  const v = L[cur].v[cv]; if (!S.w[v.id]) { S.w[v.id] = 1; save(); }
  toast("Xem xong rồi! Bắt đầu trò chơi nhé 🎮");
  if (matchMedia("(max-width:900px)").matches) $("#game").scrollIntoView({behavior: "smooth"});
});
V.addEventListener("timeupdate", () => { const v = L[cur] && L[cur].v[cv]; if (v && V.duration && V.currentTime / V.duration > .9 && !S.w[v.id]) { S.w[v.id] = 1; save(); } });
$("#back").onclick = () => goHome();
$("#prev").onclick = () => { const j = nb(cur, -1); if (j >= 0) open(j, 0); };
$("#next").onclick = () => { const j = nb(cur, 1); if (j >= 0) open(j, 0); };
function goHome() { V.pause(); stopGame(); show("home"); grid(); }

/* ---------- game ---------- */
let GS = null, TM = null;
const TL = 30;
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function intro() {
  const l = L[cur], v = l.v[cv], all = l.v.reduce((a, x) => a + x.q.length, 0);
  $("#game").innerHTML = `<div class="gh"><h3>🎮 Trò chơi</h3><div class="seg" id="seg"><button data-m="team" aria-pressed="${S.mode === "team"}">2 đội</button><button data-m="solo" aria-pressed="${S.mode === "solo"}">Cả lớp</button></div></div>
   <div class="intro"><div class="big">${v.k === "kd" ? "🎬" : "🧪"}</div><h3 class="bal" style="font-size:19px">${v.q.length} câu hỏi về video này</h3>
   <p>${S.mode === "team" ? "Đội Đỏ và Đội Xanh lần lượt trả lời. Đúng +10 điểm, trả lời trong 10 giây đầu +5 điểm thưởng." : "Cả lớp cùng trả lời. Đúng +10 điểm, nhanh được thưởng thêm."} Mỗi câu ${TL} giây.</p></div>
   <button class="btn block" id="go">▶ Bắt đầu (${v.q.length} câu)</button>
   ${l.v.length > 1 ? `<button class="btn sun block" id="goall">🏆 Thử thách cả bài (${Math.min(all, 10)} câu)</button>` : ""}`;
  document.querySelectorAll("#seg button").forEach(b => b.onclick = () => { S.mode = b.dataset.m; save(); intro(); });
  $("#go").onclick = () => start(v.q.map(q => q));
  const ga = $("#goall"); if (ga) ga.onclick = () => start(shuffle(l.v.flatMap(x => x.q)).slice(0, 10));
}
function start(qs) {
  V.pause();
  GS = {qs: qs.map(q => ({q: q[0], a: q[1], o: shuffle([q[1], q[2], q[3], q[4]]), e: q[5]})), i: 0, sc: [0, 0], ok: 0, turn: 0};
  ask();
}
function stopGame() { clearInterval(TM); TM = null; GS = null; }
function hdr() {
  return S.mode === "team"
    ? `<div class="teams"><div class="team red ${GS.turn === 0 ? "on" : ""}"><div class="n">🔴 Đội Đỏ</div><div class="s">${GS.sc[0]}</div></div><div class="team blue ${GS.turn === 1 ? "on" : ""}"><div class="n">🔵 Đội Xanh</div><div class="s">${GS.sc[1]}</div></div></div>`
    : `<div class="teams" style="grid-template-columns:1fr"><div class="team blue on"><div class="n">⭐ Điểm cả lớp</div><div class="s">${GS.sc[0]}</div></div></div>`;
}
function ask() {
  const g = GS, c = g.qs[g.i]; g.t0 = Date.now(); g.left = TL;
  $("#game").innerHTML = hdr() + `<div class="qn"><span>Câu ${g.i + 1}/${g.qs.length}</span><span>${S.mode === "team" ? (g.turn ? "🔵 Lượt Đội Xanh" : "🔴 Lượt Đội Đỏ") : ""}</span><span id="tl">${TL}s</span></div>
    <div class="timer" id="tb"><i id="ti"></i></div><div class="q">${esc(c.q)}</div>
    <div class="opts">${c.o.map((o, k) => `<button class="opt" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o)}</span></button>`).join("")}</div><div id="after"></div>`;
  document.querySelectorAll(".opt").forEach(b => b.onclick = () => pick(+b.dataset.k));
  clearInterval(TM);
  TM = setInterval(() => {
    g.left = Math.max(0, TL - (Date.now() - g.t0) / 1000);
    const ti = $("#ti"); if (!ti) return clearInterval(TM);
    ti.style.width = (100 * g.left / TL) + "%"; $("#tl").textContent = Math.ceil(g.left) + "s";
    $("#tb").classList.toggle("low", g.left <= 5);
    if (g.left <= 5 && g.left > 0 && Math.ceil(g.left) !== g.lastTick) { g.lastTick = Math.ceil(g.left); sfx.tick(); }
    if (g.left <= 0) pick(-1);
  }, 250);
}
function pick(k) {
  const g = GS; if (!g) return; clearInterval(TM);
  const c = g.qs[g.i], right = k >= 0 && c.o[k] === c.a, el = (Date.now() - g.t0) / 1000;
  document.querySelectorAll(".opt").forEach((b, j) => { b.disabled = true; if (c.o[j] === c.a) b.classList.add("ok"); else if (j === k) b.classList.add("no"); else b.classList.add("dim"); });
  const who = S.mode === "team" ? g.turn : 0;
  let pts = 0;
  if (right) { pts = 10 + (el <= 10 ? 5 : 0); g.sc[who] += pts; g.ok++; sfx.ok(); } else sfx.no();
  const last = g.i === g.qs.length - 1;
  $("#after").innerHTML = `<div class="exp">${right ? `✅ <b>Chính xác! +${pts} điểm</b>` : k < 0 ? `⏰ <b>Hết giờ!</b> Đáp án: <b>${esc(c.a)}</b>` : `❌ <b>Chưa đúng.</b> Đáp án: <b>${esc(c.a)}</b>`}${c.e ? "<br>" + esc(c.e) : ""}</div>
    <button class="btn block" id="nb">${last ? "🏁 Xem kết quả" : "Câu tiếp theo →"}</button>`;
  document.querySelectorAll(".team .s").forEach((e, j) => e.textContent = g.sc[j]);
  $("#nb").onclick = () => { if (last) end(); else { g.i++; if (S.mode === "team") g.turn = 1 - g.turn; ask(); } };
  $("#nb").scrollIntoView({block: "nearest", behavior: "smooth"});
}
function end() {
  const g = GS; let big = "🏆", h, p;
  if (S.mode === "team") {
    if (g.sc[0] > g.sc[1]) { h = "🔴 Đội Đỏ chiến thắng!"; } else if (g.sc[1] > g.sc[0]) { h = "🔵 Đội Xanh chiến thắng!"; } else { h = "Hai đội hòa!"; big = "🤝"; }
    p = `Đỏ ${g.sc[0]} – ${g.sc[1]} Xanh · Đúng ${g.ok}/${g.qs.length} câu`;
  } else {
    const r = g.ok / g.qs.length; big = r === 1 ? "🏆" : r >= .6 ? "🌟" : "💪";
    h = r === 1 ? "Xuất sắc!" : r >= .6 ? "Làm tốt lắm!" : "Cố gắng thêm nhé!"; p = `Đúng ${g.ok}/${g.qs.length} câu · ${g.sc[0]} điểm`;
  }
  $("#game").innerHTML = hdr().replace(/ on"/g, '"') + `<div class="res"><div class="big">${big}</div><h3>${h}</h3><p>${p}</p></div>
    <div class="row2"><button class="btn ghost" id="again">↻ Chơi lại</button>${cv < L[cur].v.length - 1 ? '<button class="btn" id="nv">Video tiếp ›</button>' : nb(cur, 1) >= 0 ? '<button class="btn" id="nl">Bài sau ›</button>' : ""}</div>`;
  sfx.win(); if (g.ok >= g.qs.length * .6) confetti();
  const qs = g.qs.map(x => [x.q, x.a, ...x.o.filter(o => o !== x.a), x.e]); stopGame();
  $("#again").onclick = () => start(qs);
  const nv = $("#nv"); if (nv) nv.onclick = () => pickV(cv + 1, true);
  const nl = $("#nl"); if (nl) nl.onclick = () => open(nb(cur, 1), 0);
}

/* ---------- back button (Android) ---------- */
window.appBack = function () {
  if ($("#lesson").classList.contains("on")) { if (GS) { stopGame(); intro(); } else goHome(); return true; }
  return false;
};
/* ---------- PWA: tải sẵn toàn bộ video để dùng ngoại tuyến (chỉ bản cài từ Safari/Chrome) ---------- */
const PWA = "serviceWorker" in navigator && "caches" in window && (location.protocol === "https:" || location.hostname === "localhost") && location.hostname !== "app.local";
async function offlineBox(run) {
  const b0 = $("#dlall"); if (run && b0) { b0.disabled = true; b0.textContent = "⏳ Đang tải…"; }
  const box = $("#offline"), MC = "media-v1", uv = [...new Set(vids.map(v => v.id))], files = uv.flatMap(id => [`v/${id}.mp4`, `v/${id}.jpg`]);
  const c = await caches.open(MC);
  const have = async () => { let n = 0; for (const f of files) if (await c.match(new URL(f, location.href).href)) n++; return n; };
  let n = await have();
  const draw = (busy) => {
    const done = n >= files.length;
    box.innerHTML = done ? `<p>✅ Đã lưu đủ ${uv.length} video trong máy, dùng được khi không có mạng.</p>`
      : `<button class="btn" id="dlall" ${busy ? "disabled" : ""}>${busy ? "⏳ Đang tải…" : "⬇ Tải toàn bộ video để dùng không cần mạng"}</button>
         <div class="bar"><i style="width:${100 * n / files.length}%"></i></div><p>Đã lưu ${Math.floor(n / 2)}/${uv.length} video. Nên tải khi có Wi-Fi.</p>`;
    const b = $("#dlall"); if (b && !busy) b.onclick = () => offlineBox(true);
  };
  draw(run);
  if (!run) return;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  let fail = 0;
  for (const f of files) {
    const u = new URL(f, location.href).href;
    if (await c.match(u)) continue;
    try { const r = await fetch(u, {cache: "no-store"}); if (!r.ok) throw 0; await c.put(u, r); n++; } catch (e) { fail++; }
    draw(true);
  }
  draw(false);
  if (fail) toast(`Chưa tải được ${fail} tệp. Kiểm tra mạng rồi bấm tải tiếp.`);
}
if (PWA) { navigator.serviceWorker.register("sw.js").catch(() => {}); offlineBox(false).catch(() => {}); }
grades(); tabs(); grid();
