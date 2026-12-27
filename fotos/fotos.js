/* Fotoalbum – erkennt neue Fotos von selbst.
   Fotos liegen in fotos/JAHR/MONAT/ und heißen 01.jpg, 02.jpg … 99.jpg, 100.jpg, 101.jpg …
   Beispiel: fotos/2027/januar/01.jpg erscheint auf fotos/januar-27.html */

const JAHRE = [2026, 2027];
const MONATE = [
  ["januar", "Januar", "winter"], ["februar", "Februar", "winter"], ["maerz", "März", "fruehling"],
  ["april", "April", "fruehling"], ["mai", "Mai", "fruehling"], ["juni", "Juni", "sommer"],
  ["juli", "Juli", "sommer"], ["august", "August", "sommer"], ["september", "September", "herbst"],
  ["oktober", "Oktober", "herbst"], ["november", "November", "herbst"], ["dezember", "Dezember", "winter"]
];
const ZEICHEN = { winter: "❄\uFE0E", fruehling: "✿\uFE0E", sommer: "☀\uFE0E", herbst: "❧\uFE0E" };
const ENDUNGEN = ["jpg", "JPG", "jpeg"];   // .jpg ist die Regel, die anderen werden mitgenommen
const BLOCK = 12;                          // so viele Nummern werden auf einmal geprüft

const seite = (jahr, m) => MONATE[m][0] + "-" + String(jahr).slice(2) + ".html";
const nummer = n => String(n).padStart(2, "0");

/* Gibt es diese Datei? (online: kurze Anfrage ohne Download, am eigenen Computer: Bild laden) */
async function gibtEs(url) {
  if (location.protocol === "file:") {
    return new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = url; });
  }
  for (let versuch = 0; versuch < 3; versuch++) {
    try {
      const r = await fetch(url, { method: "HEAD", cache: "no-cache" });
      if (r.ok) return true;
      if (r.status === 404) return false;
    } catch (e) { /* Netz kurz weg: noch einmal */ }
    await new Promise(w => setTimeout(w, 400 * (versuch + 1)));
  }
  return false;
}
async function suche(jahr, m, n) {
  for (const e of ENDUNGEN) {
    const url = jahr + "/" + MONATE[m][0] + "/" + nummer(n) + "." + e;
    if (await gibtEs(url)) return { url, n };
  }
  return null;
}

/* ---------- Übersicht ---------- */
function uebersicht(ziel) {
  for (const jahr of [...JAHRE].reverse()) {
    const h = document.createElement("h2");
    h.textContent = jahr;
    const reihe = document.createElement("div");
    reihe.className = "monate";
    MONATE.forEach(([, name, zeit], m) => {
      const a = document.createElement("a");
      a.className = "monat " + zeit;
      a.href = seite(jahr, m);
      a.setAttribute("aria-label", name + " " + jahr);
      a.innerHTML = '<div class="titelbild"><span>' + ZEICHEN[zeit] + "</span></div><b>" + name + "</b>";
      reihe.append(a);
      suche(jahr, m, 1).then(f => {
        if (!f) return;
        const t = a.firstChild;
        t.textContent = "";
        t.style.backgroundImage = 'url("' + f.url + '")';
      });
    });
    ziel.append(h, reihe);
  }
}

/* ---------- Monatsseite ---------- */
async function monatsseite(ziel) {
  const jahr = +document.body.dataset.jahr, m = +document.body.dataset.monat - 1;
  const [, name, zeit] = MONATE[m];

  const nav = document.querySelector("nav");
  const nachbar = (d, vor, nach) => {
    const i = jahr * 12 + m + d, j = Math.floor(i / 12), mm = i % 12;
    const a = document.createElement("a");
    a.textContent = vor + MONATE[mm][1] + nach;
    if (JAHRE.includes(j)) a.href = seite(j, mm); else a.className = "leerplatz";
    return a;
  };
  nav.prepend(nachbar(-1, "‹ ", ""));
  nav.append(nachbar(1, "", " ›"));

  const fotos = [], figuren = [];
  let spalten = 0;
  const wieViele = () => Math.max(2, Math.min(4, Math.floor(ziel.clientWidth / 290)));

  function ordne() {                       // Fotos der Reihe nach von links nach rechts verteilen
    spalten = wieViele();
    const s = Array.from({ length: spalten }, () => {
      const d = document.createElement("div"); d.className = "spalte"; return d;
    });
    figuren.forEach((f, i) => s[i % spalten].append(f));
    ziel.replaceChildren(...s);
  }
  function neuerPlatz(foto) {              // Platzhalter anlegen, das Foto ersetzt ihn
    const i = fotos.push(foto) - 1;
    const fig = document.createElement("figure"), img = new Image();
    fig.className = "laedt";
    fig.dataset.nr = nummer(foto.n);
    fig.tabIndex = 0;
    img.loading = "lazy";
    img.alt = name + " " + jahr + ", Foto " + foto.n;
    img.onload = () => { fig.className = ""; };
    img.src = foto.url;
    fig.append(img);
    fig.onclick = () => zeige(i);
    fig.onkeydown = e => { if (e.key === "Enter") { e.stopPropagation(); zeige(i); } };
    figuren.push(fig);
    ziel.children[i % spalten].append(fig);
  }

  ordne();
  addEventListener("resize", () => { if (fotos.length && wieViele() !== spalten) ordne(); });

  /* Großansicht */
  const gross = document.createElement("div");
  gross.id = "gross";
  gross.innerHTML = '<button id="zu" aria-label="Schließen">✕</button><button id="zurueck" aria-label="Zurück">‹</button>' +
    '<img alt=""><button id="vor" aria-label="Weiter">›</button><div id="zahl"></div>';
  document.body.append(gross);
  const bild = gross.querySelector("img"), zahl = gross.querySelector("#zahl");
  let jetzt = 0;
  function zeige(i) {
    jetzt = (i + fotos.length) % fotos.length;
    bild.src = fotos[jetzt].url;
    zahl.textContent = (jetzt + 1) + " / " + fotos.length;
    gross.classList.add("offen");
  }
  const zu = () => gross.classList.remove("offen");
  gross.querySelector("#vor").onclick = () => zeige(jetzt + 1);
  gross.querySelector("#zurueck").onclick = () => zeige(jetzt - 1);
  gross.querySelector("#zu").onclick = zu;
  gross.onclick = e => { if (e.target === gross) zu(); };
  addEventListener("keydown", e => {
    if (!gross.classList.contains("offen")) return;
    if (e.key === "ArrowRight") zeige(jetzt + 1);
    if (e.key === "ArrowLeft") zeige(jetzt - 1);
    if (e.key === "Escape") zu();
  });
  let startX = null;
  gross.addEventListener("touchstart", e => { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  gross.addEventListener("touchend", e => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) zeige(jetzt + (dx < 0 ? 1 : -1));
    startX = null;
  });

  /* Fotos suchen: weiter, solange im letzten Zwölferblock noch etwas war */
  for (let start = 1; ; start += BLOCK) {
    const block = await Promise.all(Array.from({ length: BLOCK }, (_, k) => suche(jahr, m, start + k)));
    const da = block.filter(Boolean);
    da.forEach(neuerPlatz);
    if (!da.length) break;
  }
  if (!fotos.length) {
    ziel.innerHTML = '<div class="leer"><div class="zeichen">' + ZEICHEN[zeit] + "</div><div>Noch keine Fotos</div></div>";
  }
}

const u = document.getElementById("jahre"), g = document.getElementById("galerie");
if (u) uebersicht(u);
if (g) monatsseite(g);
