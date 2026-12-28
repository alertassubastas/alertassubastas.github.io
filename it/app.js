// Sottostima — logica della pagina (senza librerie).
const $ = (s, el = document) => el.querySelector(s);
const euro = (n) => (n == null ? "—" : `${Math.round(n).toLocaleString("it-IT")} €`);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const scheda = (id) => `https://pvp.giustizia.it/pvp/it/detail_annuncio.page?idAnnuncio=${encodeURIComponent(id)}`;
const dataIt = (iso) => (iso ? new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) : "—");
const classeVoto = (v) => (v >= 70 ? "va" : v >= 50 ? "vm" : "vb");
const DISP = { L: ["Libero", "lib"], O: ["Occupato", "occ"], I: ["In liberazione", ""], N: ["", ""] };
const GRUPPO = { casa: "Casa", box: "Box/posto auto", commerciale: "Commerciale", terreno: "Terreno", altro: "Altro" };
const params = new URLSearchParams(location.search);

// ── Pro: con il link del conto si vedono i dati completi ──
let TOKEN = null, PRO = false;
try { if (params.get("t")) { localStorage.setItem("sottostima_t", params.get("t")); const u = new URL(location.href); u.searchParams.delete("t"); history.replaceState(null, "", u); } TOKEN = localStorage.getItem("sottostima_t") || params.get("t"); } catch { TOKEN = params.get("t"); }
const LUCCHETTO = "Stima del perito, voto, libero/occupato, rischi e scheda ufficiale con avviso di vendita e perizia: solo Pro";
async function controllaPro() {
  if (!TOKEN) return false;
  try { await proGet("/api/pro/io"); PRO = true; }
  catch (e) { if (/dispositivi/.test(e.message)) { setTimeout(() => alert(e.message), 300); }
    else if (/Pro/.test(e.message)) { try { localStorage.removeItem("sottostima_t"); } catch {} TOKEN = null; } }
  if (PRO) {
    document.body.classList.add("pro");
    document.querySelectorAll('.barra a[href="#iscriviti"]').forEach((a) => { a.textContent = "✓ Pro · il mio conto"; a.href = `conto.html?t=${encodeURIComponent(TOKEN)}`; });
  }
  return PRO;
}
let DISPOSITIVO = null;
try { DISPOSITIVO = localStorage.getItem("sottostima_d"); if (!DISPOSITIVO) { DISPOSITIVO = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("sottostima_d", DISPOSITIVO); } } catch {}
const proGet = (rotta) => chiama(`${rotta}${rotta.includes("?") ? "&" : "?"}t=${encodeURIComponent(TOKEN)}&d=${encodeURIComponent(DISPOSITIVO || "")}`);

