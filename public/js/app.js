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
  // i = eingestempelt seit (ms), k = Gölb seit (ms), b = Biere, c = Stempelkarte, e = gefundene Ostereier, m = Ton aus
  let state = { i: null, k: null, b: 0, c: [], e: [], m: 0 };

  function load() {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(COOKIE + "="));
    if (!raw) return;
    try {
      const s = JSON.parse(decodeURIComponent(raw.slice(COOKIE.length + 1)));
      state = {
        i: typeof s.i === "number" ? s.i : null,
        k: typeof s.k === "number" ? s.k : null,
        b: Math.max(0, Math.min(999, s.b | 0)),
        c: Array.isArray(s.c) ? s.c.slice(-6) : [],
        e: Array.isArray(s.e) ? s.e.filter((x) => EGGS.includes(x)) : [],
        m: s.m ? 1 : 0,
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
    beer() { const a = audio(); if (!a) return; noise(a, 0.35, 5200, 0.6, 0.35, "highpass"); tone(a, 420, 0.06, 0.15, "square", 0, 300); },
    minus() { const a = audio(); if (!a) return; tone(a, 300, 0.12, 0.15, "triangle", 0, 140); },
    paper() { const a = audio(); if (!a) return; for (let i = 0; i < 5; i++) noise(a, 0.05, 3000 + i * 400, 1, 0.25, "bandpass", i * 0.04); tone(a, 90, 0.15, 0.4, "sine", 0.2, 40); },
    bell() { const a = audio(); if (!a) return; [0, 0.18, 0.36].forEach((w) => { tone(a, 1320, 0.6, 0.12, "sine", w); tone(a, 1980, 0.4, 0.05, "sine", w); }); },
    clank() { const a = audio(); if (!a) return; tone(a, 210, 0.3, 0.35, "square", 0, 80); noise(a, 0.2, 900, 2, 0.4); },
    fanfare() { const a = audio(); if (!a) return; [523, 659, 784, 1047].forEach((f, i) => tone(a, f, 0.25, 0.15, "square", i * 0.12)); },
  };

  // ---------- Hilfen ----------
  const pad = (n) => String(n).padStart(2, "0");
  const hm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const dayLabel = (ts) => { const d = new Date(ts); return `${DAY[d.getDay()]} ${pad(d.getDate())}.`; };
  function hours(ms) { return (ms / 3600000).toFixed(2).replace(".", ","); }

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
        t.setAttribute("class", "num");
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
    let elapsed = state.i ? Math.max(0, now - state.i) : 0;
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
    $("winLabel").textContent = state.k ? "ARBEITSZEIT (ANGEBLICH)" : "ARBEITSZEIT";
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
    $("clock").classList.toggle("wobble", state.b >= 10);
    $("mute").textContent = state.m ? "Ton: aus" : "Ton: an";
    $("mute").setAttribute("aria-label", state.m ? "Ton an" : "Ton aus");
    renderCard();
  }

  function cell(text, cls) {
    const td = document.createElement("td");
    if (cls) td.className = cls;
    const s = document.createElement("span");
    s.textContent = text;
    // alte Stempelfarbe: mal etwas verrutscht, mal verschmiert
    if (Math.random() < 0.3) s.className = "smudge";
    s.style.transform = `translateY(${(Math.random() * 2 - 1).toFixed(1)}px) rotate(${(Math.random() * 2 - 1).toFixed(1)}deg)`;
    td.append(s);
    return td;
  }
  function renderCard() {
    const body = $("cardRows");
    body.replaceChildren();
    const rows = state.c.map((r) => ({ ...r }));
    if (state.i) rows.push({ i: state.i, o: null, b: state.b, k: state.k ? 1 : 0 });
    const shown = rows.slice(-5);
    shown.forEach((r) => {
      const tr = document.createElement("tr");
      tr.append(
        cell(dayLabel(r.i)),
        cell(hm(r.i)),
        cell(r.o ? hm(r.o) : "", ""),
        cell(r.o ? (r.k ? "K" : hours(r.o - r.i)) : "", r.k ? "k" : ""),
        cell(String(r.b)),
      );
      body.append(tr);
    });
    for (let n = shown.length; n < 5; n++) {
      const tr = document.createElement("tr");
      tr.className = "empty";
      tr.innerHTML = "<td></td><td></td><td></td><td></td><td></td>";
      body.append(tr);
    }
    const stamp = $("cardStamp");
    const goelbBier = state.k && state.b >= 3;
    stamp.hidden = !goelbBier;
    if (goelbBier) stamp.textContent = "Gute Besserung · Prost";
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
      const dur = now - state.i;
      state.c.push({ i: state.i, o: now, b: state.b, k: state.k ? 1 : 0 });
      state.c = state.c.slice(-6);
      const beers = state.b;
      const wasSick = !!state.k;
      state.i = null; state.k = null; state.b = 0;
      if (dur < 60000) egg("kurz", "Rekord!", "Kürzeste Schicht der Firmengeschichte. Die Personalabteilung ist beeindruckt.");
      else if (wasSick) toast("Ausgestempelt", `Krank, aber ${beers} Bier geschafft. Erstaunliche Genesung.`);
      else toast("Feierabend!", `${hours(dur)} Std. „gearbeitet“, ${beers} Bier. Ab nach Hause.`);
      sfx.bell();
    }
    save(); renderStatic(); render();
  }

  function beerPlus() {
    state.b = Math.min(999, state.b + 1);
    sfx.beer();
    bubbles(6 + Math.min(state.b, 20));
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
      toast("Gölb geholt", "Du bist krank gemeldet. Bier zählen geht trotzdem.");
      if (state.b >= 3) egg("goelbbier", "Gute Besserung!", "Drei Bier auf dem Gölb. Medizinisch umstritten, aber gestempelt.");
    } else {
      state.k = null;
      toast("Wunderheilung", "Wieder gesund gemeldet. Die Uhr läuft weiter.");
    }
    save(); renderStatic(); render();
  }

  function bubbles(n) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      b.className = "bubble";
      const size = 5 + Math.random() * 12;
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

  // ---------- Knöpfe ----------
  $("punch").addEventListener("click", punch);
  $("beerPlus").addEventListener("click", beerPlus);
  $("beerMinus").addEventListener("click", beerMinus);
  $("goelb").addEventListener("click", goelb);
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
