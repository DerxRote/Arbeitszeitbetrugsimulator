// Arbeitszeitbetrugssimulator 3000
// Alles läuft im Browser. Der Zustand (Stempelzeit, Biere, Gölb, Stempelkarte) liegt in einem Cookie,
// damit er nach dem Schließen des Browsers noch da ist, bis ausgestempelt wird.
"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const COOKIE = "azbs";
  const EGGS = ["chef", "leet", "konami", "plate", "kick", "beer10", "goelbbier", "kurz"];
  const DAY = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

  // ---------- Zustand ----------
  // i = eingestempelt seit (ms), k = Gölb seit (ms), u = Gölb gültig bis (ms, nur bei Thors Bier),
  // p = Gölb-Zeit vorher (ms, zählt nicht), b = Biere, c = Stempelkarte, e = gefundene Ostereier, m = Ton aus
  let state = { i: null, k: null, u: null, p: 0, b: 0, c: [], e: [], m: 0, t: "n" }; // t = Aussehen: n normal, i Irland, f FCA

  function load() {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(COOKIE + "="));
    if (!raw) return;
    try {
      const s = JSON.parse(decodeURIComponent(raw.slice(COOKIE.length + 1)));
      state = {
        i: typeof s.i === "number" ? s.i : null,
        k: typeof s.k === "number" ? s.k : null,
        u: typeof s.u === "number" ? s.u : null,
        p: typeof s.p === "number" && s.p > 0 ? s.p : 0,
        b: Math.max(0, Math.min(999, s.b | 0)),
        c: Array.isArray(s.c) ? s.c.slice(-6) : [],
        e: Array.isArray(s.e) ? s.e.filter((x) => EGGS.includes(x)) : [],
        m: s.m ? 1 : 0,
        t: ["n", "i", "f"].includes(s.t) ? s.t : "n",
      };
    } catch { /* kaputtes Cookie: von vorn */ }
  }
  function save() {
    const v = encodeURIComponent(JSON.stringify(state));
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE}=${v}; Max-Age=31536000; Path=/; SameSite=Strict${secure}`;
  }

  // ---------- Ton (wird im Browser erzeugt, keine Dateien) ----------
  let ctx;
  function audio() {
    if (state.m) return null;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch { return null; }
  }
  function noise(a, dur, freq, q, gain, type = "bandpass", when = 0) {
    const t = a.currentTime + when;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }
  function tone(a, freq, dur, gain, type = "sine", when = 0, slide = 0) {
    const t = a.currentTime + when;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const sfx = {
    punch() { const a = audio(); if (!a) return; noise(a, 0.06, 2400, 1.2, 0.6); tone(a, 120, 0.18, 0.5, "triangle", 0.02, 50); noise(a, 0.12, 700, 0.8, 0.5, "bandpass", 0.09); tone(a, 1800, 0.25, 0.08, "sine", 0.1); },
    beer() { const a = audio(); if (!a) return; tone(a, 900, 0.07, 0.35, "sine", 0, 260); noise(a, 0.05, 1500, 1, 0.5, "bandpass", 0.01); noise(a, 0.6, 5200, 0.6, 0.3, "highpass", 0.06); [523, 659, 784].forEach((f, i) => tone(a, f, 0.3, 0.06, "sine", 0.35 + i * 0.07)); },
    minus() { const a = audio(); if (!a) return; tone(a, 300, 0.12, 0.15, "triangle", 0, 140); },
    paper() { const a = audio(); if (!a) return; for (let i = 0; i < 5; i++) noise(a, 0.05, 3000 + i * 400, 1, 0.25, "bandpass", i * 0.04); tone(a, 90, 0.15, 0.4, "sine", 0.2, 40); },
    bell() { const a = audio(); if (!a) return; [0, 0.18, 0.36].forEach((w) => { tone(a, 1320, 0.6, 0.12, "sine", w); tone(a, 1980, 0.4, 0.05, "sine", w); }); },
    clank() { const a = audio(); if (!a) return; tone(a, 210, 0.3, 0.35, "square", 0, 80); noise(a, 0.2, 900, 2, 0.4); },
    thunder() { const a = audio(); if (!a) return; noise(a, 0.08, 3000, 0.5, 0.7, "highpass"); noise(a, 1.8, 120, 0.7, 1.2, "lowpass", 0.05); noise(a, 1.2, 70, 0.7, 0.9, "lowpass", 0.5); tone(a, 900, 0.07, 0.25, "sine", 0.9, 260); },
    fanfare() { const a = audio(); if (!a) return; [523, 659, 784, 1047].forEach((f, i) => tone(a, f, 0.25, 0.15, "square", i * 0.12)); },
  };

  // ---------- Hilfen ----------
  const pad = (n) => String(n).padStart(2, "0");
  const hm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const dayLabel = (ts) => { const d = new Date(ts); return `${DAY[d.getDay()]} ${pad(d.getDate())}.`; };
  function hours(ms) { return (ms / 3600000).toFixed(2).replace(".", ","); }
  // Thors Gölb läuft nach einer Woche von selbst ab
  function expireGoelb(now) {
    if (state.k && state.u && now >= state.u) {
      state.p += state.u - state.k;
      state.k = null; state.u = null;
      save();
      renderStatic();
      toast("Gölb abgelaufen", "Thors Woche ist um. Die Arbeitszeit läuft wieder.");
    }
  }
  // Arbeitszeit ohne Gölb-Zeit: solange der Gölb aktiv ist, bleibt der Zähler stehen
  function worked(now) {
    if (!state.i) return 0;
    expireGoelb(now);
    const sick = state.p + (state.k ? now - state.k : 0);
    return Math.max(0, now - state.i - sick);
  }

  let toastTimer;
  function toast(title, text, ms = 3800) {
    const t = $("toast");
    t.replaceChildren();
    const b = document.createElement("b");
    b.textContent = title;
    t.append(b, document.createTextNode(text || ""));
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms);
  }

  function egg(id, title, text) {
    const fresh = !state.e.includes(id);
    if (fresh) { state.e.push(id); save(); renderEggs(); }
    toast((fresh ? "🥚 " : "") + title, text, 4500);
    if (fresh) sfx.fanfare();
  }
  function renderEggs() { $("eggCount").textContent = state.e.length; }

  // ---------- Zählwerke ----------
  function buildOdo(el, pattern) {
    el.replaceChildren();
    const digits = [];
    [...pattern].forEach((ch, i) => {
      if (ch === ":") {
        const s = document.createElement("span"); s.className = "sep"; s.textContent = ":"; el.append(s);
      } else {
        const d = document.createElement("span");
        d.className = "d" + (i % 5 === 1 ? " lag" : i % 7 === 3 ? " lag2" : "");
        const inner = document.createElement("span");
        inner.textContent = "0";
        d.append(inner);
        el.append(d);
        digits.push(d);
      }
    });
    return digits;
  }
  function setOdo(digits, str) {
    [...str].forEach((ch, i) => {
      const d = digits[i];
      const s = d.firstChild;
      if (s.textContent !== ch) {
        s.textContent = ch;
        d.classList.remove("roll"); void d.offsetWidth; d.classList.add("roll");
      }
    });
  }
  const timerDigits = buildOdo($("timer"), "00:00:00");
  const beerDigits = buildOdo($("beerOdo"), "000");

  // ---------- Zifferblatt ----------
  (function buildDial() {
    const g = $("ticks");
    const NS = "http://www.w3.org/2000/svg";
    for (let i = 0; i < 60; i++) {
      const big = i % 5 === 0;
      const a = (i * 6 - 90) * Math.PI / 180;
      const r1 = big ? 77 : 82, r2 = 87;
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", 100 + r1 * Math.cos(a)); l.setAttribute("y1", 100 + r1 * Math.sin(a));
      l.setAttribute("x2", 100 + r2 * Math.cos(a)); l.setAttribute("y2", 100 + r2 * Math.sin(a));
      l.setAttribute("class", big ? "tick big" : "tick");
      g.append(l);
      if (big) {
        const t = document.createElementNS(NS, "text");
        const n = i === 0 ? 12 : i / 5;
        // die 4 hängt etwas schief, wie bei alten Uhren
        const r = 66 + (n === 4 ? 2 : 0);
        t.setAttribute("x", 100 + r * Math.cos(a)); t.setAttribute("y", 100 + r * Math.sin(a));
        t.setAttribute("class", "num deko");
        t.dataset.n = n;
        if (n === 4) t.setAttribute("transform", `rotate(12 ${100 + r * Math.cos(a)} ${100 + r * Math.sin(a)})`);
        t.textContent = n;
        g.append(t);
      }
    }
  })();

  let lastSecDeg = -1;
  function renderDial(now) {
    const d = new Date(now);
    const s = d.getSeconds(), m = d.getMinutes(), h = d.getHours();
    const secDeg = (h * 3600 + m * 60 + s) * 6;
    const sec = $("handSec");
    sec.classList.toggle("jump", secDeg < lastSecDeg);
    if (secDeg !== lastSecDeg) { sec.style.transform = `rotate(${secDeg}deg)`; lastSecDeg = secDeg; }
    $("handMin").style.transform = `rotate(${m * 6 + s * 0.1}deg)`;
    $("handHour").style.transform = `rotate(${(h % 12) * 30 + m * 0.5}deg)`;
    $("dialDate").textContent = `${DAY[d.getDay()].toUpperCase()} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
  }

  // ---------- Anzeige ----------
  let glitchUntil = 0;
  function render() {
    const now = Date.now();
    renderDial(now);

    const win = $("window");
    let elapsed = worked(now);
    tickCard(now);
    let h = Math.floor(elapsed / 3600000);
    if (h > 99) h = 99;
    const str = `${pad(h)}:${pad(Math.floor(elapsed / 60000) % 60)}:${pad(Math.floor(elapsed / 1000) % 60)}`;
    if (now < glitchUntil) setOdo(timerDigits, ["0815", "4711", "E7RR", "8888"][Math.floor(now / 120) % 4].padEnd(6, "8"));
    else setOdo(timerDigits, str.replace(/:/g, ""));

    win.classList.toggle("on", !!state.i);
    const overtime = state.i && elapsed > 10 * 3600000 && !state.k;
    win.classList.toggle("alarm", !!overtime);
    let status;
    if (now < glitchUntil) status = "STÖRUNG – BITTE KLOPFEN";
    else if (state.k) status = "KRANK GEMELDET SEIT " + hm(state.k);
    else if (overtime) status = "§ 3 ARBZG! GEH HEIM!";
    else if (state.i) status = "EINGESTEMPELT UM " + hm(state.i);
    else status = "AUSGESTEMPELT";
    $("status").textContent = status;
    $("winLabel").textContent = state.k ? "ARBEITSZEIT (ANGEHALTEN)" : "ARBEITSZEIT";
    $("sickStamp").hidden = !state.k;

    // Freitag ab 13 Uhr
    const d = new Date(now);
    $("friday").hidden = !(d.getDay() === 5 && d.getHours() >= 13);
  }

  function renderStatic() {
    setOdo(beerDigits, String(Math.min(999, state.b)).padStart(3, "0"));
    $("punchLabel").textContent = state.i ? "Ausstempeln" : "Einstempeln";
    $("punch").classList.toggle("out", !!state.i);
    $("goelb").classList.toggle("active", !!state.k);
    $("goelbSub").textContent = state.k ? "wieder gesund" : "holen";
    $("goelbPaper").hidden = !state.k;
    if (state.k) $("goelbSince").textContent = `${dayLabel(state.k)} ${hm(state.k)} Uhr`;
    $("goelbUntilLine").hidden = !state.u;
    if (state.u) $("goelbUntil").textContent = `${dayLabel(state.u)}${pad(new Date(state.u).getMonth() + 1)}. ${hm(state.u)} Uhr`;
    $("goelbDiag").textContent = state.u ? "Diagnose: Thors Segen (heilig)" : "Diagnose: akuter Arbeitsunwille";
    $("clock").classList.toggle("wobble", state.b >= 10);
    $("mute").textContent = state.m ? "Ton: aus" : "Ton: an";
    renderTheme();
    $("mute").setAttribute("aria-label", state.m ? "Ton an" : "Ton aus");
    renderCard();
  }

  // Stempelkarte: eine Zeile pro Schicht, die laufende Schicht oben hervorgehoben
  const hmm = (ms) => { const m = Math.floor(ms / 60000); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
  function isoWeek(ts) {
    const d = new Date(ts); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const w1 = new Date(d.getFullYear(), 0, 4);
    return 1 + Math.round(((d - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
  }
  function td(cls, ...parts) {
    const el = document.createElement("td");
    if (cls) el.className = cls;
    parts.forEach((p) => el.append(p));
    return el;
  }
  function ink(text, cls) {
    const s = document.createElement("span");
    s.className = "ink" + (cls ? " " + cls : "");
    s.textContent = text;
    // alte Stempelfarbe: ganz leicht verrutscht, aber gut lesbar
    s.style.transform = `rotate(${(Math.random() * 1.2 - 0.6).toFixed(2)}deg)`;
    return s;
  }
  function tag(text, cls) {
    const s = document.createElement("span");
    s.className = "tag " + cls;
    s.textContent = text;
    return s;
  }
  function renderCard() {
    const now = Date.now();
    if (state.k && state.u && now >= state.u) { expireGoelb(now); return; } // baut die Karte danach selbst neu
    const body = $("cardRows");
    body.replaceChildren();
    const rows = state.c.map((r) => ({ ...r, w: typeof r.w === "number" ? r.w : r.o - r.i }));
    if (state.i) rows.push({ i: state.i, o: null, w: worked(now), b: state.b, k: state.k ? 1 : 0, live: 1 });
    const shown = rows.slice(-6).reverse(); // neueste oben
    shown.forEach((r) => {
      const d = new Date(r.i);
      const tr = document.createElement("tr");
      if (r.live) tr.className = "live";
      const day = document.createElement("span");
      day.className = "day";
      day.append(ink(DAY[d.getDay()], "dow"), ink(`${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`, "date"));
      const time = ink(hmm(r.w), "num");
      if (r.live) time.id = "liveTime";
      const out = r.o ? ink(hm(r.o)) : tag(r.k ? "krank" : "läuft", r.k ? "sick" : "run");
      tr.append(
        td("c-day", day),
        td("", ink(hm(r.i))),
        td("", out),
        td("c-num", time, ...(r.k ? [tag("Gölb", "sick")] : [])),
        td("c-num", ink(String(r.b), "num")),
      );
      body.append(tr);
    });
    $("cardEmpty").hidden = shown.length > 0;
    $("cardSum").hidden = shown.length === 0;
    $("sumTime").textContent = hmm(shown.reduce((t, r) => t + r.w, 0));
    $("sumBeer").textContent = shown.reduce((t, r) => t + r.b, 0);
    $("cardWeek").textContent = "KW " + isoWeek(now);
    const stamp = $("cardStamp");
    const goelbBier = state.k && state.b >= 3;
    stamp.hidden = !goelbBier;
    if (goelbBier) stamp.textContent = "Gute Besserung · Prost";
  }
  // laufende Schicht und Summe jede Sekunde nachziehen, ohne die Karte neu zu bauen
  function tickCard(now) {
    const el = $("liveTime");
    if (!el || !state.i) return;
    const t = hmm(worked(now));
    if (el.textContent !== t) renderCard();
  }

  function punchAnim() {
    const p = $("punch");
    p.classList.add("hit");
    setTimeout(() => p.classList.remove("hit"), 140);
    const c = $("card");
    c.classList.remove("punched"); void c.offsetWidth; c.classList.add("punched");
  }

  // ---------- Aktionen ----------
  function punch() {
    const now = Date.now();
    sfx.punch();
    punchAnim();
    if (!state.i) {
      state.i = now;
      const d = new Date(now);
      if (d.getHours() === 13 && d.getMinutes() === 37) egg("leet", "13:37 – Elite-Stempler!", "Du hast um 13:37 gestempelt. Respekt.");
      else toast("Eingestempelt", `um ${hm(now)} Uhr. Viel Spaß beim „Arbeiten“.`);
    } else {
      const dur = worked(now);
      state.c.push({ i: state.i, o: now, w: dur, b: state.b, k: state.k || state.p ? 1 : 0 });
      state.c = state.c.slice(-6);
      const beers = state.b;
      const wasSick = !!state.k;
      state.i = null; state.k = null; state.u = null; state.p = 0; state.b = 0;
      if (dur < 60000 && !wasSick && now - state.c[state.c.length - 1].i < 60000) egg("kurz", "Rekord!", "Kürzeste Schicht der Firmengeschichte. Die Personalabteilung ist beeindruckt.");
      else if (wasSick) toast("Ausgestempelt", `Krank, aber ${beers} Bier geschafft. Erstaunliche Genesung.`);
      else toast("Feierabend!", `${hours(dur)} Std. „gearbeitet“, ${beers} Bier. Ab nach Hause.`);
      sfx.bell();
    }
    save(); renderStatic(); render();
  }

  function beerPlus() {
    state.b = Math.min(999, state.b + 1);
    sfx.beer();
    bubbles(14 + Math.min(state.b, 20));
    cheers();
    save(); renderStatic();
    if (state.b === 10) egg("beer10", "Hopfen-Held!", "10 Bier. Die Stempeluhr hat jetzt auch einen sitzen.");
    else if (state.b === 20) toast("Prost × 20", "Ab hier zählt die Uhr nur noch aus Höflichkeit mit.");
    else if (state.b === 100) toast("100 Bier?!", "Zahl bitte an der Kasse. Oder geh zum Arzt. Oder beides.");
    if (state.k && state.b === 3) egg("goelbbier", "Gute Besserung!", "Drei Bier auf dem Gölb. Medizinisch umstritten, aber gestempelt.");
  }
  function beerMinus() {
    if (state.b === 0) { toast("Null Bier", "Weniger als nichts geht nicht. Auch nicht hier."); return; }
    state.b -= 1;
    sfx.minus();
    save(); renderStatic();
  }

  function goelb() {
    const now = Date.now();
    sfx.paper();
    if (!state.k) {
      state.k = now;
      if (!state.i) state.i = now; // der Gölb läuft bis zum Ausstempeln
      toast("Gölb geholt", "Du bist krank gemeldet. Die Arbeitszeit steht still, Bier zählen geht trotzdem.");
      if (state.b >= 3) egg("goelbbier", "Gute Besserung!", "Drei Bier auf dem Gölb. Medizinisch umstritten, aber gestempelt.");
    } else {
      state.p += now - state.k;
      state.k = null; state.u = null;
      toast("Wunderheilung", "Wieder gesund gemeldet. Die Arbeitszeit läuft weiter.");
    }
    save(); renderStatic(); render();
  }

  // Thors heiliges Regio-Bier: zählt als Bier und bringt 1 Woche Gölb
  function thor() {
    const now = Date.now();
    state.b = Math.min(999, state.b + 1);
    if (!state.i) state.i = now;
    if (!state.k) state.k = now;
    state.u = now + 7 * 24 * 3600000;
    save(); renderStatic(); render();
    sfx.thunder();
    bubbles(24);
    const f = document.createElement("div");
    f.className = "thor-flash";
    f.innerHTML = '<svg viewBox="0 0 100 200" aria-hidden="true"><path d="M58 0 L22 96 L48 96 L30 200 L80 78 L52 78 L72 0 Z" fill="#fff6b0" stroke="#ffd23a" stroke-width="3"/></svg>';
    document.body.append(f);
    setTimeout(() => f.remove(), 1300);
    $("clock").classList.remove("shake"); void $("clock").offsetWidth; $("clock").classList.add("shake");
    toast("⚡ Thor segnet dich!", "Heiliges Regio-Bier getrunken. Dafür gibt's 1 Woche Gölb, bis " + dayLabel(state.u) + pad(new Date(state.u).getMonth() + 1) + ".", 5000);
    if (state.b === 10) egg("beer10", "Hopfen-Held!", "10 Bier. Die Stempeluhr hat jetzt auch einen sitzen.");
    if (state.b >= 3) setTimeout(() => egg("goelbbier", "Gute Besserung!", "Drei Bier auf dem Gölb. Medizinisch umstritten, aber gestempelt."), 5200);
  }

  // Bier auf: Krug ploppt auf, goldenes Leuchten, ein Spruch
  const CHEERS = ["Ahhh …", "Plopp! Läuft.", "Das tut gut.", "Prost!", "Herrlich.", "Jetzt geht's dir gut.", "Feierabend im Herzen.", "Zum Wohl!", "Hopfen und Malz, Gott erhalt's."];
  const CHEERS_IRL = ["Sláinte!", "Ahhh … schwarz wie die Nacht.", "Ein Pint Glück.", "Das Kleeblatt dankt.", "Cheers, Paddy!"];
  const CHEERS_FCA = ["Prost, Augschburg!", "Stadionbier!", "Toooor!", "Halbzeitbier!", "Auf geht's!"];
  const MUG = '<svg viewBox="0 0 120 140" width="120" height="140" aria-hidden="true">'
    + '<path d="M86 52 Q112 52 112 80 Q112 108 86 108" fill="none" stroke="#e9e2cf" stroke-width="9" opacity=".9"/>'
    + '<rect class="mug-beer" x="14" y="40" width="76" height="92" rx="9" fill="#f2b22a"/>'
    + '<rect x="14" y="40" width="76" height="92" rx="9" fill="none" stroke="#fff6dc" stroke-width="5" opacity=".7"/>'
    + '<rect class="mug-shine" x="24" y="52" width="9" height="66" rx="4" fill="#ffe7a1" opacity=".7"/>'
    + '<g class="mug-foam" fill="#fffaf0"><circle cx="24" cy="38" r="15"/><circle cx="46" cy="30" r="18"/><circle cx="70" cy="33" r="16"/><circle cx="86" cy="42" r="10"/><circle cx="14" cy="46" r="8"/>'
    + '<path class="drip" d="M80 46 Q84 62 80 70 Q76 62 80 46 Z"/></g>'
    + '<g fill="#fff" opacity=".8"><circle cx="50" cy="90" r="2.5"/><circle cx="62" cy="104" r="2"/><circle cx="44" cy="116" r="3"/><circle cx="70" cy="76" r="2"/></g>'
    + '</svg>';
  let cheerTimer;
  function cheers() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let box = document.querySelector(".cheers");
    if (!box) {
      box = document.createElement("div");
      box.className = "cheers";
      box.innerHTML = '<div class="cheers-glow"></div><div class="cheers-mug">' + MUG + '</div><div class="cheers-text"></div>';
      document.body.append(box);
    }
    const lines = state.t === "i" ? CHEERS_IRL : state.t === "f" ? CHEERS_FCA : CHEERS;
    box.querySelector(".cheers-text").textContent = lines[Math.floor(Math.random() * lines.length)];
    box.classList.remove("on"); void box.offsetWidth; box.classList.add("on");
    document.body.classList.remove("happy"); void document.body.offsetWidth; document.body.classList.add("happy");
    clearTimeout(cheerTimer);
    cheerTimer = setTimeout(() => { box.classList.remove("on"); document.body.classList.remove("happy"); }, 1900);
  }

  function bubbles(n) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      b.className = "bubble";
      const size = 14 + Math.random() * 30;
      b.style.left = `${Math.random() * 100}vw`;
      b.style.width = b.style.height = `${size}px`;
      b.style.animationDuration = `${2 + Math.random() * 2.5}s`;
      b.style.animationDelay = `${Math.random() * 0.6}s`;
      document.body.append(b);
      setTimeout(() => b.remove(), 5500);
    }
  }

  // ---------- Ostereier ----------
  // 1. Chef-Taste: Esc oder Zifferblatt lange drücken
  function buildBoss() {
    const g = $("bossGrid");
    const cols = ["", "A", "B", "C", "D", "E", "F", "G", "H"];
    const labels = ["Synergie-Potenziale", "Prozessoptimierung", "Stakeholder-Alignment", "KPI-Harmonisierung", "Meeting-Vorbereitung", "Meeting-Nachbereitung", "Meeting zur Meeting-Planung", "Abstimmungsbedarf", "Quick Wins", "Low Hanging Fruits", "Deep Dive (verschoben)", "Summe"];
    cols.forEach((c) => { const d = document.createElement("div"); d.className = "h"; d.textContent = c; g.append(d); });
    for (let r = 1; r <= 40; r++) {
      const rh = document.createElement("div"); rh.className = "h"; rh.textContent = r; g.append(rh);
      for (let c = 1; c <= 8; c++) {
        const d = document.createElement("div");
        if (r === 1) { d.className = "b"; d.textContent = c === 1 ? "Position" : `KW ${40 + c}`; }
        else if (r - 2 < labels.length && c === 1) { d.textContent = labels[r - 2]; if (r - 2 === labels.length - 1) d.className = "b"; }
        else if (r - 2 < labels.length) { d.className = "n" + (r - 2 === labels.length - 1 ? " b" : ""); d.textContent = (Math.random() * 9000 + 300).toFixed(2).replace(".", ","); }
        g.append(d);
      }
    }
  }
  let bossBuilt = false;
  function boss(on) {
    if (on && !bossBuilt) { buildBoss(); bossBuilt = true; }
    $("boss").hidden = !on;
    document.title = on ? "Quartalsbericht_Q3_final_v7.xlsx" : "Arbeitszeitbetrugssimulator 3000";
    if (on && !state.e.includes("chef")) { state.e.push("chef"); save(); renderEggs(); }
  }
  $("boss").addEventListener("click", () => { boss(false); toast("🥚 Chef-Taste", "Esc oder Zifferblatt lange drücken: sofort Tabelle. Nochmal: zurück."); });
  let pressTimer;
  $("dialWrap").addEventListener("pointerdown", () => { pressTimer = setTimeout(() => boss(true), 900); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => $("dialWrap").addEventListener(ev, () => clearTimeout(pressTimer)));
  $("dialWrap").addEventListener("contextmenu", (e) => e.preventDefault());

  // 2. Konami-Code (Tastatur oder Wischen: hoch hoch runter runter links rechts links rechts)
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kpos = 0, swipe = [];
  function konamiStep(key) {
    kpos = key === KONAMI[kpos] ? kpos + 1 : key === KONAMI[0] ? 1 : 0;
    if (kpos === KONAMI.length) { kpos = 0; overhaul(); }
  }
  function overhaul() {
    const c = $("clock");
    c.classList.add("shiny");
    sfx.fanfare();
    egg("konami", "Generalüberholung!", "Die Stempeluhr glänzt wie 1979 … für genau 6 Sekunden. Dann ist die Garantie abgelaufen.");
    setTimeout(() => { c.classList.remove("shiny"); sfx.clank(); }, 6000);
  }
  let sx = 0, sy = 0;
  document.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : (dy > 0 ? "ArrowDown" : "ArrowUp");
    swipe = [...swipe, dir].slice(-8);
    if (swipe.join() === KONAMI.slice(0, 8).join()) { swipe = []; overhaul(); }
  }, { passive: true });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { boss($("boss").hidden); return; }
    if (!$("boss").hidden) { boss(false); return; }
    konamiStep(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });

  // 3. Typenschild 7× antippen
  let plateTaps = 0;
  $("maker").addEventListener("click", () => {
    const m = $("maker");
    if (m.classList.contains("reveal")) return;
    plateTaps++;
    sfx.clank();
    if (plateTaps === 4) m.classList.add("loose");
    if (plateTaps >= 7) {
      m.classList.add("fallen");
      setTimeout(() => {
        m.className = "maker reveal";
        m.textContent = "Hier könnte Ihre Produktivität stehen.";
        egg("plate", "Schild ab!", "Darunter stand die ganze Zeit die Wahrheit.");
      }, 900);
    }
  });

  // 4. Gegen die Uhr hauen (10× schnell aufs Gehäuse klicken)
  let kicks = [];
  $("clock").addEventListener("click", (e) => {
    if (e.target.closest("button, .maker, .dial-wrap, .nameplate")) return;
    const now = Date.now();
    kicks = [...kicks.filter((t) => now - t < 3000), now];
    $("clock").classList.remove("shake"); void $("clock").offsetWidth; $("clock").classList.add("shake");
    sfx.clank();
    if (kicks.length >= 10) {
      kicks = [];
      glitchUntil = now + 2500;
      $("dial").classList.remove("spin"); void $("dial").getBoundingClientRect(); $("dial").classList.add("spin");
      setTimeout(() => $("dial").classList.remove("spin"), 1300);
      egg("kick", "Klopfen hilft!", "Störung 0815 behoben. So hat das der Hausmeister auch immer gemacht.");
    }
  });

  // 5. Typenschild oben: Doppelklick zeigt die Seriennummer
  $("nameplate").addEventListener("dblclick", () => toast("Modell 3000", "Baujahr 1979. Letzte Wartung: nie. Letzte Beschwerde: heute."));

  // ---------- Ab und zu passiert was ----------
  // Zufällig fährt ein kleiner Panzer oder ein Öltanker von links nach rechts durch, oder es regnet Schrauben.
  const TANK = '<svg viewBox="0 0 130 64" width="130" height="64" aria-hidden="true">'
    + '<rect x="58" y="14" width="64" height="5" rx="2" fill="#3f4a2b"/>'
    + '<path d="M38 22 Q40 10 58 9 L74 9 Q86 10 88 22 Z" fill="#5f6f3c"/>'
    + '<rect x="56" y="5" width="10" height="5" rx="1.5" fill="#4b5730"/>'
    + '<path d="M14 24 L104 24 L112 38 L6 38 Z" fill="#6b7c44"/>'
    + '<path d="M14 24 L104 24 L106 28 L12 28 Z" fill="#7f9152"/>'
    + '<circle cx="30" cy="30" r="2" fill="#4b5730"/><circle cx="84" cy="31" r="3" fill="#7a421c" opacity=".7"/>'
    + '<rect x="4" y="38" width="112" height="20" rx="10" fill="#2e2f28"/>'
    + '<g class="wheels" fill="#5d5f55" stroke="#1d1e19" stroke-width="2">'
    + '<circle cx="15" cy="48" r="7"/><circle cx="35" cy="48" r="7"/><circle cx="55" cy="48" r="7"/><circle cx="75" cy="48" r="7"/><circle cx="95" cy="48" r="7"/><circle cx="108" cy="47" r="5"/></g>'
    + '</svg>';
  const SHIP = '<svg viewBox="0 0 230 90" width="230" height="90" aria-hidden="true">'
    + '<rect x="30" y="8" width="14" height="22" fill="#b3261e"/><rect x="30" y="8" width="14" height="5" fill="#1b1714"/>'
    + '<rect x="16" y="26" width="42" height="30" rx="2" fill="#f1ede2"/>'
    + '<g fill="#2b4a63"><rect x="21" y="31" width="6" height="5"/><rect x="30" y="31" width="6" height="5"/><rect x="39" y="31" width="6" height="5"/><rect x="48" y="31" width="6" height="5"/>'
    + '<rect x="21" y="41" width="6" height="5"/><rect x="30" y="41" width="6" height="5"/><rect x="39" y="41" width="6" height="5"/><rect x="48" y="41" width="6" height="5"/></g>'
    + '<g stroke="#6b6658" stroke-width="2"><line x1="70" y1="50" x2="190" y2="50"/><line x1="90" y1="44" x2="90" y2="56"/><line x1="130" y1="44" x2="130" y2="56"/><line x1="170" y1="44" x2="170" y2="56"/></g>'
    + '<path d="M2 56 L214 56 L228 60 L216 76 L12 76 Z" fill="#1d2226"/>'
    + '<path d="M8 70 L220 70 L216 76 L12 76 Z" fill="#a3241b"/>'
    + '<text x="120" y="66" font-size="8" font-weight="700" fill="#e9e2cf" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" letter-spacing="1">MS FEIERABEND · ÖL</text>'
    + '<ellipse cx="150" cy="73" rx="8" ry="2" fill="#7a421c" opacity=".6"/>'
    + '</svg>';
  const SCREW = '<svg viewBox="0 0 14 34" width="14" height="34" aria-hidden="true">'
    + '<path d="M1 3 Q7 -1 13 3 L13 7 L1 7 Z" fill="#b9b6aa"/><rect x="6" y="1.5" width="2" height="4" fill="#5b584f"/>'
    + '<path d="M4 7 L10 7 L10 27 L7 33 L4 27 Z" fill="#9c998d"/>'
    + '<g stroke="#5b584f" stroke-width="1.1"><line x1="4" y1="10" x2="10" y2="12"/><line x1="4" y1="14" x2="10" y2="16"/><line x1="4" y1="18" x2="10" y2="20"/><line x1="4" y1="22" x2="10" y2="24"/></g>'
    + '</svg>';

  function drive(svg, cls, seconds) {
    const el = document.createElement("div");
    el.className = "drive " + cls;
    el.innerHTML = svg;
    el.style.animationDuration = `${seconds}s`;
    document.body.append(el);
    setTimeout(() => el.remove(), seconds * 1000 + 300);
    return el;
  }
  const happenings = {
    tank() {
      drive(TANK, "tank", 13);
      const a = audio();
      if (a) for (let i = 0; i < 10; i++) tone(a, 55 + Math.random() * 10, 0.25, 0.05, "sawtooth", i * 0.3);
    },
    tanker() {
      const sea = document.createElement("div");
      sea.className = "sea";
      document.body.append(sea);
      setTimeout(() => sea.remove(), 19500);
      drive(SHIP, "ship", 19);
      const a = audio();
      if (a) { tone(a, 98, 1.4, 0.18, "sawtooth", 0.3); tone(a, 98, 1.4, 0.18, "sawtooth", 2.1); }
    },
    screws() {
      const n = 26;
      for (let i = 0; i < n; i++) {
        const s = document.createElement("div");
        s.className = "screw";
        s.innerHTML = SCREW;
        s.style.left = `${Math.random() * 96}vw`;
        s.style.animationDuration = `${1.6 + Math.random() * 1.6}s`;
        s.style.animationDelay = `${Math.random() * 2.5}s`;
        s.style.setProperty("--spin", `${(Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720)}deg`);
        document.body.append(s);
        setTimeout(() => s.remove(), 6500);
      }
      const a = audio();
      if (a) for (let i = 0; i < 14; i++) tone(a, 2200 + Math.random() * 2400, 0.08, 0.05, "triangle", 0.8 + Math.random() * 3);
      if (!screwToastShown) { screwToastShown = true; toast("Schraubenregen", "Der Hausmeister sucht die schon seit 1979."); }
    },
  };
  // Irland: Klabautermann läuft durch, es regnen Kleeblätter. FCA: ein Ball rollt durch.
  const GOBLIN = '<svg viewBox="0 0 70 96" width="70" height="96" aria-hidden="true">'
    + '<g class="leg l1"><rect x="26" y="66" width="7" height="20" rx="3" fill="#2f5d2a"/><ellipse cx="31" cy="88" rx="8" ry="4.5" fill="#4a2a14"/></g>'
    + '<g class="leg l2"><rect x="37" y="66" width="7" height="20" rx="3" fill="#264d22"/><ellipse cx="43" cy="88" rx="8" ry="4.5" fill="#3d2210"/></g>'
    + '<path d="M20 46 Q35 38 50 46 L52 70 Q35 75 18 70 Z" fill="#2f7a35"/>'
    + '<rect x="18" y="62" width="34" height="5" fill="#3b2412"/><rect x="31" y="61" width="8" height="7" rx="1" fill="#e9c23b"/>'
    + '<g class="arm"><path d="M50 48 Q60 54 58 64" stroke="#2f7a35" stroke-width="7" fill="none" stroke-linecap="round"/>'
    + '<rect x="53" y="58" width="11" height="14" rx="2" fill="#1a0f0a"/><rect x="53" y="57" width="11" height="4" rx="1.5" fill="#f3e6c4"/></g>'
    + '<circle cx="35" cy="34" r="12" fill="#f2c8a0"/>'
    + '<path d="M22 34 Q20 52 35 56 Q50 52 48 34 Q44 44 35 44 Q26 44 22 34 Z" fill="#d2531c"/>'
    + '<circle cx="23" cy="30" r="5" fill="#d2531c"/><circle cx="47" cy="30" r="5" fill="#d2531c"/>'
    + '<circle cx="31" cy="33" r="1.6" fill="#1b1714"/><circle cx="39" cy="33" r="1.6" fill="#1b1714"/><circle cx="35" cy="37" r="2.2" fill="#e49a7a"/>'
    + '<rect x="18" y="22" width="34" height="4" rx="2" fill="#1f5a24"/>'
    + '<path d="M24 23 L26 4 L44 4 L46 23 Z" fill="#2f7a35"/><rect x="25" y="17" width="20" height="4" fill="#1b1714"/><rect x="31" y="16" width="8" height="6" fill="none" stroke="#e9c23b" stroke-width="1.6"/>'
    + '</svg>';
  const CLOVER = '<svg viewBox="0 0 40 46" width="30" height="35" aria-hidden="true"><g fill="#2f9a3e" stroke="#1d6b28" stroke-width="1">'
    + '<path d="M20 20 C10 18 6 4 14 4 C18 4 20 8 20 12 C20 8 22 4 26 4 C34 4 30 18 20 20 Z"/>'
    + '<path d="M20 20 C30 18 34 30 26 34 C22 36 20 32 20 28 C20 32 18 36 14 34 C6 30 10 18 20 20 Z"/>'
    + '<path d="M20 20 C18 10 4 6 4 14 C4 18 8 20 12 20 C8 20 4 22 4 26 C4 34 18 30 20 20 Z"/>'
    + '<path d="M20 20 C22 10 36 6 36 14 C36 18 32 20 28 20 C32 20 36 22 36 26 C36 34 22 30 20 20 Z"/></g>'
    + '<path d="M20 22 Q22 34 28 44" stroke="#1d6b28" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
  const BALL = '<svg viewBox="0 0 60 60" width="56" height="56" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="#fff" stroke="#222" stroke-width="2"/>'
    + '<path d="M30 18 L41 26 L37 39 L23 39 L19 26 Z" fill="#222"/>'
    + '<g fill="#222"><path d="M30 2 L37 7 L30 12 L23 7 Z"/><path d="M55 22 L57 31 L50 33 L47 26 Z"/><path d="M5 22 L13 26 L10 33 L3 31 Z"/><path d="M44 51 L37 56 L35 49 L42 45 Z"/><path d="M16 51 L18 45 L25 49 L23 56 Z"/></g>'
    + '<g stroke="#222" stroke-width="1.5"><line x1="30" y1="12" x2="30" y2="18"/><line x1="47" y1="26" x2="41" y2="26"/><line x1="13" y1="26" x2="19" y2="26"/><line x1="40" y1="46" x2="37" y2="39"/><line x1="20" y1="46" x2="23" y2="39"/></g></svg>';
  function rain(svg, cls, n, ms) {
    for (let i = 0; i < n; i++) {
      const s = document.createElement("div");
      s.className = cls;
      s.innerHTML = svg;
      s.style.left = `${Math.random() * 96}vw`;
      s.style.animationDuration = `${2 + Math.random() * 2.2}s`;
      s.style.animationDelay = `${Math.random() * 2.5}s`;
      s.style.setProperty("--spin", `${(Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 540)}deg`);
      s.style.setProperty("--sway", `${(Math.random() * 80 - 40).toFixed(0)}px`);
      document.body.append(s);
      setTimeout(() => s.remove(), ms);
    }
  }
  const once = {};
  function firstToast(key, title, text) { if (!once[key]) { once[key] = true; toast(title, text); } }
  Object.assign(happenings, {
    goblin() {
      drive(GOBLIN, "goblin", 16);
      const a = audio();
      if (a) [0, 0.25, 0.5, 0.75, 1.25, 1.5].forEach((w, i) => tone(a, [784, 880, 988, 880, 784, 659][i], 0.2, 0.06, "triangle", w));
      firstToast("goblin", "Ein Klabautermann!", "Rote Haare, grüner Hut, ein Pint in der Hand. Nicht anfassen, der beißt.");
    },
    clovers() {
      rain(CLOVER, "clover", 30, 7000);
      firstToast("clover", "Kleeblattregen", "Vierblättrig, alle. Heute ist dein Glückstag.");
    },
    ball() {
      drive(BALL, "ball", 7);
      const a = audio();
      if (a) { noise(a, 0.08, 400, 1, 0.6, "bandpass", 0.1); noise(a, 1.6, 900, 0.4, 0.15, "bandpass", 0.2); }
      firstToast("ball", "Flanke!", "Der Ball rollt durch. Kopfball verpasst, weil du gerade „arbeitest“.");
    },
  });
  // Drohnenabwehr: ein Flak-Laster fährt rein und holt Bierdrohnen vom Himmel. Aus jeder Drohne spritzt Bier.
  const FLAK = '<svg viewBox="0 0 130 74" width="130" height="74" aria-hidden="true">'
    + '<g class="barrel"><rect x="80" y="23" width="44" height="3.2" rx="1" fill="#2e3324"/><rect x="80" y="28" width="44" height="3.2" rx="1" fill="#2e3324"/>'
    + '<rect x="119" y="22" width="6" height="10.4" rx="1" fill="#1d2017"/></g>'
    + '<path d="M66 40 L70 22 Q78 16 90 22 L92 40 Z" fill="#5a6838"/><circle cx="80" cy="28" r="6" fill="#4b5730"/>'
    + '<rect x="40" y="38" width="80" height="14" rx="2" fill="#6b7c44"/><rect x="40" y="38" width="80" height="3" fill="#7f9152"/>'
    + '<text x="80" y="49" font-size="6.5" font-weight="700" fill="#e9e2cf" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" letter-spacing=".6">DROHNENABWEHR</text>'
    + '<path d="M6 30 L30 30 L38 40 L38 52 L4 52 Z" fill="#6b7c44"/><path d="M12 33 L28 33 L33 40 L12 40 Z" fill="#a9c1c9"/>'
    + '<rect x="2" y="50" width="122" height="7" rx="2" fill="#3f4a2b"/>'
    + '<g fill="#2b2b26" stroke="#141411" stroke-width="2"><circle cx="18" cy="60" r="9"/><circle cx="84" cy="60" r="9"/><circle cx="106" cy="60" r="9"/></g>'
    + '<g fill="#6e6f66"><circle cx="18" cy="60" r="3"/><circle cx="84" cy="60" r="3"/><circle cx="106" cy="60" r="3"/></g>'
    + '</svg>';
  const DRONE = '<svg viewBox="0 0 90 58" width="90" height="58" aria-hidden="true">'
    + '<g class="rotor"><ellipse cx="14" cy="8" rx="13" ry="2.2" fill="#2a2a2a" opacity=".55"/><ellipse cx="76" cy="8" rx="13" ry="2.2" fill="#2a2a2a" opacity=".55"/></g>'
    + '<g fill="#3a3d42"><rect x="12.5" y="8" width="3" height="7"/><rect x="74.5" y="8" width="3" height="7"/></g>'
    + '<rect x="10" y="14" width="70" height="4" rx="2" fill="#4a4e55"/>'
    + '<path d="M28 12 Q45 4 62 12 L60 24 Q45 28 30 24 Z" fill="#5f646c"/><circle cx="60" cy="17" r="2" fill="#e23b2e"/>'
    + '<g stroke="#2a2a2a" stroke-width="1.4"><line x1="38" y1="25" x2="36" y2="32"/><line x1="52" y1="25" x2="54" y2="32"/></g>'
    + '<rect x="33" y="31" width="24" height="22" rx="4" fill="#b37a2c"/><rect x="33" y="35" width="24" height="3" fill="#7d5319"/><rect x="33" y="46" width="24" height="3" fill="#7d5319"/>'
    + '<text x="45" y="44.5" font-size="6.5" font-weight="700" fill="#2a1a08" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif">BIER</text>'
    + '</svg>';
  function droneHit(d) {
    const r = d.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.7;
    d.style.left = `${r.left}px`; d.style.top = `${r.top}px`; d.style.transform = "none";
    d.classList.add("downed");
    setTimeout(() => d.remove(), 1800);
    const puff = document.createElement("div");
    puff.className = "puff";
    puff.style.left = `${cx}px`; puff.style.top = `${cy - 10}px`;
    document.body.append(puff);
    setTimeout(() => puff.remove(), 700);
    for (let i = 0; i < 34; i++) {
      const b = document.createElement("div");
      b.className = i % 5 === 0 ? "brew foam" : "brew";
      const sz = 7 + Math.random() * 9;
      b.style.width = b.style.height = `${sz}px`;
      b.style.left = `${cx}px`; b.style.top = `${cy}px`;
      b.style.setProperty("--dx", `${(Math.random() * 180 - 90).toFixed(0)}px`);
      b.style.setProperty("--up", `${(-20 - Math.random() * 60).toFixed(0)}px`);
      b.style.setProperty("--fall", `${Math.round(innerHeight - cy + 40)}px`);
      b.style.animationDuration = `${1.3 + Math.random() * 0.9}s`;
      document.body.append(b);
      setTimeout(() => b.remove(), 2400);
    }
    const a = audio();
    if (a) { noise(a, 0.25, 600, 0.6, 0.5, "lowpass"); for (let i = 0; i < 6; i++) tone(a, 300 + Math.random() * 200, 0.07, 0.06, "sine", 0.15 + i * 0.09, 120); }
  }
  function shoot(flak, d) {
    if (!flak.isConnected || !d.isConnected || d.classList.contains("downed")) return;
    const fr = flak.getBoundingClientRect(), dr = d.getBoundingClientRect();
    const px = fr.left + 80, py = fr.top + 28;
    const tx = dr.left + dr.width / 2, ty = dr.top + dr.height / 2;
    const ang = Math.atan2(ty - py, tx - px);
    flak.querySelector(".barrel").setAttribute("transform", `rotate(${(ang * 180 / Math.PI).toFixed(1)} 80 28)`);
    const mx = px + Math.cos(ang) * 44, my = py + Math.sin(ang) * 44;
    const len = Math.hypot(tx - mx, ty - my);
    const a = audio();
    [0, 140, 280].forEach((w, i) => setTimeout(() => {
      const t = document.createElement("div");
      t.className = "tracer";
      t.style.left = `${mx}px`; t.style.top = `${my}px`; t.style.width = `${len}px`;
      t.style.transform = `rotate(${ang}rad)`;
      t.innerHTML = "<span></span>";
      document.body.append(t);
      setTimeout(() => t.remove(), 400);
      if (a) noise(a, 0.09, 180, 0.9, 0.45, "lowpass");
      if (i === 2) setTimeout(() => droneHit(d), 160);
    }, w));
  }
  happenings.flak = function flak() {
    const truck = drive(FLAK, "flak", 14);
    [1500, 3500, 5500].forEach((w) => setTimeout(() => {
      const d = document.createElement("div");
      d.className = "drone";
      d.innerHTML = DRONE;
      d.style.top = `${8 + Math.random() * 22}vh`;
      document.body.append(d);
      setTimeout(() => d.remove(), 8200);
      setTimeout(() => shoot(truck, d), 2900 + Math.random() * 700);
    }, w));
    const a = audio();
    if (a) for (let i = 0; i < 8; i++) tone(a, 60 + Math.random() * 10, 0.25, 0.04, "sawtooth", i * 0.3);
    firstToast("flak", "Drohnenabwehr!", "Feindliche Bierdrohnen im Anflug. Treffer! Leider geht das ganze Freibier auf den Boden.");
  };
  const POOLS = { n: ["tank", "tanker", "screws", "flak"], i: ["goblin", "clovers", "goblin", "clovers", "tanker", "flak"], f: ["ball", "ball", "tank", "screws", "flak"] };
  let screwToastShown = false;
  let lastHappening = "";
  function happen(name) {
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pick = name;
    const pool = POOLS[state.t] || POOLS.n;
    while (!pick || pick === lastHappening) pick = pool[Math.floor(Math.random() * pool.length)];
    lastHappening = pick;
    happenings[pick]();
  }
  (function schedule(first) {
    // oft: erstes Mal nach 10–25 Sekunden, danach alle 25–55 Sekunden (immer unter einer Minute)
    const wait = first ? 10000 + Math.random() * 15000 : 25000 + Math.random() * 30000;
    setTimeout(() => { happen(); schedule(false); }, wait);
  })(true);
  window.azbs = { happen }; // zum Ausprobieren in der Konsole: azbs.happen("tanker")

  // ---------- Aussehen: Normal, Irland, FCA ----------
  function renderTheme() {
    document.body.classList.toggle("theme-irland", state.t === "i");
    document.body.classList.toggle("theme-fca", state.t === "f");
    document.querySelectorAll(".theme-pick button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === state.t)));
    $("beerPlus").textContent = state.t === "i" ? "+ Guinness" : state.t === "f" ? "+ Stadionbier" : "+ Prost";
    $("beerLabel").textContent = state.t === "i" ? "PINTS" : "BIER";
    // FCA: alle Deko-Zahlen werden 1907 (nicht Zeiten, nicht Bier)
    document.querySelectorAll(".deko").forEach((el) => { el.textContent = state.t === "f" ? "1907" : el.dataset.n; });
  }
  document.querySelectorAll(".theme-pick button").forEach((b) => b.addEventListener("click", () => {
    if (state.t === b.dataset.t) return;
    state.t = b.dataset.t;
    save(); renderStatic();
    sfx.clank();
    lastHappening = "";
    if (state.t === "i") { happen("clovers"); toast("Willkommen in Irland", "Grüne Hügel, schwarzes Bier, und irgendwo läuft ein Klabautermann rum."); }
    else if (state.t === "f") { happen("ball"); toast("FCA-Modus", "Rot, Grün, Weiß. Heute wird nicht gearbeitet, heute ist Spieltag."); }
    else toast("Normal", "Zurück in der Werkhalle.");
  }));

  // ---------- Knöpfe ----------
  $("punch").addEventListener("click", punch);
  $("beerPlus").addEventListener("click", beerPlus);
  $("beerMinus").addEventListener("click", beerMinus);
  $("goelb").addEventListener("click", goelb);
  $("thor").addEventListener("click", thor);
  $("mute").addEventListener("click", () => { state.m = state.m ? 0 : 1; save(); renderStatic(); });

  // Wenn ein anderer Tab stempelt: beim Zurückkommen neu einlesen
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { load(); renderStatic(); render(); } });

  load();
  renderEggs();
  renderStatic();
  render();
  // im Takt der echten Sekunde
  (function tick() { render(); setTimeout(tick, 1000 - (Date.now() % 1000) + 5); })();
})();