// ── indirizzo del servizio (avvisi, pagamenti) ──
let API = null;
async function api() {
  if (API !== null) return API;
  if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return (API = "");
  try {
    const r = await fetch(`/url-it.json?t=${Date.now()}`, { cache: "no-store" });
    API = (await r.json()).url.replace(/\/+$/, "");
  } catch { API = ""; }
  return API;
}
async function chiama(rotta, opzioni = {}) {
  const base = await api();
  const r = await fetch(base + rotta, { ...opzioni, headers: { "Content-Type": "application/json", ...(opzioni.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.errore || "Servizio non raggiungibile, riprova tra poco");
  return j;
}

// ── comparsa allo scorrimento e contatori ──
const oss = new IntersectionObserver((voci) => {
  for (const v of voci) if (v.isIntersecting) { v.target.classList.add("vista"); oss.unobserve(v.target); }
}, { threshold: 0.12 });
document.querySelectorAll(".rivela").forEach((el) => oss.observe(el));

function conta(el) {
  const fine = Number(String(el.dataset.conta).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(fine)) return;
  const t0 = performance.now();
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / 1600);
    el.textContent = Math.round(fine * (1 - Math.pow(1 - k, 3))).toLocaleString("it-IT");
    if (k < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
document.querySelectorAll("[data-conta]").forEach(conta);

// ── mappa d'Italia fatta di aste ──
async function mappa() {
  const c = $("#mappa");
  if (!c) return;
  const punti = await (await fetch("dati/punti.json")).json().catch(() => []);
  const ctx = c.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = c.width, H = c.height;
  c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
  const lat0 = 36.4, lat1 = 47.2, lon0 = 6.5, lon1 = 18.6;
  const k = Math.cos((42 * Math.PI) / 180);
  const sx = (W - 30) / ((lon1 - lon0) * k), sy = (H - 30) / (lat1 - lat0);
  const s = Math.min(sx, sy);
  const ox = (W - (lon1 - lon0) * k * s) / 2, oy = (H - (lat1 - lat0) * s) / 2;
  const xy = ([la, lo]) => [ox + (lo - lon0) * k * s, oy + (lat1 - la) * s];
  const colore = () => "240,198,116";
  const ordine = [...punti].sort(() => Math.random() - 0.5);
  const lucciole = punti.slice(0, 60).map((p) => ({ p, f: Math.random() * Math.PI * 2 }));
  let n = 0;
  const base = document.createElement("canvas");
  base.width = c.width; base.height = c.height;
  const b = base.getContext("2d"); b.scale(dpr, dpr);
  const disegna = (t) => {
    const lotto = Math.max(120, Math.round(ordine.length / 70));
    b.globalCompositeOperation = "lighter";
    for (let i = 0; i < lotto && n < ordine.length; i++, n++) {
      const p = ordine[n];
      const [x, y] = xy(p);
      b.fillStyle = `rgba(${colore()},0.5)`;
      b.beginPath(); b.arc(x, y, 1.2, 0, Math.PI * 2); b.fill();
    }
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(base, 0, 0, W, H);
    for (const l of lucciole) {
      const [x, y] = xy(l.p);
      const a = 0.35 + 0.35 * Math.sin(t / 600 + l.f);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, `rgba(57,217,138,${a})`); g.addColorStop(1, "rgba(57,217,138,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches || n < ordine.length) requestAnimationFrame(disegna);
  };
  requestAnimationFrame(disegna);
}

// ── schede ──
function cartaBloccata(x) {
  const barra = x.sc != null ? Math.max(4, Math.min(100, x.sc)) : 0;
  return `<a class="carta bloccata" href="#prezzi">
    <div class="testa"><div><div class="luogo">${esc(x.c || x.p)}${x.s ? ` (${esc(x.s)})` : ""} · ${esc(x.r || "")}</div></div><span class="voto bloccato" title="Voto: solo Pro">🔒</span></div>
    <h3>${esc(GRUPPO[x.g] || "Immobile")}${x.mq ? ` di ${Math.round(x.mq)} m²` : ""} a ${esc(x.c || x.p)}</h3>
    <div class="prezzi"><span class="prezzo">${euro(x.e)}</span>${x.sc > 0 ? `<span class="sconto">−${x.sc}%</span>` : ""}</div>
    ${x.sc != null ? `<div class="barretta" title="Sconto sulla stima del perito"><i data-w="${barra}"></i></div>` : ""}
    <div class="etichette">${x.mq ? `<span>${Math.round(x.mq)} m²</span>` : ""}<span>${GRUPPO[x.g] || ""}</span><span>Asta ${dataIt(x.d)}</span></div>
    <p class="motivo lock">🔒 ${LUCCHETTO}</p>
  </a>`;
}
function carta(x) {
  if (!x.i) return cartaBloccata(x);
  const [disp, cls] = DISP[x.di] || ["", ""];
  const barra = x.sc != null ? Math.max(4, Math.min(100, x.sc)) : 0;
  return `<a class="carta" href="${scheda(x.i)}" target="_blank" rel="noopener">
    <div class="testa"><div><div class="luogo">${esc(x.c || x.p)}${x.s ? ` (${esc(x.s)})` : ""} · ${esc(x.r || "")}</div></div><span class="voto ${classeVoto(x.v)}" title="Voto da 0 a 100">${x.v ?? "–"}</span></div>
    <h3>${esc(x.t)}</h3>
    <div class="prezzi"><span class="prezzo">${euro(x.e)}</span>${x.st ? `<span class="stima">${euro(x.st)}</span>` : ""}${x.sc > 0 ? `<span class="sconto">−${x.sc}%</span>` : ""}</div>
    ${x.sc != null ? `<div class="barretta" title="Sconto sulla stima del perito"><i data-w="${barra}"></i></div>` : ""}
    <div class="etichette">${disp ? `<span class="${cls}">${disp}</span>` : ""}${x.mq ? `<span>${Math.round(x.mq)} m²</span>` : ""}${x.mq && x.e ? `<span>${euro(x.e / x.mq)}/m²</span>` : ""}<span>${GRUPPO[x.g] || ""}</span><span>Asta ${dataIt(x.d)}</span>${x.m ? "<span>Online</span>" : ""}</div>
    ${x.pr ? `<p class="motivo">✓ ${esc(x.pr)}</p>` : ""}${x.co ? `<p class="motivo neg">! ${esc(x.co)}</p>` : ""}
  </a>`;
}
function animaBarre(el) {
  requestAnimationFrame(() => el.querySelectorAll(".barretta i").forEach((i) => (i.style.width = `${i.dataset.w}%`)));
}
function riga(x) {
  if (!x.i) return `<a class="riga" href="#prezzi"><span class="voto bloccato" title="Voto: solo Pro">🔒</span>
    <span class="riga-testo"><b>${esc(x.c || x.p)}${x.s ? ` (${esc(x.s)})` : ""}</b> · ${esc(GRUPPO[x.g] || "Immobile")}${x.mq ? ` · ${Math.round(x.mq)} m²` : ""} · asta ${dataIt(x.d)}</span>
    <span class="riga-prezzo">${euro(x.e)}${x.sc > 0 ? `<small>−${x.sc}% sulla stima</small>` : ""}</span></a>`;
  return `<a class="riga" href="${scheda(x.i)}" target="_blank" rel="noopener"><span class="voto ${classeVoto(x.v)}">${x.v ?? "–"}</span>
    <span class="riga-testo"><b>${esc(x.c || x.p)}${x.s ? ` (${esc(x.s)})` : ""}</b> · ${esc(x.t)} ${x.di === "L" ? "· <b style='color:#39d98a'>libero</b>" : ""} · asta ${dataIt(x.d)}</span>
    <span class="riga-prezzo">${euro(x.e)}${x.sc > 0 ? `<small>−${x.sc}% sulla stima</small>` : ""}</span></a>`;
}

// leggera inclinazione 3D delle schede
document.addEventListener("pointermove", (e) => {
  const c = e.target.closest?.(".griglia .carta");
  if (!c || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = c.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  c.style.transform = `translateY(-5px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
});
document.addEventListener("pointerout", (e) => { const c = e.target.closest?.(".griglia .carta"); if (c) c.style.transform = ""; });

// ── dati principali ──
let TOP = null;
async function principali() {
  TOP = await (await fetch("dati/top.json")).json();
  if (await controllaPro()) { try { Object.assign(TOP, await proGet("/api/pro/top")); } catch {} }
  if (!PRO) {
    const fc = $("#form-cerca");
    fc.liberi.disabled = true; fc.ordina.disabled = true;
    fc.liberi.closest("label")?.insertAdjacentHTML("beforeend", " <small class='lock-mini'>🔒 Pro</small>");
    fc.ordina.closest("label")?.insertAdjacentHTML("afterbegin", "<small class='lock-mini'>🔒 Pro · </small>");
    const h = $("#cerca h2"); if (h) h.textContent = "Dai un'occhiata alla tua regione";
  } else { const h = $("#cerca h2"); if (h) h.textContent = "Tutte le aste della tua regione"; }
  // nastro
  const voci = TOP.nuove.map((x) => `<a href="${x.i ? scheda(x.i) : "#prezzi"}"${x.i ? ' target="_blank" rel="noopener"' : ""}>🔔 ${esc(x.c || x.p)}${x.s ? ` (${esc(x.s)})` : ""} · ${euro(x.e)}${x.sc > 0 ? ` <b>−${x.sc}%</b>` : ""}</a>`).join("");
  $("#nastro").innerHTML = voci + voci;
  // filtri e griglia
  const gruppi = [...new Set(["casa", ...TOP.migliori.map((x) => x.g)])].filter((g) => TOP.migliori.some((x) => x.g === g)).concat("tutte");
  $("#filtri-top").innerHTML = gruppi.map((g, i) => `<button type="button" data-g="${g}" class="${i ? "" : "attivo"}">${g === "tutte" ? "Tutte" : GRUPPO[g] || g}</button>`).join("");
  const mostra = (g) => {
    const l = TOP.migliori.filter((x) => g === "tutte" || x.g === g).slice(0, 12);
    $("#griglia-top").innerHTML = l.map(carta).join("") || "<p class='carica'>Nessuna asta.</p>";
    animaBarre($("#griglia-top"));
  };
  $("#filtri-top").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $("#filtri-top .attivo")?.classList.remove("attivo"); b.classList.add("attivo"); mostra(b.dataset.g);
  });
  mostra(gruppi[0]);
  const es = TOP.migliori.find((x) => x.g === "casa") || TOP.migliori[0];
  if (es) { $("#esempio").innerHTML = carta(es); animaBarre($("#esempio")); }
  // regioni nei menu
  const opz = TOP.regioni.map((r) => `<option value="${esc(r.nome)}">${esc(r.nome)} (${r.n})</option>`).join("");
  $("#sel-regione").insertAdjacentHTML("beforeend", opz);
  $("#iscr-regione").insertAdjacentHTML("beforeend", TOP.regioni.map((r) => `<option value="${esc(r.nome)}">${esc(r.nome)}</option>`).join(""));
  const pre = params.get("regione");
  if (pre) { $("#sel-regione").value = pre; $("#iscr-regione").value = pre; cerca(); }
}

// ── ricerca per regione ──
let DATI = [], visibili = 30;
const cacheReg = new Map();
async function cerca(cambioRegione = true) {
  const f = $("#form-cerca");
  const reg = f.regione.value;
  if (!reg) { $("#risultati").innerHTML = ""; return; }
  if (cambioRegione) {
    if (!cacheReg.has(reg)) {
      $("#risultati").innerHTML = "<p class='carica'>Carico…</p>";
      const gratis = async () => { const r = await fetch(`dati/${slug(reg)}.json`); if (!r.ok) throw new Error(); return r.json(); };
      try { cacheReg.set(reg, PRO ? await proGet(`/api/pro/regione?r=${encodeURIComponent(reg)}`).catch(gratis) : await gratis()); }
      catch { $("#risultati").innerHTML = "<p class='carica'>Dati non disponibili al momento, riprova tra poco.</p>"; return; }
    }
    const prov = [...new Set(cacheReg.get(reg).map((x) => x.p).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
    f.provincia.innerHTML = `<option value="">Tutte</option>` + prov.map((p) => `<option>${esc(p)}</option>`).join("");
    visibili = 30;
  }
  const max = Number(f.max.value) || null;
  DATI = cacheReg.get(reg).filter((x) => (!f.gruppo.value || x.g === f.gruppo.value) && (!f.provincia.value || x.p === f.provincia.value) && (!max || (x.e && x.e <= max)) && (!PRO || !f.liberi.checked || x.di === "L"));
  if (!PRO) { disegnaRisultati(); return; }
  const o = f.ordina.value;
  DATI.sort(o === "sconto" ? (a, b) => (b.sc ?? -99) - (a.sc ?? -99) : o === "prezzo" ? (a, b) => (a.e ?? 1e12) - (b.e ?? 1e12) : o === "data" ? (a, b) => String(a.d).localeCompare(String(b.d)) : (a, b) => (b.v ?? 0) - (a.v ?? 0));
  disegnaRisultati();
}
function disegnaRisultati() {
  if (!PRO) {
    const campione = DATI.slice(0, 12);
    const totReg = TOP?.regioni?.find((r) => r.nome === $("#form-cerca").regione.value)?.n;
    $("#risultati").innerHTML = DATI.length ? `<p class="sotto">${totReg ? `${totReg.toLocaleString("it-IT")} aste aperte in regione · ` : ""}ne vedi ${campione.length} a caso</p>` + campione.map(riga).join("") + `<div class="cta-box"><div><b>Vuoi vederle tutte e capire quali conviene davvero?</b> Con Pro le vedi tutte, ordinate per voto, con stima del perito, libero/occupato, rischi e la scheda ufficiale con avviso di vendita e perizia.</div><a class="btn btn-oro" href="#prezzi">Sblocca con Pro</a></div>` : `<p class="carica">Nessuna nel campione gratuito.</p><div class="cta-box"><div><b>Con Pro cerchi tra tutte le ${totReg ? totReg.toLocaleString("it-IT") : ""} aste della regione</b>, con stima, stato e scheda ufficiale.</div><a class="btn btn-oro" href="#prezzi">Sblocca con Pro</a></div>`;
    $("#altri").hidden = true;
    return;
  }
  $("#risultati").innerHTML = DATI.length ? `<p class="sotto">${DATI.length.toLocaleString("it-IT")} aste trovate</p>` + DATI.slice(0, visibili).map(riga).join("") : "<p class='carica'>Nessuna asta con questi filtri.</p>";
  $("#altri").hidden = DATI.length <= visibili;
}
$("#form-cerca").addEventListener("change", (e) => cerca(e.target.name === "regione"));
$("#form-cerca").addEventListener("submit", (e) => { e.preventDefault(); cerca(false); });
$("#altri").addEventListener("click", () => { visibili += 30; disegnaRisultati(); });

// ── iscrizione / abbonamento ──
let INFO = null;
async function info() {
  try { INFO = await chiama("/api/info"); } catch { INFO = null; return; }
  const m = String(INFO.prezzo).match(/^([\d.,]+\s*€)\s*(.*)$/);
  if (m) $("#cifra").innerHTML = `${esc(m[1])}<small>${m[2] ? "/" + esc(m[2].replace(/^al\s+/, "")) : ""}</small>`;
  const dopo = $("#dopo");
  if (dopo) { dopo.hidden = !INFO.dopo; if (INFO.dopo) dopo.textContent = `per i primi ${INFO.mesiLancio} mesi, poi ${INFO.dopo.replace(/\s*al\s+mese$/, "/mese")} · IVA inclusa`; }
  // Prima i posti gratis di lancio; finiti quelli, l'abbonamento a pagamento.
  if (!INFO.gratis?.aperta && INFO.attivo) {
    document.querySelectorAll('a[href="#iscriviti"]').forEach((a) => { a.textContent = a.textContent.replace(/\s*gratis$/i, ""); });
    $("#iscr-occhiello").textContent = INFO.prova ? `${INFO.prova} giorni gratis` : "Avvisi Pro";
    $("#btn-iscr").textContent = INFO.prova ? `Prova ${INFO.prova} giorni gratis` : `Abbonati · ${INFO.prezzo}${INFO.dopo ? ` (primi ${INFO.mesiLancio} mesi)` : ""}`;
    $("#btn-piano").textContent = INFO.prova ? `Prova ${INFO.prova} giorni gratis` : "Abbonati";
    $("#iscr-testo").textContent = "Paghi in sicurezza con Stripe. Subito dopo imposti le tue ricerche e da domani mattina ricevi gli avvisi.";
    $("#lab-recesso").hidden = false; $("#form-iscr").recesso.required = true;
  } else if (INFO.gratis?.aperta) {
    $("#lab-recesso").hidden = true; $("#form-iscr").recesso.required = false;
    $("#nastrino").textContent = `Gratis per i primi ${INFO.gratis.liberi}`;
    $("#btn-piano").textContent = "Prova gratis";
    $("#iscr-occhiello").textContent = `Lancio · restano ${INFO.gratis.liberi} posti gratis`;
    $("#nota-prova").hidden = false;
    const ph = $("#posti-hero");
    if (ph) { ph.hidden = false; ph.innerHTML = `<b>Lancio:</b> restano <b>${INFO.gratis.liberi} posti gratis</b> su 25, senza carta. Poi ${esc(INFO.prezzo)}${INFO.dopo ? ` i primi ${INFO.mesiLancio} mesi` : ""}.`; }
  }
}
$("#form-iscr").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, esito = $("#esito"), btn = $("#btn-iscr");
  esito.className = "esito"; esito.textContent = "Un attimo…"; btn.disabled = true;
  const ricerca = {
    nome: [f.regione.value || "Tutta Italia", f.gruppo.value ? GRUPPO[f.gruppo.value] : "", f.max.value ? `fino a ${euro(Number(f.max.value))}` : ""].filter(Boolean).join(" · "),
    regioni: f.regione.value ? [f.regione.value] : [],
    gruppi: f.gruppo.value ? [f.gruppo.value] : [],
    prezzoMax: f.max.value || null,
  };
  try {
    if (!INFO) await info();
    if (!INFO) {
      esito.className = "esito ko";
      esito.innerHTML = 'Il servizio di iscrizione è in pausa per qualche minuto. Intanto ricevi 5 aste al giorno, gratis, sul <a href="https://t.me/sottostima" target="_blank" rel="noopener">canale Telegram</a>.';
      return;
    }
    if (INFO.attivo && !INFO.gratis?.aperta) {
      sessionStorage.setItem("ricerca", JSON.stringify(ricerca));
      const r = await chiama("/api/checkout", { method: "POST", body: JSON.stringify({ email: f.email.value, recesso: f.recesso.checked }) });
      location.href = r.url;
      return;
    }
    await chiama("/api/prova", { method: "POST", body: JSON.stringify({ email: f.email.value, consenso: f.consenso.checked, ricerca }) });
    esito.className = "esito ok";
    esito.textContent = "Fatto! Controlla la posta: ti abbiamo mandato il link per completare le ricerche (guarda anche nello spam).";
    f.reset();
  } catch (err) {
    esito.className = "esito ko"; esito.textContent = err.message;
  } finally { btn.disabled = false; }
});

principali().catch(() => { $("#griglia-top").innerHTML = "<p class='carica'>Dati non disponibili al momento.</p>"; });
mappa();
info();
