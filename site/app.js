(() => {
  "use strict";
  // Old AI texts may still say "režimski" (the camp now called Opozicija). Since Dec 16 the AI writes "opozicioni"/"provladini" itself, so those stay as they are.
  const relabel = t => typeof t === "string" ? t.replace(/\bREŽIMSKI\b/g, "OPOZICIJA").replace(/\b([Rr])ežimsk(i|a|e|ih|im|og|om|u)\b/g, (w, R, suf) => (R === "R" ? "O" : "o") + "pozicion" + suf) : t;
  const fixAI = d => { (d.stories || []).forEach(x => { if (x.ai) for (const k in x.ai) x.ai[k] = relabel(x.ai[k]); }); ((d.briefing || {}).stories || []).concat((d.briefing || {}).blindspots || []).forEach(x => { if (x.ai) for (const k in x.ai) x.ai[k] = relabel(x.ai[k]); }); return d; };
  // story headlines are shown in Latin script everywhere; the outlets' own titles ("Kako su naslovili") stay as published
  const LATM = {"а":"a","б":"b","в":"v","г":"g","д":"d","ђ":"đ","е":"e","ж":"ž","з":"z","и":"i","ј":"j","к":"k","л":"l","љ":"lj","м":"m","н":"n","њ":"nj","о":"o","п":"p","р":"r","с":"s","т":"t","ћ":"ć","у":"u","ф":"f","х":"h","ц":"c","ч":"č","џ":"dž","ш":"š"};
  const lat = t => typeof t !== "string" || !/[\u0400-\u04FF]/.test(t) ? t : [...t].map((ch, i, a) => {
    const lo = ch.toLowerCase(), m = LATM[lo]; if (m === undefined) return ch; if (ch === lo) return m;
    const nextUp = a[i + 1] && a[i + 1] !== a[i + 1].toLowerCase(), prevUp = a[i - 1] && a[i - 1] !== a[i - 1].toLowerCase();
    return nextUp || prevUp ? m.toUpperCase() : m[0].toUpperCase() + m.slice(1); }).join("");
  // Fotografije medija su isključene dok ne dobijemo dozvole: svaka priča dobija ilustraciju svoje rubrike (img/sekcije).
  const OUTLET_PHOTOS = false, ART_VER = 43;
  (() => { let y = window.scrollY, tick = false;
    const run = () => { tick = false; const n = window.scrollY, bd = document.body;
      bd.classList.toggle("hd-stuck", n > 160);
      if (n < 120) bd.classList.remove("hd-hide");
      else if (n > y + 8) bd.classList.add("hd-hide");
      else if (n < y - 8) bd.classList.remove("hd-hide");
      if (Math.abs(n - y) > 8) y = n; };
    window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(run); } }, {passive: true}); })();
  const ART = {"Politika": "politika", "Društvo": "drustvo", "Hronika": "hronika", "Ekonomija": "ekonomija", "Svet": "svet", "Region": "region", "Kultura": "kultura"};
  // Ilustrovani portreti: priča dobija portret osobe koja je prva pomenuta u naslovu. Prezimena koja su česta (Đukanović, Radić) zahtevaju i ime.
  const PEOPLE = [
    ["makron", /Makron/u], ["mali", /Siniš\p{L}*\s+Mal\p{L}*/u], ["cvijic", /Vuk\p{L}*\s+Cvijić\p{L}*|Cvijić/u], ["si", /\bSi\s+(?:Đinping|Džinping|Điping)\p{L}*/u], ["merc", /\bMerc(?:a|u|om)?(?![\p{L}])/u],
    ["zelenski", /Zelensk/u], ["djokovic", /(?<![\p{L}])(?:Đ|Dj)okovi[ćc]\p{L}*/u], ["lajen", /(?<![\p{L}])(?:Lajen|Leyen)\p{L}*/u], ["kos", /Mart(?:a|e|u|om)\s+Kos\p{L}*/u], ["putin", /Putin/u], ["tramp", /Tramp(?![\p{L}]*\s*(?:tower))/u], ["igor-dodik", /Igor\p{L}*\s+Dodik\p{L}*/u], ["dodik", /Dodik/u],
    ["vucevic", /Vučević/u], ["bakic", /Jov\p{L}*\s+Baki[ćc]/u], ["jovanovic", /Miloš\p{L}*\s+Jovanovi[ćc]/u],
    ["brnabic", /Brnabi[ćc]/u], ["sapic", /Šapić/u], ["radoicic", /Radoi[čc]i[ćc]/u],
    ["djukanovic", /Vladimir\p{L}*\s+Đukanovi[ćc]/u], ["radic", /Aleksand\p{L}*\s+Radi[ćc]/u], ["saicic", /Radomir\p{L}*\s+Sai[čc]i[ćc]|\bSaičić/u], ["karic", /Bogoljub\p{L}*\s+Kari[ćc]/u], ["nestorovic", /Nestorovi[ćc]/u], ["pavlovic", /Brank\p{L}*\s+Pavlovi[ćc]/u], ["vucicevic", /Vučićević/u, 1], ["cupic", /Čupić/u], ["vucic", /Vučić(?!ević)/u, 1], ["dacic", /Dačić|Daci[ćc]a\b|\bDa[čc]i[ćc]/u], ["aleksic", /Miroslav\p{L}*\s+Aleksi[ćc]/u], ["jovanov", /Milenk\p{L}*\s+Jovanov(?!i)|\bJovanov(?:a|u|om)?(?![\p{L}])/u], ["mihajlovic", /Zoran\p{L}*\s+Mihajlovi[ćc]/u], ["gasic-j", /Jugoslav\p{L}*\s+Ga[šs]i[ćc]/u], ["soskic", /Dejan\p{L}*\s+Šoški[ćc]|\bŠoški[ćc]/u], ["sarovic", /Nemanj\p{L}*\s+Šarovi[ćc]|\bŠarovi[ćc]/u]];
  const personArt = x => {
    const h = x.headline || ""; let best = null; const hit = new Set();
    if (/Tramp|Trump/.test(h) && /kub/.test(plain(h)) && /napad|udar|vojn|bombard|raket|izvel|agresij|invazij/.test(plain(h))) return `img/teme/trump-kuba.webp?v=${ART_VER}`;   // Trump + Cuba strike: the dedicated illustration, not the plain portrait
    for (const [k, re, n] of PEOPLE) { const m = re.exec(h); if (m) hit.add(k); if (m && (!best || m.index < best.i)) best = {i: m.index, k, n}; }
    if (!best) return "";
    if (hit.has("lajen") && hit.has("kos")) return `img/lica/lajen-kos.webp?v=${ART_VER}`;   // both named in the headline: the two portraits side by side
    const v = best.n ? "-" + (1 + (parseInt(String(x.id).slice(-1), 16) || 0) % best.n) : "";
    return `img/lica/${best.k}${v}.webp?v=${ART_VER}`;
  };
  // Animirani portret (tihi loop) kao druga opcija uz statičnu sliku, samo za vesti o hapšenju. Statična slika ostaje podloga i rezerva.
  const ANIM = [[/Vučevi/u, /uhap[sš]|hapš|pritvor|zadrž|tereti|Bocar/iu, "img/anim/vucevic.mp4"]];
  const animArt = x => { const h = x.headline || ""; const a = ANIM.find(([p, q]) => p.test(h) && q.test(h)); return a ? `${a[2]}?v=${ART_VER}` : ""; };
  // Slike tema: priča dobija sliku teme ako je naslov jasno pominje (redosled je prioritet). Pravosuđe samo u Politici i Društvu (u Hronici je sirena); SAD i NIS se prepoznaju samo velikim slovima.
  const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj");
  const TOPIC_ART = [
    ["eksplozija", /baric|prva iskra|eksplozij|eksplodir/],
    ["hapsenje", /uhapsen|uhapsi|hapsenj|pritvor|zadrzan|privedeni|privodjen|pusten\w*\s+(?:da se brane\s+)?(?:sa\s+)?slobod|na slobodu|sa slobode|lisen\w*\s+slobod|istrazn\w*\s+zatvor|\bzatvor(?:a|u|om|i)?\b|osudjen|robij/],
    ["nbs", /narodn\w* bank\w* srbij|referentn\w* kamatn\w* stop/],
    ["rem", /\brem(?:a|u|om|e|i)?\b|regulatorn\w* tel\w* za elektronsk|elektronsk\w* medij/], ["nadstresnica", /nadstresnic|kanop/], ["voz", /\bvoz(?:a|u|om|e|i|ovi|ova|ovima)?\b|srbijavoz|zeleznic|zeleznick|\bprug(?:a|e|u|om)\b/], ["skola", /\bskol|ucenic|nastavnik|prosvet|\bdjak|vrtic/], ["zdravstvo", /bolnic|klinick\w* centar|\blekar|zdravstv|hitn\w* pomoc|dom\w* zdravlja/], ["vlast", /gradonacelnik|\bopstin|gradsk\w* uprav|gradsk\w* vlast|javn\w* preduzec|skupstin\w* grada/], ["deda-mraz", /deda mraz|djed mraz|novogodisnj\w*\s+(?:poklon|paketic)|paketic|\bpoklon|santa klaus/], ["nova-godina", /nov(?:a|e|u|oj|om)\s+godin|novogodisnj|\bjelk|silvest|vatromet/], ["bozic", /bozic|badnj|\bcesnic/], ["slavska", /slavsk|krsn\w*\s+slav|slav\w*\s+kolac|posn\w*\s+(?:pita|kuglic|recept)/], ["crkva", /crkv|patrijarh|\bsvet(?:i|og|om|a|e|u)\s+\w+|krsn\w*\s+slav|slavsk|nikoljdan|djurdjevdan|bozic|uskrs|vaskrs|manastir|svestenik|\bspc\b|vladik|bogosluz|vernik|mitropolit|eparhij/], ["litijum", /litijum|rio tinto|jadar/], ["kosovo", /kosov|pristin|kurti|kfor/],
    ["kina", /\bkin[aeiu]\b|kinesk|peking/], ["sad", /tramp|trump|vasington|bela kuc|ameri[ck]/],
    ["rusija-ukrajina", /ukrajin|rusij|rusk|moskv|kijev/], ["eu", /evropsk\w* unij|\beu\b|brisel|evropsk\w* komisij/],
    ["energetika", /naftn|gazprom|\bstruj[aeiu]?\b|energet|\beps\b/], ["protesti", /protest|studenti u blokadi|blokad|\bzbor|plenum/],
    ["izbori", /izbori|izbora|izborn|izbore|glasanj|birac|kampanj|kandidat/], ["skupstina", /skupstin|parlament|poslanic/],
    ["pravosudje", /tuzilast|tuzilac|sudij|presud|optuznic/], ["mediji", /medij|novinar|televizij|tabloid|\bn1\b|nova s\b/],
    ["region", /\bregion|zapadn\w* balkan|hrvatsk|bosn|crnogor|slovenij|makedon|sarajev|zagreb|podgoric|skoplj|republik\w* srpsk/]];
  const OLD_ART = new Set(["region"]);   // still in the old red style
  const HOLI = new Set(["deda-mraz", "nova-godina", "bozic", "slavska"]);
  const TOPIC_N = {eksplozija: 3, hapsenje: 3, nbs: 2};   // pictures per topic: eksplozija.webp, eksplozija-2.webp, eksplozija-3.webp (picked from the story id, same rule as ART_V)
  const idHash = id => [...String(id || "")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const topicArt = x => {
    const h = plain(x.headline);
    for (const [k, re] of TOPIC_ART) {
      const hit = re.test(h) || (k === "sad" && /\bSAD\b/.test(x.headline)) || (k === "energetika" && /\bNIS\b/.test(x.headline)) || (k === "nbs" && /\bNBS\b/.test(x.headline));
      if (hit && OLD_ART.has(k)) continue;   // old red-style art retired until redrawn: Region stories use the section picture, others their own section
      if (hit && !(k === "hapsenje" && !/^(Hronika|Društvo|Politika)$/.test(x.section)) && !(k === "pravosudje" && !/^(Politika|Društvo)$/.test(x.section)) && !(k === "eksplozija" && !/^(Hronika|Društvo)$/.test(x.section)) && !(k === "skola" && /gori|pogodjen|udar|napad|raket|dron|ubij|ubic|pretio|pretnj|poginu|mrtv|uhapsen|policij|nasilj|tuc/.test(h)) && !(HOLI.has(k) && (!/^(Društvo|Kultura|Ekonomija|Svet|Region|Vesti)$/.test(x.section) || /gori|pogodjen|udar|napad|raket|dron|plamen|pozar|haker|uhapsen|preminul|poginu|umr|mrtv|ubijen|policij|policajc|protest|strajk/.test(h))) && !(k === "crkva" && (!/^(Politika|Društvo)$/.test(x.section) || /gori|pogodjen|udar|napad|raket|dron|plamen|pozar|haker|uhapsen|preminul|poginu|umr|mrtv|ubijen|bulevar|\bpark/.test(h)))) { const h = k === "hapsenje" ? (/pusten|slobod|oslobod/.test(plain(x.headline)) ? 0 : /uhapsen|uhapsi|hapsenj|privede|privodj|zadrzan/.test(plain(x.headline)) ? 1 : 2) : idHash(x.id) % (TOPIC_N[k] || 1); return `img/teme/${k}${h ? "-" + (h + 1) : ""}.webp?v=${ART_VER}`; }
    }
    return "";
  };
  // several pictures per section, so a page does not repeat one image: a story always gets the same one (picked from its id)
  const ART_N = {politika: 3, ekonomija: 3, hronika: 3};   // e.g. {drustvo: 3}: drustvo.webp, drustvo-2.webp, drustvo-3.webp
  const ART_V = (sec, id) => { const k = ART[sec] || "vesti", n = ART_N[k] || 1, h = [...String(id || "")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % n;
    return `img/sekcije/${k}${h ? "-" + (h + 1) : ""}.webp?v=${ART_VER}`; };
  const ACR = /^(?:\p{Lu}{2,3}|NATO|BIRN|CRTA|KFOR|UEFA|FIFA|OEBS|OSCE|UNHCR|ELSA|NALED)$/u, WORDS = /^(?:TZV|I|U|NA|DA|ZA|SA|OD|DO|JE|SE|NE|LI|ILI|NI|TO|TA|TI|MI|VI|ON|ONA|ONI|NAS|VAS|SAM|SVE|JOŠ|ŠTA|KO|GDE|BEZ|PRE|POD|NAD|OVO|OVA|TOJ|ČAK|SAD|DAN|NOĆ|MOJ|TVOJ|KAD|ALI|ZBOG|IMA|NEMA|BIO|BILA|DVA|TRI|SVI|NJU|NJE|NJIH|NJEGA|NJOJ|MU|JOJ|IH|GA|ĆE|HIT|ŠOK|UŽAS|HAOS|VIDEO|FOTO|EVO|OVDE)$/u;
  const NAMES = new Map();   // names and places that this site's own headlines and summaries always write with a capital letter
  const learnNames = d => { const cap = new Map(), low = new Map(), bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    const txt = (d.stories || []).flatMap(x => [x.headline, x.summary]).concat((d.stories || []).flatMap(x => (x.items || []).map(a => a.title)));
    txt.forEach(t => { if (!t) return; String(t).split(/(?<=[.!?])\s+|\s[:–-]\s/).forEach(seg => { const w = seg.split(/\s+/).slice(1);
      if (seg.replace(/[^\p{Lu}]/gu, "").length > seg.length * .5) return;
      w.forEach(x => { const c = x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""); if (c.length < 3) return; const k = c.toLowerCase(); if (/^\p{Lu}\p{Ll}+$/u.test(c)) bump(cap, k + "|" + c); else if (/^\p{Ll}+$/u.test(c)) bump(low, k); }); }); });
    NAMES.clear(); const best = new Map(); cap.forEach((n, kc) => { const [k, c] = kc.split("|"); if (!best.has(k) || best.get(k)[0] < n) best.set(k, [n, c]); });
    best.forEach(([n, c], k) => { if (n >= 2 && n >= 9 * (low.get(k) || 0)) NAMES.set(k, c); }); };
  const calm = t => String(t || "").replace(/^[^a-zčćžšđ]{12,}?(?=[:\u201c"]|\s[a-zčćžšđ]|$)/u, run => { const w = run.split(/(\s+)/);
    if (w.filter(x => /\p{Lu}{2}/u.test(x)).length < 3) return run; let first = true;
    return w.map(x => { if (!/\p{L}/u.test(x)) return x; const core = x.replace(/[^\p{L}]/gu, "");
      let o = ACR.test(core) && !WORDS.test(core) ? x : x.toLowerCase();
      const nm = NAMES.get(core.toLowerCase()); if (nm && !(ACR.test(core) && !WORDS.test(core))) o = x.toLowerCase().replace(core.toLowerCase(), nm);
      if (first) { first = false; o = o.replace(/\p{L}/u, c => c.toUpperCase()); } return o; }).join(""); });
  const unent = t => typeof t !== "string" || t.indexOf("&") < 0 ? t : t.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&(quot|apos|lt|gt|nbsp|amp);/g, (m, n) => ({quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", amp: "&"}[n]));
  const prep = d => { fixAI(d); (d.stories || []).forEach(x => { x.headline = unent(x.headline); x.summary = unent(x.summary); (x.items || []).forEach(a => { a.title = unent(a.title); }); }); learnNames(d);
    const seen = new Set(), key = u => String(u || "").replace(/-\d{2,4}x\d{2,4}(?=\.)/, "").split("?")[0];
    (d.stories || []).forEach(x => { x.headline = calm(lat(x.headline)); x.summary = lat(x.summary).replace(/\s*\bThe post\b[\s\S]*$/, "");
      if (!OUTLET_PHOTOS) { x.photo_orig = x.image; const pa = personArt(x), ta = pa ? "" : topicArt(x); x.image = pa || ta || ART_V(x.section, x.id); x.anim = pa ? animArt(x) : ""; x.person = !!pa; x.topicArt = !!ta; x.image_source = ""; x.art = true; return; }
      if (x.image) { const k = key(x.image); if (seen.has(k)) { x.image = ""; x.image_source = ""; } else seen.add(k); } });
    ((d.briefing || {}).stories || []).forEach(x => { x.headline = lat(x.headline); });
    return d; };
  let D = prep(window.NEWS_DATA);
  // redesign preview: ?v2 turns the new home on in this browser, ?v1 turns it off
  const V2 = (() => { const q = location.search; try { if (/[?&]v2\b/.test(q)) localStorage.setItem("os_v2", "1"); if (/[?&]v1\b/.test(q)) localStorage.removeItem("os_v2"); return localStorage.getItem("os_v2") === "1"; } catch (_) { return /[?&]v2\b/.test(q); } })();
  if (V2) { const add = (rel, href) => { const l = document.createElement("link"); l.rel = rel; l.href = href; document.head.appendChild(l); };
    add("stylesheet", "https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400&display=swap"); }
  const app = document.getElementById("app");
  const MOTION = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) && "IntersectionObserver" in window;
  const ORDER = ["pro_government", "public", "mixed", "international", "critical"];
  const VAR = {pro_government: "var(--pg)", critical: "var(--cr)", public: "var(--pub)", mixed: "var(--mix)", international: "var(--intl)"};
  const LAB = {pro_government: "Opozicija", critical: "Provladini", public: "Javni servis", mixed: "Između kategorija", international: "Međunarodni"};
  const SECTION_ORDER = ["Politika", "Društvo", "Hronika", "Ekonomija", "Svet", "Region", "Kultura"];
  const TONES = {Politika: "#7d8a96", Društvo: "#6e7684", Hronika: "#2f3846", Ekonomija: "#5a6977", Svet: "#5d7894", Region: "#6c6a86", Kultura: "#7b8594", Vesti: "#80858c"};
  const EYE = '<svg class="eye" width="1em" height="1em" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/></svg>';

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const safe = u => /^https?:\/\//i.test(u || "") || /^img\/(?:sekcije|lica|teme)\//.test(u || "") ? u : "#";
  const src = id => D.sources.find(s => s.id === id) || {name: id, camp: "mixed"};
  const camp = id => src(id).camp;
  const clock = iso => new Date(iso).toLocaleTimeString("sr-Latn-RS", {hour: "2-digit", minute: "2-digit"});
  const day = iso => new Date(iso).toLocaleDateString("sr-Latn-RS", {weekday: "long", day: "numeric", month: "long", year: "numeric"});
  const pct = (s, k) => Math.round(100 * (s.split[k] || 0) / s.sources);
  const LOGO_SVG = `<path d="M9.58209 17.3169C8.52742 15.9609 8.00009 14.4166 8.00009 12.6839C8.00009 10.5746 8.75342 8.76657 10.2601 7.25991C11.6914 5.75324 13.4618 4.99991 15.5711 4.99991C17.6804 4.99991 19.4884 5.75324 20.9951 7.25991C22.4264 8.76657 23.1421 10.5746 23.1421 12.6839C23.1421 15.8479 22.1628 18.7482 20.2041 21.3849C18.2454 24.0969 15.6841 26.4699 12.5201 28.5039L10.0341 26.3569C10.9381 25.5282 11.7668 24.5112 12.5201 23.3059C13.1981 22.1759 13.6124 21.0836 13.7631 20.0289C12.0304 19.5769 10.6368 18.6729 9.58209 17.3169Z" fill="#0057B7"/><path d="M1.58209 12.3169C0.527422 10.9609 8.86917e-05 9.41657 8.86917e-05 7.68391C8.86917e-05 5.57457 0.753423 3.76657 2.26009 2.25991C3.69142 0.753241 5.46176 -9.34601e-05 7.57109 -9.34601e-05C9.68042 -9.34601e-05 11.4884 0.753241 12.9951 2.25991C14.4264 3.76657 15.1421 5.57457 15.1421 7.68391C15.1421 10.8479 14.1628 13.7482 12.2041 16.3849C10.2454 19.0969 7.68409 21.4699 4.52009 23.5039L2.03409 21.3569C2.93809 20.5282 3.76676 19.5112 4.52009 18.3059C5.19809 17.1759 5.61242 16.0836 5.76309 15.0289C4.03042 14.5769 2.63675 13.6729 1.58209 12.3169Z" fill="#D3001A"/><path d="M10.5933 18.3877C10.2278 18.069 9.89027 17.713 9.58252 17.3174C8.52785 15.9614 8.00049 14.4163 8.00049 12.6836C8.00056 10.5744 8.75366 8.76636 10.2603 7.25977C11.4936 5.96162 12.9787 5.22451 14.7153 5.04492C14.9993 5.8648 15.1421 6.74417 15.1421 7.68359C15.1421 10.8476 14.1623 13.7481 12.2036 16.3848C11.7057 17.0742 11.1691 17.7421 10.5933 18.3877Z" fill="#685C9A"/><path d="M32.241 21.2136C31.1283 21.2136 30.2074 20.9769 29.4782 20.5034C28.7491 20.0252 28.2354 19.3623 27.9371 18.5147C27.6435 17.6625 27.589 16.6705 27.7737 15.5389C27.9536 14.4215 28.3277 13.4437 28.8959 12.6056C29.464 11.7676 30.1861 11.1165 31.0621 10.6525C31.938 10.1838 32.9252 9.9494 34.0237 9.9494C35.1317 9.9494 36.0502 10.1885 36.7794 10.6667C37.5086 11.1402 38.0223 11.8031 38.3206 12.6554C38.6189 13.5076 38.6757 14.4996 38.491 15.6312C38.3064 16.7439 37.9276 17.7193 37.3547 18.5574C36.7818 19.3954 36.0597 20.0488 35.1885 20.5176C34.3173 20.9816 33.3348 21.2136 32.241 21.2136ZM32.5393 18.8699C33.0507 18.8699 33.5029 18.7254 33.8959 18.4366C34.2936 18.1431 34.6227 17.7453 34.8831 17.2434C35.1482 16.7368 35.3329 16.1639 35.4371 15.5247C35.5412 14.8949 35.5483 14.3362 35.4584 13.8485C35.3684 13.3561 35.179 12.9679 34.8902 12.6838C34.6061 12.3997 34.2155 12.2576 33.7183 12.2576C33.2069 12.2576 32.7524 12.4044 32.3547 12.698C31.9569 12.9868 31.6279 13.3845 31.3675 13.8912C31.107 14.3978 30.9247 14.9731 30.8206 15.617C30.7211 16.242 30.714 16.8007 30.7993 17.2931C30.8845 17.7808 31.0715 18.1667 31.3604 18.4508C31.6492 18.7302 32.0422 18.8699 32.5393 18.8699Z" fill="currentColor"/><path d="M38.8203 21.0005L41.2351 6.45508H44.2606L43.3657 11.9238H43.451C43.6309 11.6303 43.8724 11.332 44.1754 11.0289C44.4832 10.7212 44.8596 10.4655 45.3047 10.2619C45.7497 10.0536 46.2777 9.9494 46.8885 9.9494C47.6839 9.9494 48.3823 10.1577 48.9836 10.5744C49.585 10.9863 50.0182 11.609 50.2834 12.4423C50.5485 13.2709 50.5769 14.3102 50.3686 15.5602C50.1697 16.777 49.8028 17.8045 49.2677 18.6426C48.7374 19.4759 48.1006 20.108 47.3572 20.5389C46.6186 20.965 45.835 21.1781 45.0064 21.1781C44.4193 21.1781 43.9363 21.081 43.5575 20.8869C43.1835 20.6928 42.8923 20.4489 42.6839 20.1554C42.4756 19.8571 42.3265 19.5564 42.2365 19.2534H42.0873L41.8032 21.0005H38.8203ZM42.691 15.546C42.5869 16.1947 42.5845 16.7605 42.6839 17.2434C42.7881 17.7264 42.987 18.1028 43.2805 18.3727C43.5788 18.6378 43.9694 18.7704 44.4524 18.7704C44.9496 18.7704 45.3899 18.6355 45.7734 18.3656C46.1617 18.091 46.4836 17.7122 46.7393 17.2292C46.995 16.7415 47.1749 16.1805 47.2791 15.546C47.3785 14.9163 47.3809 14.3623 47.2862 13.8841C47.1915 13.4058 46.9974 13.0318 46.7038 12.7619C46.4103 12.492 46.0125 12.3571 45.5106 12.3571C45.0229 12.3571 44.585 12.4873 44.1967 12.7477C43.8132 13.0081 43.4912 13.3774 43.2308 13.8556C42.9751 14.3339 42.7952 14.8973 42.691 15.546Z" fill="currentColor"/><path d="M55.6215 21.2136C54.5041 21.2136 53.5784 20.9863 52.8445 20.5318C52.1106 20.0725 51.5945 19.4238 51.2962 18.5858C51.0027 17.743 50.9529 16.7463 51.1471 15.5957C51.3365 14.4735 51.7176 13.4887 52.2905 12.6412C52.8682 11.7936 53.5926 11.1331 54.4638 10.6596C55.335 10.1861 56.3057 9.9494 57.3758 9.9494C58.0955 9.9494 58.7465 10.0654 59.3289 10.2974C59.916 10.5247 60.4037 10.8703 60.792 11.3343C61.1802 11.7936 61.4454 12.3689 61.5874 13.0602C61.7342 13.7515 61.7318 14.5611 61.5803 15.4892L61.4454 16.3201H52.2408L52.532 14.4451H58.8956C58.9667 14.0095 58.9383 13.6236 58.8104 13.2875C58.6826 12.9513 58.4695 12.6885 58.1712 12.4991C57.8729 12.305 57.506 12.2079 57.0704 12.2079C56.6253 12.2079 56.2086 12.3168 55.8204 12.5346C55.4321 12.7524 55.1054 13.0389 54.8403 13.394C54.5798 13.7444 54.4117 14.1255 54.336 14.5375L54.0022 16.3983C53.9075 16.9712 53.9264 17.447 54.059 17.8258C54.1963 18.2046 54.4331 18.4887 54.7692 18.6781C55.1054 18.8627 55.5315 18.9551 56.0476 18.9551C56.3838 18.9551 56.6987 18.9077 56.9922 18.813C57.2905 18.7183 57.5557 18.5787 57.7877 18.394C58.0197 18.2046 58.2091 17.9702 58.3559 17.6909L61.1187 17.8755C60.863 18.5479 60.4747 19.135 59.9539 19.6369C59.4331 20.1341 58.8057 20.5223 58.0718 20.8017C57.3426 21.0763 56.5259 21.2136 55.6215 21.2136Z" fill="currentColor"/><path d="M76.0421 13.2022L73.2935 13.3727C73.2793 13.1312 73.213 12.9158 73.0947 12.7264C72.981 12.5323 72.8129 12.3784 72.5904 12.2647C72.3726 12.1511 72.098 12.0943 71.7665 12.0943C71.2694 12.0943 70.8267 12.2079 70.4384 12.4352C70.0501 12.6625 69.83 12.9537 69.7779 13.3088C69.7353 13.536 69.7945 13.7278 69.9555 13.8841C70.1164 14.0403 70.4408 14.1729 70.9285 14.2818L72.8461 14.6795C73.8688 14.8973 74.6074 15.2595 75.062 15.7662C75.5213 16.2728 75.6846 16.9357 75.552 17.7548C75.4337 18.4508 75.1283 19.0592 74.6358 19.5801C74.1434 20.0962 73.5184 20.4986 72.7608 20.7875C72.0033 21.0716 71.1628 21.2136 70.2395 21.2136C68.7575 21.2136 67.6306 20.9106 66.8589 20.3045C66.0871 19.6984 65.7154 18.877 65.7438 17.84L68.6983 17.6838C68.722 18.1288 68.8783 18.465 69.1671 18.6923C69.4559 18.9148 69.8513 19.0285 70.3532 19.0332C70.9166 19.0427 71.3948 18.9267 71.7878 18.6852C72.1856 18.439 72.4105 18.1407 72.4626 17.7903C72.5004 17.5441 72.4294 17.3452 72.2495 17.1937C72.0743 17.0422 71.7523 16.9167 71.2836 16.8173L69.4654 16.4409C68.4332 16.2278 67.6922 15.8467 67.2424 15.2974C66.7926 14.7482 66.6387 14.0498 66.7807 13.2022C66.8944 12.5252 67.1761 11.9451 67.6259 11.4622C68.0804 10.9745 68.6652 10.6004 69.3802 10.34C70.0999 10.0796 70.9119 9.9494 71.8162 9.9494C73.232 9.9494 74.2973 10.2406 75.0123 10.823C75.732 11.4054 76.0752 12.1984 76.0421 13.2022Z" fill="currentColor"/><path d="M83.7311 10.0914L83.3547 12.3642H76.778L77.1615 10.0914H83.7311ZM79.0791 7.47781H82.1047L80.4143 17.6483C80.367 17.9276 80.3741 18.1454 80.4356 18.3017C80.4972 18.4532 80.599 18.5597 80.741 18.6213C80.8878 18.6828 81.063 18.7136 81.2666 18.7136C81.4086 18.7136 81.5531 18.7018 81.6998 18.6781C81.8466 18.6497 81.9579 18.6284 82.0336 18.6142L82.1473 20.8656C81.9768 20.9177 81.7472 20.9745 81.4584 21.036C81.1743 21.0976 80.8381 21.1355 80.4498 21.1497C79.7112 21.1781 79.0862 21.081 78.5748 20.8585C78.0635 20.6312 77.6965 20.2832 77.474 19.8145C77.2514 19.3457 77.2041 18.7562 77.3319 18.046L79.0791 7.47781Z" fill="currentColor"/><path d="M83.0838 21.0005L84.902 10.0914H87.8352L87.5156 11.9949H87.6292C87.9417 11.3178 88.3608 10.8064 88.8863 10.4608C89.4167 10.1104 89.9872 9.93519 90.598 9.93519C90.7495 9.93519 90.9081 9.94466 91.0738 9.9636C91.2443 9.97781 91.3958 10.0015 91.5284 10.0346L91.0738 12.7264C90.9413 12.679 90.7519 12.6412 90.5057 12.6127C90.2642 12.5796 90.0345 12.563 89.8167 12.563C89.3764 12.563 88.9668 12.6601 88.5881 12.8542C88.2093 13.0436 87.8897 13.3088 87.6292 13.6497C87.3736 13.9906 87.2055 14.3836 87.125 14.8287L86.1094 21.0005H83.0838Z" fill="currentColor"/><path d="M93.2373 21.2065C92.546 21.2065 91.947 21.0858 91.4404 20.8443C90.9385 20.5981 90.5692 20.2335 90.3324 19.7505C90.0957 19.2676 90.0365 18.6686 90.1549 17.9537C90.2591 17.3476 90.4555 16.841 90.7444 16.4338C91.0379 16.0218 91.3954 15.6904 91.8168 15.4395C92.2382 15.1885 92.7046 14.9967 93.216 14.8642C93.7321 14.7316 94.2647 14.6416 94.814 14.5943C95.4484 14.528 95.9645 14.4641 96.3623 14.4025C96.7647 14.341 97.0654 14.2534 97.2643 14.1397C97.4631 14.0214 97.5839 13.8462 97.6265 13.6142V13.5716C97.6975 13.1265 97.6146 12.7808 97.3779 12.5346C97.1459 12.2837 96.7742 12.1582 96.2628 12.1582C95.7231 12.1582 95.2638 12.2766 94.885 12.5133C94.5109 12.7501 94.2434 13.0507 94.0824 13.4153L91.3268 13.188C91.573 12.5252 91.9447 11.9522 92.4418 11.4693C92.9437 10.9816 93.5474 10.6075 94.2529 10.3471C94.9584 10.082 95.7491 9.9494 96.6251 9.9494C97.2311 9.9494 97.7969 10.0204 98.3225 10.1625C98.8528 10.3045 99.3097 10.5247 99.6932 10.823C100.081 11.1213 100.361 11.5048 100.531 11.9735C100.706 12.4376 100.742 12.9939 100.638 13.6426L99.4091 21.0005H96.5398L96.7955 19.4877H96.7103C96.4783 19.8287 96.1942 20.1293 95.858 20.3897C95.5218 20.6454 95.1359 20.8467 94.7003 20.9934C94.2647 21.1355 93.777 21.2065 93.2373 21.2065ZM94.4518 19.1184C94.8921 19.1184 95.2969 19.0308 95.6663 18.8556C96.0403 18.6757 96.3481 18.4342 96.5895 18.1312C96.8358 17.8282 96.992 17.4849 97.0583 17.1014L97.243 15.9437C97.1483 16.0053 97.0109 16.0597 96.831 16.1071C96.6558 16.1544 96.4641 16.1994 96.2557 16.242C96.0521 16.2799 95.8462 16.3154 95.6378 16.3485C95.4295 16.377 95.2425 16.4054 95.0768 16.4338C94.7122 16.4859 94.3855 16.5687 94.0966 16.6824C93.8078 16.796 93.5734 16.9499 93.3935 17.144C93.2136 17.3334 93.1023 17.5701 93.0597 17.8542C92.9934 18.2662 93.0905 18.581 93.3509 18.7988C93.6161 19.0119 93.983 19.1184 94.4518 19.1184Z" fill="currentColor"/><path d="M105.047 14.6937L103.996 21.0005H100.978L102.796 10.0914H105.672L105.36 12.0162H105.481C105.826 11.377 106.314 10.8727 106.944 10.5034C107.578 10.1341 108.3 9.9494 109.11 9.9494C109.867 9.9494 110.5 10.1151 111.006 10.4466C111.518 10.778 111.877 11.2491 112.086 11.8599C112.299 12.4707 112.334 13.2022 112.192 14.0545L111.027 21.0005H108.002L109.074 14.5943C109.183 13.9267 109.098 13.4058 108.819 13.0318C108.544 12.653 108.101 12.4636 107.491 12.4636C107.083 12.4636 106.709 12.5512 106.368 12.7264C106.027 12.9016 105.741 13.1573 105.509 13.4934C105.282 13.8249 105.128 14.225 105.047 14.6937Z" fill="currentColor"/><path d="M117.541 21.2136C116.424 21.2136 115.498 20.9863 114.764 20.5318C114.03 20.0725 113.514 19.4238 113.216 18.5858C112.922 17.743 112.872 16.7463 113.067 15.5957C113.256 14.4735 113.637 13.4887 114.21 12.6412C114.788 11.7936 115.512 11.1331 116.383 10.6596C117.255 10.1861 118.225 9.9494 119.295 9.9494C120.015 9.9494 120.666 10.0654 121.248 10.2974C121.836 10.5247 122.323 10.8703 122.711 11.3343C123.1 11.7936 123.365 12.3689 123.507 13.0602C123.654 13.7515 123.651 14.5611 123.5 15.4892L123.365 16.3201H114.16L114.452 14.4451H120.815C120.886 14.0095 120.858 13.6236 120.73 13.2875C120.602 12.9513 120.389 12.6885 120.091 12.4991C119.792 12.305 119.426 12.2079 118.99 12.2079C118.545 12.2079 118.128 12.3168 117.74 12.5346C117.352 12.7524 117.025 13.0389 116.76 13.394C116.499 13.7444 116.331 14.1255 116.256 14.5375L115.922 16.3983C115.827 16.9712 115.846 17.447 115.979 17.8258C116.116 18.2046 116.353 18.4887 116.689 18.6781C117.025 18.8627 117.451 18.9551 117.967 18.9551C118.303 18.9551 118.618 18.9077 118.912 18.813C119.21 18.7183 119.475 18.5787 119.707 18.394C119.939 18.2046 120.129 17.9702 120.275 17.6909L123.038 17.8755C122.783 18.5479 122.394 19.135 121.873 19.6369C121.353 20.1341 120.725 20.5223 119.991 20.8017C119.262 21.0763 118.445 21.2136 117.541 21.2136Z" fill="currentColor"/>`;
  const brand = (h, label = "Obe strane") => `<svg class="brand-logo" role="img" aria-label="${label}" height="${h}" width="${Math.round(h * 124 / 29)}" viewBox="0 0 124 29" xmlns="http://www.w3.org/2000/svg">${LOGO_SVG}</svg>`;
  const mark = (n, gap = 3) => `<span class="mark" aria-hidden="true" style="width:${n}px;height:${n}px"><i></i><b style="width:${gap}px"></b><i></i></span>`;
  const bar = (s, h = 6) => { if (h <= 4) {   // small: opozicioni | svi ostali | provladini
      const pg = s.split.pro_government || 0, cr = s.split.critical || 0, o = s.sources - pg - cr;
      const seg = (n, c, t) => n ? `<i style="width:${100 * n / s.sources}%;background:${c}" title="${t}: ${n}"></i>` : "";
      return `<div class="bar" style="height:${h}px">${seg(pg, VAR.pro_government, LAB.pro_government)}${seg(o, "var(--mix)", "Ostali")}${seg(cr, VAR.critical, LAB.critical)}</div>`; }
    return `<div class="bar${h >= 8 ? " bar-x" : ""}" style="height:${h}px"${h >= 8 ? ` data-id="${s.id}"` : ""}>${ORDER.filter(k => s.split[k]).map(k =>
      h >= 8 ? `<i data-k="${k}" tabindex="0" role="button" aria-label="${LAB[k]}: ${s.split[k]} ${form(s.split[k], "medij")}. Prikaži medije." style="width:${100 * s.split[k] / s.sources}%;background:${VAR[k]}"></i>`
        : `<i style="width:${100 * s.split[k] / s.sources}%;background:${VAR[k]}" title="${LAB[k]}: ${s.split[k]}"></i>`).join("")}</div>`; };
  const cov = s => `<div class="cov"><span class="pg"><b>${pct(s, "pro_government")}%</b> opozicioni</span><span>${s.sources} medija</span><span class="cr"><b>${pct(s, "critical")}%</b> provladini</span></div>`;
  const dot = k => `<i class="dot" style="background:${VAR[k]}"></i>`;
  const kick = (t, cls = "") => `<div class="kicker ${cls}">${t}</div>`;
  const link = s => `vest/${s.id}/`;
  const secKick = (s, extra) => kick([s.section ? esc(s.section) : "", extra].filter(Boolean).join(" · "));
  function photo(s, ratio = "3/2", lead = false) {
    const tone = TONES[s.section] || TONES.Vesti;
    const img = s.image ? `<img src="${esc(safe(s.image))}" alt="" ${lead ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('has-img');this.remove()">` : "";
    const vid = s.anim ? `<video class="ph-anim" src="${esc(s.anim)}" muted loop playsinline autoplay preload="metadata" aria-hidden="true" tabindex="-1" disablepictureinpicture></video>` : "";
    return `<div class="ph${s.image ? " has-img" : ""}${s.art ? (ratio === "1/1" ? " art art-sq" : " art") + (s.person ? " art-p" : s.topicArt ? " art-t" : "") : ""}" style="aspect-ratio:${ratio};${s.art ? "" : `background:${tone}`}">${img}${vid}<span>${esc(s.section || "Vesti")}</span></div>`;
  }
  // Serbian number agreement: 1 opozicioni, 2-4 opoziciona, 5+ opozicionih (11-14 -> many)
  const FORMS = {pro_government: ["opozicioni", "opoziciona", "opozicionih"], critical: ["provladini", "provladina", "provladinih"],
                 public: ["javni servis", "javna servisa", "javnih servisa"], mixed: ["mešoviti", "mešovita", "mešovitih"], international: ["međunarodni", "međunarodna", "međunarodnih"], medij: ["medij", "medija", "medija"], prica: ["priča", "priče", "priča"], ostali: ["ostali", "ostala", "ostalih"]};
  const form = (n, k) => { const f = FORMS[k], d = n % 10, h = n % 100; return n === 1 || (d === 1 && h !== 11) ? f[0] : (d >= 2 && d <= 4 && (h < 12 || h > 14)) ? f[1] : f[2]; };
  const tidy = (t, max) => {   // calm a SHOUTED first word, optionally shorten
    t = String(t || "").replace(/^([A-ZČĆŽŠĐ]{3,})(?=[\s,])/, w => w[0] + w.slice(1).toLowerCase());
    return max && t.length > max ? t.slice(0, t.lastIndexOf(" ", max)) + "…" : t;
  };
  const firstOf = (s, k) => s.items.find(i => camp(i.source) === k);
  const bsLabel = k => k === "pro_government" ? "Prećutali opozicioni" : "Prećutali provladini";
  const secsWithNews = () => SECTION_ORDER.filter(n => D.stories.some(s => s.section === n));
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (_) { return ""; } };
  const initials = n => String(n).replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  // outlet logo: our own file in site/logos/<id>.png if present, otherwise the site's icon; initials underneath as fallback
  function logo(id, size = 18) {
    const s = src(id);
    if (s.logo) return `<img class="lg" src="${esc(s.logo)}" alt="" aria-hidden="true" width="${size}" height="${size}" style="width:${size}px;height:${size}px;background:none;border-radius:${Math.max(3, Math.round(size * .1))}px">`;
    const url = s.home ? `https://icons.duckduckgo.com/ip3/${host(s.home)}.ico` : "";
    return `<span class="lg" style="width:${size}px;height:${size}px;font-size:${Math.max(8, Math.round(size * .4))}px" aria-hidden="true">${esc(initials(s.name))}${url ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>`;
  }
  const outletLink = id => `<a href="#/izvor/${encodeURIComponent(id)}" style="text-decoration:underline;text-underline-offset:2px">${esc(src(id).name)}</a>`;
  const out = (url, sid) => `href="${esc(safe(url))}" target="_blank" rel="noopener" data-s="${esc(sid)}"`;
  const topicName = slug => ((D.topics || []).find(t => t.slug === slug) || {name: slug}).name;
  const sumSplit = list => { const split = {}; list.forEach(s => Object.entries(s.split).forEach(([k, n]) => split[k] = (split[k] || 0) + n)); return {split, sources: Object.values(split).reduce((a, b) => a + b, 0)}; };
  const share = (o, k) => o.sources ? Math.round(100 * (o.split[k] || 0) / o.sources) : 0;

  // "Moja medijska ishrana": kept only in this browser (localStorage), never sent anywhere
  const DIET = "obe-strane-ishrana";
  const diet = () => { try { const d = JSON.parse(localStorage.getItem(DIET) || "{}"); return {reads: d.reads || [], views: d.views || []}; } catch (_) { return {reads: [], views: []}; } };
  const saveDiet = d => { try { const cut = Date.now() - 60 * 864e5;
    localStorage.setItem(DIET, JSON.stringify({reads: d.reads.filter(r => r.t > cut).slice(-600), views: d.views.filter(r => r.t > cut).slice(-600)})); } catch (_) {} };
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[data-s]");
    if (!a) return;
    const d = diet(), before = dietShare(d.reads); d.reads.push({s: a.dataset.s, c: camp(a.dataset.s), t: Date.now()}); saveDiet(d);
    dietToast(before, dietShare(d.reads));
  });
  // ---- coverage-bar popover: which outlets make up this part of the bar
  const pop = document.createElement("div"); pop.className = "barpop"; pop.hidden = true; pop.setAttribute("role", "dialog"); document.body.appendChild(pop);
  let popFor = null, popT = 0;
  const popHide = () => { pop.hidden = true; if (popFor) popFor.classList.remove("on"); popFor = null; };
  const popShow = seg => {
    clearTimeout(popT); if (popFor === seg && !pop.hidden) return;
    const b = seg.closest(".bar-x"), st = D.stories.find(x => x.id === b.dataset.id), k = seg.dataset.k; if (!st) return;
    const seen = new Set(), arts = st.items.filter(i => camp(i.source) === k && !seen.has(i.source) && seen.add(i.source));
    pop.innerHTML = `<div class="bp-h" style="color:${VAR[k]}">${LAB[k]} · ${arts.length} ${form(arts.length, "medij")}</div>
      ${arts.map(i => `<a class="bp-i" ${out(i.url, i.source)}>${logo(i.source, 18)}<span><b>${esc(src(i.source).name)}</b><span class="bp-t">${esc(i.title)}</span></span></a>`).join("")}`;
    if (popFor) popFor.classList.remove("on"); popFor = seg; seg.classList.add("on");
    pop.hidden = false;
    const r = seg.getBoundingClientRect(), w = Math.min(340, innerWidth - 24);
    pop.style.width = w + "px";
    pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + scrollX + "px";
    pop.style.top = r.bottom + scrollY + 10 + "px";
  };
  const popLater = () => { clearTimeout(popT); popT = setTimeout(popHide, 220); };
  document.addEventListener("pointerover", e => { const seg = e.target.closest && e.target.closest(".bar-x i"); if (seg && e.pointerType === "mouse") popShow(seg); else if (e.target.closest && e.target.closest(".barpop")) clearTimeout(popT); });
  document.addEventListener("pointerout", e => { if (e.pointerType === "mouse" && e.target.closest && (e.target.closest(".bar-x i") || e.target.closest(".barpop"))) popLater(); });
  document.addEventListener("click", e => { const seg = e.target.closest && e.target.closest(".bar-x i");
    if (seg) { e.preventDefault(); popFor === seg && !pop.hidden ? popHide() : popShow(seg); } else if (!(e.target.closest && e.target.closest(".barpop"))) popHide(); });
  document.addEventListener("focusin", e => { const seg = e.target.closest && e.target.closest(".bar-x i"); if (seg) popShow(seg); else if (!(e.target.closest && e.target.closest(".barpop"))) popHide(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { const f = popFor; popHide(); f && f.focus(); }
    else if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".bar-x i")) { e.preventDefault(); const a = pop.querySelector("a"); a && a.focus(); } });
  addEventListener("hashchange", popHide);

  // ---- 8. reading an article nudges "Moja medijska ishrana": a small bar shows the new balance
  const dietShare = reads => { const n = reads.length || 1, c = k => reads.filter(r => r.c === k).length;
    return {pg: c("pro_government") / n * 100, cr: c("critical") / n * 100, n: reads.length}; };
  let toastT = 0;
  function dietToast(before, after) {
    let t = document.querySelector(".dtoast");
    if (!t) { t = document.createElement("div"); t.className = "dtoast"; t.setAttribute("role", "status"); document.body.appendChild(t);
      t.addEventListener("mouseenter", () => clearTimeout(toastT)); t.addEventListener("mouseleave", () => { toastT = setTimeout(() => t.classList.remove("in"), 2500); }); }
    const seg = (x, c) => `<i style="width:${x}%;background:${c}"></i>`;
    const mid = x => Math.max(0, 100 - x.pg - x.cr);
    t.innerHTML = `<div class="dt-h">Vaša medijska ishrana <a href="#/moja-ishrana">Pogledaj</a></div>
      <div class="dt-bar">${seg(before.pg, "var(--pg)")}${seg(mid(before), "var(--mix)")}${seg(before.cr, "var(--cr)")}</div>
      <div class="dt-n"><span style="color:var(--pg)"><b>${Math.round(after.pg)}%</b> opozicioni</span><span>${after.n} ${after.n === 1 ? "članak" : after.n % 10 >= 2 && after.n % 10 <= 4 && (after.n % 100 < 12 || after.n % 100 > 14) ? "članka" : "članaka"}</span><span style="color:var(--cr)"><b>${Math.round(after.cr)}%</b> provladini</span></div>`;
    t.classList.add("in");
    requestAnimationFrame(() => requestAnimationFrame(() => { const is = t.querySelectorAll(".dt-bar i"); [after.pg, mid(after), after.cr].forEach((x, i) => is[i].style.width = x + "%"); }));
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("in"), 6000);
  }
  const balanceObj = () => { const sh = (D.balance && D.balance.shown) || {}; return {split: sh, sources: Object.values(sh).reduce((a, b) => a + b, 0)}; };

  const SOCIAL = [["Facebook", "https://www.facebook.com/profile.php?id=1430210050185408", '<path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.7V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.4H7.7V13h2.7v8z"/>'],
    ["Instagram", "https://www.instagram.com/obestrane.rs", '<path d="M12 7.3A4.7 4.7 0 1 0 12 16.7 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zM17.1 5.6a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.200zM12 3c-2.4 0-2.7 0-3.7.1-2.500.1-3.900 1.500-4 4C4.200 8.100 4.200 8.400 4.200 12s0 3.900.1 4.900c.1 2.500 1.500 3.900 4 4 1 .1 1.300.1 3.700.1s2.700 0 3.700-.1c2.500-.1 3.900-1.500 4-4 .1-1 .1-1.300.1-4.900s0-3.900-.1-4.900c-.1-2.500-1.500-3.900-4-4C14.700 3 14.400 3 12 3zm0 1.600c2.400 0 2.700 0 3.600.1 1.700.1 2.600 1 2.700 2.700.1.900.1 1.200.1 3.600s0 2.700-.1 3.600c-.1 1.700-1 2.600-2.700 2.700-.9.1-1.200.1-3.600.1s-2.700 0-3.600-.1c-1.700-.1-2.600-1-2.700-2.700-.1-.9-.1-1.200-.1-3.600s0-2.700.1-3.600c.1-1.700 1-2.600 2.700-2.700.9-.1 1.200-.1 3.600-.1z"/>'],
    ["X", "https://x.com/obestrane", '<path d="M17.8 3h3.100l-6.800 7.700L22 21h-6.200l-4.900-6.300L5.300 21H2.200l7.300-8.300L2 3h6.400l4.400 5.800zm-1.100 16.200h1.700L7.300 4.700H5.500z"/>']];
  const socials = cls => `<span class="${cls}">${SOCIAL.map(([n, u, d]) => `<a href="${u}" target="_blank" rel="noopener" aria-label="Obe strane na mreži ${n}" title="${n}"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg></a>`).join("")}</span>`;
  function header(active) {
    return `
    <div class="util"><div class="wrap">
      <span class="date">${esc(day(D.generated))} · ažurirano u ${clock(D.generated)}<span class="u-stats"> · ${D.articles.toLocaleString("sr-RS")} članaka · ${D.sources.filter(x => !x.paused).length} medija · ${D.stories.length} priča</span></span>
      ${socials("soc soc-u")}
      <form id="search" role="search"><label class="vh" for="q">Pretraga</label><input id="q" type="search" placeholder="Pretraži vesti…"><button class="btn dark" type="submit">Traži</button></form>
    </div></div>
    <header class="wrap mast"><a href="#/" class="mast-logo">${brand(56)}</a><button class="s-tog" type="button" aria-label="Pretraga" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></button><button class="b-tog" type="button" aria-label="Meni" aria-expanded="false" aria-controls="drawer"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <div class="tag"><b>Ista vest, dve strane.</b> Uporedite kako je prenose opozicioni i provladini mediji, i šta jedna strana prećuti.</div></header>
    <div class="wrap hd-bar">
      <nav class="sections" aria-label="Rubrike">
        <a href="#/" class="${active === "home" ? "on" : ""}">Naslovna</a>
        <a href="#/slepe-tacke" class="amber ${active === "bs" ? "on" : ""}">${EYE}Slepe tačke</a>
        <span class="sep" aria-hidden="true"></span>
        ${secsWithNews().map(n => `<a href="#/rubrika/${encodeURIComponent(n)}" class="${active === n ? "on" : ""}">${n}</a>`).join("")}
        <span class="sep" aria-hidden="true"></span>
        <a href="#/brifing" class="${active === "brief" ? "on" : ""}">Brifing</a>
        <a href="#/izvori" class="${active === "src" ? "on" : ""}">Izvori</a>
      </nav>
    </div>
    ${active === "home" || active === "topic" ? `<div class="wrap">${focusBar()}</div>` : ""}
    ${ticker()}`;
  }
  function ticker() {
    const latest = D.stories.filter(st => st.sources >= 3).map(st => { const it = st.items.slice().sort((a, b) => b.published.localeCompare(a.published))[0]; return {st, it}; })
      .sort((a, b) => b.it.published.localeCompare(a.it.published)).slice(0, 28);
    if (latest.length < 4) return "";
    const ago = t => { const m = Math.max(1, Math.round((Date.now() - new Date(t)) / 6e4)); return m < 60 ? `${m} min` : `${Math.round(m / 60)} h`; };
    const items = latest.map(({st, it}) => `<a class="tk-i" href="${link(st)}"><span class="tk-dot" style="background:${VAR[camp(it.source)] || "var(--mix)"}"></span>${st.section ? `<b>${esc(st.section)}</b>` : ""}<span>${esc(lat(it.title))}</span><time>${esc(src(it.source).name)} · ${ago(it.published)}</time></a>`).join("");
    return `<div class="tk" aria-label="Najnovije vesti"><div class="wrap tk-in"><span class="tk-lab"><span class="tk-live" aria-hidden="true"></span>Najnovije</span>
      <div class="tk-win"><div class="tk-track" style="animation-duration:${latest.length * 7}s">${items}<span aria-hidden="true" class="tk-dup">${items}</span></div></div></div></div>`;
  }
  function focusBar() {
    const t = (D.topics || []).filter(x => x.stories >= 2).sort((a, b) => b.stories - a.stories).slice(0, 8);
    if (!t.length) return `<div class="focus"><b>U fokusu</b>${D.stories.slice(0, 6).map(s => `<a href="${link(s)}">${esc(s.headline.split(/[:,–]/)[0].split(" ").slice(0, 5).join(" "))}</a>`).join("")}</div>`;
    const cur = location.hash.startsWith("#/tema/") ? decodeURIComponent(location.hash.slice(7)) : "";
    return `<div class="focus"><b>U fokusu</b>${t.map(x => `<a href="#/tema/${x.slug}" style="${x.slug === cur ? "font-weight:700;color:var(--ink)" : ""}">${esc(x.name)}</a>`).join("")}</div>`;
  }
  function compactHeader(sec) {
    return `<header class="compact-head"><div class="wrap">
      <a class="logo" href="#/">${brand(34)}</a>
      <nav aria-label="Rubrike"><a href="#/slepe-tacke" class="sig">${EYE}Slepe tačke</a>${secsWithNews().slice(0, 5).map(n => `<a href="#/rubrika/${encodeURIComponent(n)}" style="${n === sec ? "border-bottom:2px solid var(--ink)" : ""}">${n}</a>`).join("")}<a href="#/brifing">Brifing</a></nav>
      <a class="btn dark" href="#/">Naslovna</a></div></header>${ticker()}`;
  }
  const footer = () => siteFoot(false);
  function balanceLine() {
    const b = balanceObj();
    if (!b.sources) return "Prototip";
    const o = 100 - share(b, "pro_government") - share(b, "critical");
    return `<a href="#/o-nama/balans">Naš balans</a>: prikazali smo ${share(b, "pro_government")}% opozicionih, ${share(b, "critical")}% provladinih i ${o}% ostalih objava`;
  }
  // Buttondown username (buttondown.com/<name>). While it is empty the box says "uskoro" and stores nothing.
  const BRIEFING_LIST = "srdjan";
  // compact sign-up: one row, no image. `where` is only used for analytics.
  const nlMini = (where, title, text) => `<section class="nlm" aria-label="Bilten"><div class="nlm-t"><b>${title || "Jutarnji brifing"}${BRIEFING_LIST ? "" : " · uskoro"}</b><span>${text || "Pet minuta, obe strane, svako jutro u 7. <a href=\"#/brifing\">Današnji brifing</a>"}</span></div>
      <form class="nlf" data-where="${where}"${BRIEFING_LIST ? ` action="https://buttondown.com/api/emails/embed-subscribe/${BRIEFING_LIST}" method="post" target="buttondown-popup"` : ""}><label class="vh" for="nl-${where}">Vaša e-adresa</label><input id="nl-${where}" type="email" name="email" required placeholder="Vaša e-adresa" autocomplete="email">${BRIEFING_LIST ? '<input type="hidden" value="1" name="embed">' : ""}<button type="submit">Prijavi se</button></form>
      ${BRIEFING_LIST ? '<p class="nlm-fine">Jedan mejl dnevno. Odjava jednim klikom. Adresu čuva servis Buttondown i koristi je samo za brifing.</p>' : ""}</section>`;
  const newsletter = () => nlMini("page");

  // a blindspot shows the silence itself: one side full, the other an empty dashed outline (pro-government always left)
  const silence = s => {
    const quiet = s.blindspot, loud = quiet === "pro_government" ? "critical" : "pro_government", n = s.split[loud] || 0;
    const half = k => k === quiet ? `<span class="gone" style="border-color:${VAR[k]}"></span>` : `<span style="background:${VAR[k]}"></span>`;
    const lab = k => k === quiet ? `<span style="color:${VAR[k]}">0 ${k === "pro_government" ? "opozicionih" : "provladinih"}</span>` : `<span style="color:${VAR[k]}">${n} ${form(n, k)}</span>`;
    return `<div class="sil">${half("pro_government")}${half("critical")}</div><div class="sil-lab">${lab("pro_government")}${lab("critical")}</div>`;
  };
  const railItem = s => `<a class="rail-item" href="${link(s)}"><div class="hl">${esc(s.headline)}</div>${silence(s)}</a>`;
  const stripCard = s => `<a href="${link(s)}">${photo(s)}<div style="margin-top:12px">${secKick(s)}<div class="hl">${esc(s.headline)}</div>${bar(s)}${cov(s)}</div></a>`;
  const listItem = (s, showSec) => `<a class="li" href="${link(s)}">${showSec ? secKick(s) : ""}<div class="hl">${esc(s.headline)}</div>${bar(s, 4)}<div class="meta" style="margin-top:6px">${s.sources} medija · prvi: ${esc(src(s.broke).name)} u ${clock(s.first)}</div></a>`;
  // "Još vesti": filterable cards; each outlet that carried the story is one dot, opozicioni left, provladini right
  const DOT_ORDER = ["pro_government", "public", "mixed", "international", "critical"];
  const dots = s => { const out = []; DOT_ORDER.forEach(k => { for (let i = 0; i < (s.split[k] || 0); i++) out.push(k); });
    return `<div class="mv-dots" role="img" aria-label="${s.sources} medija: ${s.split.pro_government || 0} opozicionih, ${s.split.critical || 0} provladinih">${out.map(k => `<i style="background:${VAR[k]}"></i>`).join("")}</div>`; };
  const moreNews = (list, total) => { if (!list.length) return "";
    const secs = SECTION_ORDER.filter(n => list.some(s => s.section === n));
    return `<section class="mv" aria-label="Još vesti"><div class="sec-head"><h2>Još vesti</h2><span class="meta">${total} priča sa 2+ medija</span></div>
      ${secs.length > 1 ? `<div class="mv-tabs" role="group" aria-label="Rubrike"><button type="button" class="mv-tab on" data-sec="" aria-pressed="true">Sve <b>${list.length}</b></button>${secs.map(n => `<button type="button" class="mv-tab" data-sec="${esc(n)}" aria-pressed="false">${esc(n)} <b>${list.filter(s => s.section === n).length}</b></button>`).join("")}</div>` : ""}
      <div class="mv-grid">${list.map(s => `<a class="mv-c" href="${link(s)}" data-sec="${esc(s.section || "")}">${s.person || s.topicArt ? photo(s) : `<div class="mv-ph">${dots(s)}<span>${s.sources} medija</span></div>`}<div class="mv-k">${esc(s.section || "Vesti")} · ${clock(s.first)}</div><h3>${esc(tidy(s.headline))}</h3>${s.person || s.topicArt ? dots(s) : ""}<div class="mv-m">${s.sources} medija · prvi: ${esc(src(s.broke).name)}</div></a>`).join("")}</div></section>`; };
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".mv-tab"); if (!b) return;
    const box = b.closest(".mv"), sec = b.dataset.sec;
    box.querySelectorAll(".mv-tab").forEach(t => { const on = t === b; t.classList.toggle("on", on); t.setAttribute("aria-pressed", on); });
    box.querySelectorAll(".mv-c").forEach(c => c.hidden = !!sec && c.dataset.sec !== sec); });
  // the typical headline of a side: calm (not shouting) and closest in wording to the side's other headlines
  const capsShare = t => String(t).replace(/[^\p{Lu}]/gu, "").length / (String(t).replace(/[^\p{L}]/gu, "").length || 1);
  const typical = all => { const calmL = all.filter(i => capsShare(i.title) < .35), list = calmL.length ? calmL : all; if (list.length < 3) return list[0]; const T = list.map(i => tokSet(i.title));
    let best = 0, bs = -1; T.forEach((a, i) => { const sc = T.reduce((t, b, j) => t + (i === j ? 0 : jac(a, b)), 0); if (sc > bs) { bs = sc; best = i; } }); return list[best]; };

  // compact "Licem u lice" under the lead story on the home page
  function quotes(s) {
    const L = {pro_government: s.items.filter(i => camp(i.source) === "pro_government"), critical: s.items.filter(i => camp(i.source) === "critical")};
    if (!L.pro_government.length && !L.critical.length) return "";
    const order = parseInt(s.id.slice(-2), 16) % 2 === 0 ? ["pro_government", "critical"] : ["critical", "pro_government"];
    const face = k => { const list = L[k], word = k === "pro_government" ? "opozicioni" : "provladini";
      const lab = `<div class="lm-lab" style="--c:${VAR[k]}"><i></i>${LAB[k]} <span>${list.length} ${list.length === 1 ? "naslov" : "naslova"}</span></div>`;
      if (!list.length) return `<div class="lm-face lm-empty">${lab}<p class="lm-silent">${word[0].toUpperCase() + word.slice(1)} mediji ovu vest nisu objavili.</p></div>`;
      const r = typical(list);
      return `<div class="lm-face" style="--c:${VAR[k]}">${lab}<p class="lm-q"><a ${out(r.url, r.source)}>${esc(r.title)}</a></p><div class="lm-who">${esc(src(r.source).name)} · ${clock(r.published)}</div></div>`; };
    return `<div class="lm"><div class="lm-head"><span class="lm-h">Licem u lice</span><a href="${link(s)}">Svi naslovi</a></div>
      <div class="lm-faces">${face(order[0])}<span class="lm-vs" aria-hidden="true">vs</span>${face(order[1])}</div></div>`;
  }

  // home layout blocks, in the live site's style
  const lvMeta = s => `<div class="meta">${s.sources} medija · prvi: ${esc(src(s.broke).name)} u ${clock(s.first)}</div>`;
  const lvDek = (s, n = 120) => s.summary ? `<p class="lv-dek">${esc(tidy(s.summary, n))}</p>` : "";
  const lvCard = (s, ratio = "3/2") => `<a class="lv-card" href="${link(s)}">${photo(s, ratio)}${secKick(s)}<div class="hl">${esc(s.headline)}</div>${lvDek(s)}${bar(s, 4)}<div style="margin-top:6px">${lvMeta(s)}</div></a>`;
  const lvRow = s => `<a class="lv-row${s.image ? "" : " no-pic"}" href="${link(s)}"><div>${secKick(s)}<div class="hl">${esc(s.headline)}</div>${bar(s, 4)}<div style="margin-top:6px">${lvMeta(s)}</div></div>${s.image ? photo(s, "1/1") : ""}</a>`;
  const lvBs = s => `<a class="rail-item${s.image ? "" : " no-pic"}" href="${link(s)}"><div><div class="hl">${esc(s.headline)}</div>${silence(s)}</div>${s.image ? photo(s, "1/1") : ""}</a>`;
  // coverage widget inside the featured picture (like Ground News): split bar + share of opposition / pro-government media
  const lvCov = s => s.sources ? `<div class="lv-cov" role="img" aria-label="${s.sources} medija: ${pct(s, "pro_government")}% opozicioni, ${pct(s, "critical")}% provladini"><div class="lv-cov-bar">${ORDER.filter(k => s.split[k]).map(k => `<i style="flex:${s.split[k]};background:${VAR[k]}"></i>`).join("")}</div><div class="lv-cov-row"><span><i class="dot" style="background:${VAR.pro_government}"></i><b>${pct(s, "pro_government")}%</b> opozicioni</span><span class="lv-cov-n">${s.sources} medija</span><span><b>${pct(s, "critical")}%</b> provladini<i class="dot" style="background:${VAR.critical}"></i></span></div></div>` : "";
  const lvOver = (s, ratio, tag) => `<a class="lv-over" href="${link(s)}">${photo(s, ratio, true)}<div class="lv-over-txt">${secKick(s)}<${tag}${tag === "h2" && s.headline.length > 70 ? ` class="long${s.headline.length > 110 ? " xlong" : ""}"` : ""}>${esc(s.headline)}</${tag}>${lvCov(s)}<div class="lv-over-meta">Prvi je objavio ${esc(src(s.broke).name)} u ${clock(s.first)}</div></div></a>`;
  const lvHead = (title, href, label) => `<div class="sec-head"><h2>${title}</h2>${href ? `<a href="${href}">${label} →</a>` : ""}</div>`;

  const INTRO_KEY = "os_intro_seen";
  const introSeen = () => { try { return localStorage.getItem(INTRO_KEY) === "1"; } catch (_) { return false; } };
  const introStrip = () => introSeen() ? "" : `<section class="intro" aria-label="Šta je Obe strane"><div class="wrap intro-in">
    <div class="intro-h">Prvi put ovde? <b>Obe strane</b> povezuje vesti o istom događaju iz ${D.sources.filter(x => !x.paused).length} medija.</div>
    <ul class="intro-l"><li><b>Iste vesti, uporedo.</b> Naslovi opozicionih i provladinih medija jedni pored drugih.</li>
      <li><b>Slepe tačke.</b> Šta je objavila samo jedna strana, a druga prećutala.</li>
      <li><b>Bez naših tekstova.</b> Sve vodi na izvorne članke.</li></ul>
    <div class="intro-a"><button class="btn dark" type="button" id="intro-ok">Razumem</button><a href="metodologija/" class="intro-more">Kako radimo</a></div></div></section>`;
  // what the colours of a coverage bar mean, shown once under the lead story
  const barKey = () => `<div class="bar-key">${ORDER.map(k => `<span><i style="background:${VAR[k]}"></i>${LAB[k]}</span>`).join("")}</div>`;
  function home() {
    const S = D.stories;
    if (!S.length) return `${header("home")}<div class="wrap empty">Još nema dovoljno podataka. Sledeće prikupljanje je za najviše 15 minuta.</div>${footer()}`;
    const used = new Set();
    const take = (list, n) => list.filter(s => !used.has(s.id)).slice(0, n).map(s => (used.add(s.id), s));
    // stories with a sharp photo go first where a photo is shown big
    const pick = (n, win) => { const pool = S.filter(s => !used.has(s.id)).slice(0, win);
      const sel = [...pool.filter(s => s.image), ...pool.filter(s => !s.image)].slice(0, n); sel.forEach(s => used.add(s.id)); return sel; };
    const [top] = pick(1, 3);
    // blindspots are placed next, so a story shows up in exactly one place on the page
    const bsAll = S.filter(s => s.blindspot), bs = bsAll.filter(s => !used.has(s.id));
    const bsTop = bs.slice().sort((a, b) => b.sources - a.sources).slice(0, 3);
    const bsDay = bsTop.find(s => s.image) || bsTop[0];
    if (bsDay) used.add(bsDay.id);
    const quietPg = bs.filter(s => s.blindspot === "pro_government" && s !== bsDay), quietCr = bs.filter(s => s.blindspot === "critical" && s !== bsDay);
    const nPg = quietCr.length ? 3 : 5, nCr = quietPg.length ? 3 : 5;
    const sideList = pick(2, 6);
    const under = take(S, 2);
    const fill = take(S.filter(s => !s.blindspot), 8);
    const group = (list, n, k, title) => list.length ? `<div class="bs-group"><h3 style="color:${VAR[k]};border-color:${VAR[k]}">${title}</h3>${list.slice(0, n).map(lvBs).join("")}</div>` : "";
    const strip = take(S, 6);
    const spin = homeSpin(used);
    const counts = SECTION_ORDER.map(n => [n, S.filter(s => s.section === n && !used.has(s.id)).length]).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]);
    const secLink = n => `#/rubrika/${encodeURIComponent(n)}`;
    const secP = n => { const sel = S.filter(s => s.section === n && !used.has(s.id));
      const lead = [...sel.filter(s => s.image), ...sel][0]; used.add(lead.id); const rest = take(sel, 2);
      return `<section aria-label="${esc(n)}">${lvHead(esc(n), secLink(n), "Sve vesti")}<div class="lv-sec-p">${lvOver(lead, "4/5", "h3")}<div>${rest.map(x => lvCard(x)).join("")}</div></div></section>`; };
    const secK = n => { const sel = S.filter(s => s.section === n && !used.has(s.id));
      const lead = [...sel.filter(s => s.image), ...sel][0]; used.add(lead.id); const [w, ...trio] = take(sel, 4);
      return `<section aria-label="${esc(n)}">${lvHead(esc(n), secLink(n), "Sve vesti")}<div class="lv-sec-k">${lvOver(lead, "3/4", "h3")}
        ${w ? `<a class="lv-wide" href="${link(w)}">${photo(w, "16/9")}<div>${secKick(w)}<div class="hl">${esc(w.headline)}</div>${lvDek(w)}${bar(w, 4)}<div style="margin-top:6px">${lvMeta(w)}</div></div></a>` : ""}
        ${trio.length ? `<div class="lv-trio">${trio.map(x => lvCard(x, "16/10")).join("")}</div>` : ""}</div></section>`; };
    const sec1 = counts[0] ? secP(counts[0][0]) : "";
    const n2 = counts.slice(1).find(([n]) => S.filter(s => s.section === n && !used.has(s.id)).length >= 2);
    const sec2 = `<div class="v2p">${v2SecRows(used, 3, counts[0] && counts[0][0])}</div>`;
    const quotesBox = homeQuotes(used);
    const more = take(S, 18);
    return `${header("home")}
    ${introStrip()}
    <main class="wrap lv">
      <h1 class="vh">Obe strane: ista vest, dve strane</h1>
      <section class="lv-top" aria-label="Glavne vesti">
        <div class="lv-hero">
          ${lvOver(top, "5/4", "h2")}
          <div class="lv-under">
            ${top.image && top.image_source ? `<div class="meta" style="margin-bottom:8px">Fotografija: ${esc(src(top.image_source).name)}</div>` : ""}
            ${top.summary ? `<p class="dek">${esc(tidy(top.summary, 220))}</p>` : ""}
            ${bar(top, 8)}${barKey()}
            ${quotes(top)}
          </div>
          ${liveTrack() || pulse()}
          ${fill.length ? `<div class="lv-fill" aria-label="Još vesti">${fill.map(lvRow).join("")}</div>` : ""}
        </div>
        <div class="lv-left">${sideList.map(x => lvCard(x)).join("")}${under.map(x => listItem(x, true)).join("")}</div>
        <aside class="lv-right rail" aria-label="Slepe tačke">
          <div class="bs-panel ln-panel">
            <div class="bs-panel-head"><span class="ln-live" aria-hidden="true"></span>Najnovije</div>
            <div class="ln-list">${S.filter(s => !used.has(s.id) && s.sources >= 3).slice().sort((a, b) => v2Last(b).localeCompare(v2Last(a))).slice(0, 8).map(lnRow).join("")}</div>
          </div>
        </aside>
      </section>
      ${dataStrip(used)}
      <div class="lv-pair">
        ${strip.length ? `<section class="${sec1 ? "c4" : "c12"}" aria-label="Najvažnije danas">${lvHead("Najvažnije danas")}<div class="lv-list">${strip.map(lvRow).join("")}</div></section>` : ""}
        ${sec1 ? `<div class="${strip.length ? "c8" : "c12"}">${sec1}</div>` : ""}
      </div>
    </main>
    <div class="v2p">${bsDay ? v2BsBand(bsDay, used) : ""}${v2Election()}</div>
    <div class="wrap">
      ${spin}
      ${sec2}
      ${quotesBox}
      ${homePods()}
      ${moreNews(more, S.length)}
      ${newsletter()}
    </div>${footer()}`;
  }



  // a running story followed hour by hour: replaces "Danas u brojkama" while LIVE matches enough stories (edit LIVE by hand)
  const LIVE = {title: "Barič sat po sat", re: /\bbari[cč]|prv[aeo]j? iskr/i};
  function liveTrack() {
    if (!LIVE) return "";
    const st = D.stories.filter(s => LIVE.re.test(s.headline));
    if (st.length < 20) return "";
    const now = new Date(D.generated), H = D.hours, hrs = new Array(H).fill(0);
    st.forEach(s => s.items.forEach(i => { const h = Math.floor((now - new Date(i.published)) / 36e5); if (h >= 0 && h < H) hrs[H - 1 - h]++; }));
    const max = Math.max(...hrs, 1), n = st.reduce((a, s) => a + s.sources, 0);
    // one moment per hour: the story that started in that hour and was picked up by the most outlets
    const byH = {}; st.filter(s => s.sources >= 5).forEach(s => { const k = s.first.slice(0, 13); if (!byH[k] || byH[k].sources < s.sources) byH[k] = s; });
    const moments = Object.values(byH).sort((a, b) => b.first.localeCompare(a.first));
    const row = s => { const o = src(s.broke); return `<li><time>${clock(s.first)}</time><i class="lt-dot" style="--c:${VAR[o.camp] || VAR.mixed}" aria-hidden="true"></i><a href="${link(s)}"><span class="lt-hl">${esc(s.headline)}</span>
      <span class="lt-m">${s.sources} medija · prvi: <i class="p-dot" style="background:${VAR[o.camp] || VAR.mixed}"></i>${esc(o.name)}</span></a></li>`; };
    const lab = i => { const d = new Date(now - (H - 1 - i) * 36e5); return String((d.getUTCHours() + 1) % 24).padStart(2, "0"); };
    return `<section class="pulse ltk" aria-label="${esc(LIVE.title)}">
      <div class="p-head"><span class="ltk-live">Uživo</span>${esc(LIVE.title)} <span>${st.length} priča, ${n.toLocaleString("sr-RS")} objava u poslednjih ${H} h</span></div>
      <div class="ltk-chart" role="img" aria-label="Broj objava po satu">${hrs.map((v, i) => `<span title="${lab(i)} h: ${v} objava"><i style="height:${Math.max(2, Math.round(v / max * 100))}%"></i></span>`).join("")}</div>
      <div class="ltk-ax"><span>${lab(0)} h</span><span>${lab(Math.floor(H / 2))} h</span><span>sada</span></div>
      <ol class="ltk-list">${moments.map(row).join("")}</ol>
      ${moments.length > 6 ? `<button class="ltk-more" type="button">Prikaži ceo tok (${moments.length})</button>` : ""}
    </section>`;
  }

  // "Danas u brojkama": three small tiles under the lead story, built only from counts (no wording of ours about who is right)
  function pulse() {
    const W = D.words || {}, pg = (W.pg || []).slice(0, 3), cr = (W.cr || []).slice(0, 3);
    const S = D.stories, bs = S.filter(s => s.blindspot);
    const qPg = bs.filter(s => s.blindspot === "pro_government").length, qCr = bs.length - qPg;
    const bsTop = bs.slice().sort((a, b) => b.sources - a.sources).slice(0, 2);
    const firsts = {}; S.filter(s => s.broke && s.sources >= 3).forEach(s => firsts[s.broke] = (firsts[s.broke] || 0) + 1);
    const top = Object.entries(firsts).sort((a, b) => b[1] - a[1]).slice(0, 5), max = top.length ? top[0][1] : 1, all = Object.values(firsts).reduce((a, b) => a + b, 0);
    const wl = (list, k) => list.map((x, i) => `<li${i ? "" : ' class="p-w1"'}><span>${esc(x.w)}</span></li>`).join("");
    const tWords = pg.length && cr.length ? `<div class="p-tile">
        <h3 class="p-h">Reči koje razlikuju strane</h3>
        <div class="p-words"><div><div class="p-side" style="color:${VAR.pro_government}">Opozicija</div><ol>${wl(pg, "pro_government")}</ol></div>
        <div><div class="p-side" style="color:${VAR.critical}">Provladini</div><ol>${wl(cr, "critical")}</ol></div></div>
        <a class="p-more" href="#/reci">Sve reči</a></div>` : "";
    const tBs = bs.length ? `<div class="p-tile">
        <h3 class="p-h">Samo jedna strana piše</h3>
        <div class="p-big"><b>${bs.length}</b><span>priča od ${S.length} prati samo jedna strana</span></div>
        <div class="p-split"><span style="flex:${qCr || .01};background:${VAR.pro_government}"></span><span style="flex:${qPg || .01};background:${VAR.critical}"></span></div>
        <div class="p-leg"><span>${qCr} samo opozicioni</span><span>${qPg} samo provladini</span></div>
        <ul class="p-bs">${bsTop.map(s => `<li><a href="${link(s)}"><i style="background:${VAR[s.blindspot === "pro_government" ? "critical" : "pro_government"]}"></i><span>${esc(s.headline)}</span></a></li>`).join("")}</ul>
        <a class="p-more" href="#/slepe-tacke">Sve slepe tačke</a></div>` : "";
    const tFirst = top.length ? `<div class="p-tile">
        <h3 class="p-h">Ko prvi objavi vest</h3>
        <p class="p-sub">Od ${all} priča sa bar tri medija, ovi su ih prvi objavili:</p>
        <ol class="p-first">${top.map(([id, n]) => { const o = src(id); return `<li><a href="#/izvor/${encodeURIComponent(id)}"><i class="p-dot" style="background:${VAR[o.camp] || VAR.mixed}"></i>${esc(o.name)}</a><span class="p-tr"><i style="width:${Math.round(n / max * 100)}%"></i></span><b>${n}</b></li>`; }).join("")}</ol>
        <a class="p-more" href="#/izvori">Svi mediji</a></div>` : "";
    const tiles = [tWords, tBs, tFirst].filter(Boolean);
    return tiles.length ? `<section class="pulse" aria-label="Danas u brojkama"><div class="p-head">Danas u brojkama <span>poslednjih ${D.hours} h, ${D.articles.toLocaleString("sr-RS")} članaka</span></div><div class="p-grid">${tiles.join("")}</div></section>` : "";
  }

  // ---- v2: redesigned home (preview). ?v2 turns it on in this browser, ?v1 turns it off. Other pages keep the current design.
  // a SHOUTED opening ("KAKVO NAS VREME OČEKUJE:") becomes sentence case; acronyms (EPS, SNS, NATO) stay
  // "Najnovije" feed: plain list, headline + time, outlet count and short split bar
  const lnRow = s => { const t = v2Last(s), m = Math.max(1, Math.round((Date.now() - new Date(t)) / 6e4));
    return `<a class="ln-row" href="${link(s)}"><div class="ln-top"><span class="hl">${esc(s.headline)}</span><time datetime="${esc(t)}">${m < 60 ? m + " min" : m < 1440 ? "pre " + Math.round(m / 60) + " h" : clock(t)}</time></div><div class="ln-m"><span>${s.sources} medija</span>${bar(s, 4)}</div></a>`; };
  const v2Ago = t => { const m = Math.max(1, Math.round((Date.now() - new Date(t)) / 6e4)); return m < 60 ? `pre ${m} min` : m < 1440 ? `pre ${Math.round(m / 60)} h` : `pre ${Math.round(m / 1440)} d`; };
  const v2Last = s => s.items.reduce((a, i) => i.published > a ? i.published : a, s.first || "");
  const CHEV = '<svg class="x-chev" width="0.6em" height="0.6em" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  const v2Kick = (s, extra) => `<div class="x-kick">${[s.section ? esc(s.section) : "", extra].filter(Boolean).join(" · ")}</div>`;
  const v2Meta = s => `<div class="x-meta">${s.sources} medija · prvi ${esc(src(s.broke).name)}, ${clock(s.first)}</div>`;
  const v2Card = (s, ratio = "3/2", dek = 0) => `<a class="x-card" href="${link(s)}">${photo(s, ratio)}${v2Kick(s)}<h3 class="x-h3">${esc(calm(s.headline))}</h3>${dek && s.summary ? `<p class="x-dek">${esc(tidy(s.summary, dek))}</p>` : ""}${bar(s, 4)}${v2Meta(s)}</a>`;
  const v2Head = () => {
    const tops = (D.topics || []).filter(x => x.stories >= 2).sort((a, b) => b.stories - a.stories).slice(0, 6);
    return `<div class="x-util"><div class="x-wrap">
      <span>${esc(day(D.generated))}<span class="x-hide-s"> · ažurirano u ${clock(D.generated)} · ${D.articles.toLocaleString("sr-RS")} članaka iz ${D.sources.filter(x => !x.paused).length} medija</span></span>
      ${socials("soc soc-u")}
      <form id="search" role="search"><label class="vh" for="q">Pretraga</label><input id="q" type="search" placeholder="Pretraži vesti"><button type="submit" aria-label="Traži"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></button></form>
    </div></div>
    <header class="x-mast"><div class="x-wrap">
      <a href="#/" class="x-logo">${brand(46)}</a>
      <p class="x-tag">Ista vest, dve strane.</p>
      <button class="s-tog" type="button" aria-label="Pretraga" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></button><button class="b-tog" type="button" aria-label="Meni" aria-expanded="false" aria-controls="drawer"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
    </div></header>
    <nav class="x-nav" aria-label="Rubrike"><div class="x-wrap">
      <a href="#/" class="x-nav-logo" aria-label="Naslovna">${brand(26)}</a>
      <a href="#/slepe-tacke" class="x-sig">${EYE}Slepe tačke</a>
      ${D.election ? `<a href="izbori/" class="x-iz-l">Izbori 2026</a>` : ""}
      ${secsWithNews().map(n => `<a href="#/rubrika/${encodeURIComponent(n)}">${n}</a>`).join("")}
      <a href="#/brifing">Brifing</a><a href="#/izvori">Izvori</a>
    </div></nav>
    ${tops.length ? `<div class="x-wrap x-focus"><b>U fokusu</b>${tops.map(x => `<a href="#/tema/${x.slug}">${esc(x.name)}</a>`).join('<span aria-hidden="true">/</span>')}</div>` : ""}`;
  };
  const v2Split = () => `<div class="x-split" aria-hidden="true"><i></i><i></i></div>`;
  const v2SecHead = (title, href, aside = "") => `${v2Split()}<div class="x-sh"><h2>${href ? `<a href="${href}">${title}${CHEV}</a>` : title}</h2>${aside}</div>`;
  function v2Quotes(s) {
    const p = firstOf(s, "pro_government"), c = firstOf(s, "critical");
    if (!p || !c) return "";
    const q = (i, k) => `<a class="x-q" style="--c:${VAR[k]}" ${out(i.url, i.source)}><span class="x-q-who">${logo(i.source, 16)}${esc(src(i.source).name)}</span><span class="x-q-t">${esc(tidy(i.title, 140))}</span></a>`;
    return `<div class="x-qs"><div class="x-q-lab">Kako su naslovili</div>${q(p, "pro_government")}${q(c, "critical")}</div>`;
  }
  function v2Election() {
    const E = D.election; if (!E || !(E.candidates || []).length || !(E.days || []).length) return "";
    if (izSilent()) return `<section class="x-el" aria-label="Izborna tišina"><div class="x-wrap"><div class="x-el-top"><a class="x-el-h" href="izbori/"><span class="x-el-k">Predsednički izbori</span><h2>Izborna tišina: uputstva za glasanje su na stranici RIK-a</h2></a></div></div></section>`;
    const called = (E.election || {}).called || "2026-11-27", date = (E.election || {}).date || "2026-12-27";
    const days = E.days.filter(d => d.d >= called).slice(-7);
    const by = (c, k) => days.reduce((t, d) => t + ((d.c[c.id] || {})[k] || [0, 0])[1], 0);
    const n = c => days.reduce((t, d) => t + Object.values(d.c[c.id] || {}).reduce((a, v) => a + (v[1] || 0), 0), 0);
    const C = E.candidates.map((c, i) => ({c, i, n: n(c), pg: by(c, "pro_government"), cr: by(c, "critical")})).filter(x => x.c.status !== "withdrawn"), tot = C.reduce((a, x) => a + x.n, 0) || 1;
    C.sort((a, b) => b.n - a.n);
    const OUT = E.candidates.filter(c => c.status === "withdrawn").map(c => ({c, i: 0, n: 0, pg: 0, cr: 0, out: 1}));
    const wd = c => { const [, m, d] = (c.withdrawn || "").split("-"); return m ? `${+d}. ${+m}.` : ""; };
    const d0 = new Date(called + "T00:00:00"), d1 = new Date(date + "T07:00:00");
    const left = Math.max(0, Math.ceil((d1 - Date.now()) / 864e5)), span = Math.round((d1 - d0) / 864e5), gone = Math.max(0, Math.min(span, span - left));
    const dLab = d1.toLocaleDateString("sr-Latn-RS", {day: "numeric", month: "long"});
    const split = x => { const t = x.pg + x.cr; if (!t) return `<div class="x-ek-s"><span class="x-ek-none">Još nema pominjanja</span></div>`;
      return `<div class="x-ek-s"><div class="x-ek-bar" role="img" aria-label="Opozicija ${x.pg}, provladini ${x.cr}"><i style="flex:${x.pg};background:var(--pg)"></i><i style="flex:${x.cr};background:var(--cr)"></i></div>
        <div class="x-ek-l"><span style="color:var(--pg)">${x.pg} ${form(x.pg, "pro_government")}</span><span style="color:var(--cr)">${x.cr} ${form(x.cr, "critical")}</span></div></div>`; };
    return `<section class="x-el" aria-label="Predsednički izbori 2026"><div class="x-wrap">
      <div class="x-el-top">
        <a class="x-el-h" href="izbori/"><span class="x-el-k">Predsednički izbori · ${esc(dLab)}</span><h2>Ko o kome piše u trci za predsednika${CHEV}</h2>
          <p>Udeo svakog kandidata u vestima, poslednjih ${days.length} dana, i koja strana o njemu piše. Bez anketa i prognoza.</p></a>
        <div class="x-el-cd" aria-label="${left} ${left === 1 ? "dan" : "dana"} do izbora"><b>${left}</b><span>${left === 1 ? "dan" : "dana"}<br>do izbora</span>
          <div class="x-el-ticks" aria-hidden="true">${Array.from({length: span}, (_, i) => `<i class="${i < gone ? "on" : ""}"></i>`).join("")}</div></div>
      </div>
      <div class="x-el-c" style="--n:${C.length + OUT.length}">${[...C, ...OUT].map(x => x.out ? `<a href="izbori/" class="x-ek x-ek-out">
        <div class="x-ek-img"><img src="img/lica/${esc(x.c.id)}.webp?v=${ART_VER}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span class="x-ek-p x-ek-w">Odustala</span></div>
        <div class="x-ek-t"><h3>${esc(x.c.name || x.c.short)}</h3><p>${esc(x.c.nominator || "")}</p><div class="x-ek-s"><span class="x-ek-none">Povukla kandidaturu${wd(x.c) ? " " + wd(x.c) : ""} Ne ulazi u udeo pominjanja.</span></div></div></a>` : `<a href="izbori/" class="x-ek">
        <div class="x-ek-img"><img src="img/lica/${esc(x.c.id)}.webp?v=${ART_VER}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span class="x-ek-p">${Math.round(100 * x.n / tot)}<small>%</small></span></div>
        <div class="x-ek-t"><h3>${esc(x.c.name || x.c.short)}</h3>${x.c.nominator ? `<p>${esc(x.c.nominator)}</p>` : ""}${split(x)}</div></a>`).join("")}</div>
      ${nlMini("izbori", "Izbori 27. decembra", "Kako koja strana pokriva kandidate, u brifingu svako jutro u 7. <a href=\"izbori/\">Pratite izbore</a>")}
    </div></section>`;
  }
  function v2Pods() {
    const P = D.podcasts; if (!P || !P.episodes.length) return "";
    const seen = new Set(), pick = [];
    P.episodes.forEach(e => { if (!seen.has(e.show) && pick.length < 4) { seen.add(e.show); pick.push(e); } });
    return `<section class="x-sec" aria-label="Podkasti i emisije">${v2SecHead("Podkasti i emisije", "#/podkasti")}
      <div class="x-pods">${pick.map(e => { const sh = P.shows.find(x => x.id === e.show) || {};
        return `<a class="x-pod" href="${esc(safe(e.url))}" target="_blank" rel="noopener"><div class="x-pod-img">${e.img ? `<img src="${esc(safe(e.img))}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span class="x-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></div>
          <div class="x-pod-sh">${esc(sh.name || "")}<span> · ${e.date ? epAgo(e.date) : ""}</span></div><h3 class="x-h4">${esc(tidy(e.title, 110))}</h3></a>`; }).join("")}</div></section>`;
  }
  const v2News = () => `<div class="x-wrap">${nlMini("home")}</div>`;
  // one footer for every page: dark, five columns with a bold heading each (Politico-style), links grouped by purpose
  const siteFoot = (old) => {
    const A = (h, t, x = "") => `<a href="${h}"${x}>${t}</a>`, col = (t, links) => `<nav class="sf-col" aria-label="${t}"><h2>${t}</h2>${links.join("")}</nav>`;
    return `<footer class="sf"><div class="sf-in">
      <div class="sf-top">
        <div class="sf-brand">${brand(44)}<p>Prikazujemo kako mediji u Srbiji izveštavaju o istim događajima. Ne pišemo vesti, povezujemo ih sa izvorima.</p>
          <a class="sf-pill" href="https://google.com/preferences/source?q=obestrane.rs" target="_blank" rel="noopener">Dodaj nas kao omiljeni izvor na Google-u</a>
          ${socials("soc soc-f")}
          ${pushReady() ? '<a class="sf-pill sf-pill-o" href="#" data-push-open>Uključi obaveštenja</a>' : ""}</div>
        ${col("Rubrike", [A("#/", "Naslovna"), ...secsWithNews().map(n => A("#/rubrika/" + encodeURIComponent(n), n))])}
        ${col("Alati", [A("#/slepe-tacke", "Slepe tačke"), A("izbori/", "Izbori 2026"), A("#/proveri", "Proveri link"), A("#/najrazlicitije", "Ista vest, različiti naslovi"), A("#/reci", "Reči koje biraju"), A("#/citati", "Citati"), A("#/ton", "Kako se menja ton"), A("#/moja-ishrana", "Moja medijska ishrana")])}
        ${col("Pratite", [A("#/brifing", "Jutarnji brifing"), A("#/podkasti", "Podkasti i emisije"), A("#/pratim", "Moje praćenje"), A("#/sacuvano", "Sačuvane vesti")])}
        ${col("O projektu", [A("#/o-nama", "O nama"), A("metodologija/", "Metodologija"), A("metodologija/#merenje", "Merenje posećenosti"), A("#/ispravke", "Ispravke"), A("#/izvori", "Izvori i vlasništvo"), A("#/za-medije", "Za medije"), A("https://github.com/SrdjanKn/obe-strane", "Kod projekta", ' target="_blank" rel="noopener"')])}
      </div>
      <div class="sf-bot"><p>${balanceLine()} · ${D.sources.filter(x => !x.paused).length} medija · poslednjih ${D.hours} h · ${D.articles.toLocaleString("sr-RS")} članaka. Oznake medija su početne procene zasnovane na javnim analizama (CRTA, BIRN, Raskrikavanje). Naslovi i linkovi pripadaju izvornim medijima.${old ? ' <a href="?v1#/">Stari izgled</a>' : ""}</p></div>
    </div></footer>`;
  };
  const v2Foot = () => siteFoot(true);
  // shared with the current home: the black blind-spot band and the section rows
  function v2BsBand(bsDay, used) {
    if (!bsDay) return "";
    const bsAll = D.stories.filter(s => s.blindspot), take = (list, n) => list.filter(s => !used.has(s.id)).slice(0, n).map(s => (used.add(s.id), s));
    const qPg = take(bsAll.filter(s => s.blindspot === "pro_government"), 4), qCr = take(bsAll.filter(s => s.blindspot === "critical"), 4);
    const bsItem = s => `<a class="x-bs-i" href="${link(s)}"><h3 class="x-h4">${esc(calm(s.headline))}</h3>${silence(s)}</a>`;
    const bsCol = (list, k, t) => list.length ? `<div class="x-bs-col"><h3 class="x-bs-ch" style="--c:${VAR[k]}">${t}</h3>${list.map(bsItem).join("")}</div>` : "";
    const loud = bsDay.blindspot === "pro_government" ? "critical" : "pro_government", nl = bsDay.split[loud] || 0;
    return `<section class="x-bs" aria-label="Slepe tačke"><div class="x-wrap">
      <div class="x-bs-head"><h2><a href="#/slepe-tacke">${EYE}Slepe tačke${CHEV}</a></h2><p>Vesti koje je objavila samo jedna strana. Druga ih je prećutala.</p><a class="x-bs-all" href="#/slepe-tacke">Sve slepe tačke (${bsAll.length})</a></div>
      <div class="x-bs-grid">
        <a class="x-bs-day" href="${link(bsDay)}">${photo(bsDay, "4/3")}<div class="x-kick">Slepa tačka dana</div><h3 class="x-h2">${esc(calm(bsDay.headline))}</h3>
          <p class="x-bs-dek">Objavilo ${nl} ${form(nl, loud)} ${form(nl, "medij")}. <b>Nijedan ${bsDay.blindspot === "pro_government" ? "opozicioni" : "provladini"} medij je nije preneo.</b></p>${silence(bsDay)}</a>
        ${bsCol(qPg, "pro_government", "Opozicioni mediji prećutali")}${bsCol(qCr, "critical", "Provladini mediji prećutali")}
      </div></div></section>`;
  }
  function v2SecRows(used, n, skip) {
    const S = D.stories, take = (list, k) => list.filter(s => !used.has(s.id)).slice(0, k).map(s => (used.add(s.id), s));
    const secs = SECTION_ORDER.filter(x => x !== skip).map(x => [x, S.filter(s => s.section === x && !used.has(s.id) && !s.blindspot)]).filter(x => x[1].length >= 3).sort((a, b) => b[1].length - a[1].length).slice(0, n);
    // three stories with three different pictures where possible (many stories share their section's image)
    const pick3 = list => { const imgs = new Set(), out = []; list.forEach(s => { if (out.length < 3 && !used.has(s.id) && !imgs.has(s.image)) { imgs.add(s.image); out.push(s); } });
      list.forEach(s => { if (out.length < 3 && !used.has(s.id) && !out.includes(s)) out.push(s); }); out.forEach(s => used.add(s.id)); return out; };
    return secs.map(([x, list]) => { const three = pick3(list);
      return `<section class="x-sec x-row" aria-label="${esc(x)}"><div class="x-row-h">${v2Split()}<h2><a href="#/rubrika/${encodeURIComponent(x)}">${esc(x)}${CHEV}</a></h2><p class="x-meta">${S.filter(s => s.section === x).length} priča</p></div>
        <div class="x-row-c">${three.map(s => v2Card(s, "3/2")).join("")}</div></section>`; }).join("");
  }
  function homeV2() {
    const S = D.stories;
    if (!S.length) return `${v2Head()}<div class="x-wrap empty">Još nema dovoljno podataka.</div>${v2Foot()}`;
    const used = new Set(), take = (list, n) => list.filter(s => !used.has(s.id)).slice(0, n).map(s => (used.add(s.id), s));
    const [lead] = take(S.filter(s => !s.blindspot), 1);
    const right = take(S.filter(s => !s.blindspot), 3);
    const latest = take(S.filter(s => s.sources >= 3).slice().sort((a, b) => v2Last(b).localeCompare(v2Last(a))), 7);
    const row4 = take(S.filter(s => !s.blindspot), 4);
    const bsAll = S.filter(s => s.blindspot);
    const bsFree = bsAll.filter(s => !used.has(s.id)).sort((a, b) => b.sources - a.sources);
    const bsDay = bsFree[0]; if (bsDay) used.add(bsDay.id);
    const band = v2BsBand(bsDay, used);
    const ranked = S.slice().sort((a, b) => b.sources - a.sources).slice(0, 6);
    const spin = homeSpin(used);
    const secRows = v2SecRows(used, 3);
    const more = take(S, 12);
    return `${v2Head()}
    ${introStrip()}
    <main class="x-wrap x-main">
      <h1 class="vh">Obe strane: ista vest, dve strane</h1>
      <section class="x-top" aria-label="Glavne vesti">
        <aside class="x-latest" aria-label="Najnovije"><h2 class="x-lab"><span class="x-live" aria-hidden="true"></span>Najnovije</h2>
          ${latest.map(s => `<a class="x-lt" href="${link(s)}"><time>${v2Ago(v2Last(s))}</time><h3 class="x-h5">${esc(calm(s.headline))}</h3>${bar(s, 4)}</a>`).join("")}
        </aside>
        <article class="x-lead">
          <a href="${link(lead)}" class="x-lead-a">${photo(lead, "16/10", true)}${v2Kick(lead, lead.sources + " medija")}<h2 class="x-h1${lead.headline.length > 90 ? " long" : ""}">${esc(calm(lead.headline))}</h2></a>
          ${lead.summary ? `<p class="x-lead-dek">${esc(tidy(lead.summary, 230))}</p>` : ""}
          <div class="x-lead-cov">${bar(lead, 10)}${cov(lead)}</div>
          ${v2Quotes(lead)}
        </article>
        <div class="x-right">${right.map((s, i) => i === 0 ? v2Card(s, "3/2", 110) : `<a class="x-card x-card-t" href="${link(s)}">${v2Kick(s)}<h3 class="x-h4">${esc(calm(s.headline))}</h3>${bar(s, 4)}${v2Meta(s)}</a>`).join("")}</div>
      </section>
      ${row4.length ? `<section class="x-strip" aria-label="Još važnih vesti">${row4.map(s => `<a class="x-st" href="${link(s)}">${photo(s, "1/1")}<div>${v2Kick(s)}<h3 class="x-h5">${esc(calm(s.headline))}</h3><div class="x-meta">${s.sources} medija</div></div></a>`).join("")}</section>` : ""}
    </main>
    ${band}
    <div class="x-wrap">
      <section class="x-sec" aria-label="Najviše medija">${v2SecHead("O čemu svi pišu", "", `<span class="x-meta">Priče sa najviše medija u poslednjih ${D.hours} h</span>`)}
        <ol class="x-rank">${ranked.map(s => `<li><a href="${link(s)}"><span class="x-rn" aria-hidden="true"></span><div><h3 class="x-h4">${esc(calm(s.headline))}</h3>${bar(s, 4)}<div class="x-meta">${s.sources} medija · ${pct(s, "pro_government")}% opozicionih · ${pct(s, "critical")}% provladinih</div></div></a></li>`).join("")}</ol></section>
    </div>
    ${v2Election()}
    <div class="x-wrap">
      ${secRows}
      ${spin ? `<section class="x-sec x-spin">${v2Split()}${spin}</section>` : ""}
      ${v2Pods()}
      ${more.length ? `<section class="x-sec" aria-label="Još vesti">${v2SecHead("Još vesti", "", `<span class="x-meta">${S.length} priča sa 2+ medija</span>`)}<div class="x-more">${more.map(s => `<a class="x-mo" href="${link(s)}">${v2Kick(s)}<h3 class="x-h5">${esc(calm(s.headline))}</h3>${bar(s, 4)}${v2Meta(s)}</a>`).join("")}</div></section>` : ""}
    </div>
    ${v2News()}
    ${v2Foot()}`;
  }

  function homeQuotes(used = new Set()) {
    const all = D.stories.flatMap(storyQuotes).sort((a, b) => (used.has(a.s.id) - used.has(b.s.id)) || b.n - a.n);
    if (all.length < 2) return "";
    const one = k => all.find(x => x.c[k] >= 2 && !x.c[k === "pro_government" ? "critical" : "pro_government"]);
    const pick = [];
    [all[0], one("pro_government"), one("critical"), ...all].forEach(x => { if (x && !pick.includes(x) && !pick.some(p => p.s.id === x.s.id) && pick.length < 4) pick.push(x); });
    if (pick.length % 2 && pick.length > 1) pick.pop();
    return `<section class="home-box" aria-label="Citati"><div class="hb-head"><h2>Citati <span>${all.length}</span></h2><a class="btn" href="#/citati">Svi citati</a></div>
      <div class="hb-quotes">${pick.map(x => qCard(x)).join("")}</div></section>`;
  }
  function homePods() {
    const P = D.podcasts; if (!P || !P.episodes.length) return "";
    const seen = new Set(), pick = [];
    P.episodes.forEach(e => { if (!seen.has(e.show) && pick.length < 4) { seen.add(e.show); pick.push(e); } });
    P.episodes.forEach(e => { if (!pick.includes(e) && pick.length < 4) pick.push(e); });
    const tile = e => { const sh = P.shows.find(x => x.id === e.show) || {};
      return `<a class="ep-tile" href="${esc(safe(e.url))}" target="_blank" rel="noopener">${e.img ? `<img src="${esc(safe(e.img))}" alt="" loading="lazy" onerror="this.remove()">` : ""}
        <div class="ep-tile-in"><div class="ep-tile-top"><span>${esc(sh.name || "")} · ${esc(sh.by || "")}</span><span>${e.date ? epAgo(e.date) : ""}</span></div>
        <div class="ep-tile-t">${esc(e.title)}</div><div class="ep-tile-b"><span class="ep-lab" style="background:${PODCOL(sh.camp)};margin:0">${PODLAB(sh.camp)}</span><span class="ep-tile-play" aria-hidden="true">▶</span></div></div></a>`; };
    return `<section class="home-box" aria-label="Podkasti i emisije"><div class="hb-head"><h2>Podkasti i emisije <span>${P.episodes.length}</span></h2><a class="btn" href="#/podkasti">Sve epizode</a></div>
      <div class="hb-pods">${pick.map(tile).join("")}</div></section>`;
  }
  function bsBand(s, used = new Set()) {
    const silent = s.blindspot, loud = silent === "pro_government" ? "critical" : "pro_government";
    const n = s.split[loud] || 0, others = s.sources - n;
    const sideWord = k => k === "pro_government" ? "opozicioni" : "provladini";
    const loudItems = s.items.filter(i => camp(i.source) === loud);
    const outlets = [...new Set(loudItems.map(i => i.source))];
    const ai = s.ai && s.ai.ukratko ? s.ai : null;
    const t0 = new Date(s.first).getTime();
    const meanwhile = D.stories.filter(x => x.id !== s.id && !x.blindspot && (x.split[silent] || 0) >= 2 && Math.abs(new Date(x.first).getTime() - t0) < 18 * 36e5)
      .sort((a, b) => (used.has(a.id) - used.has(b.id)) || (b.split[silent] || 0) - (a.split[silent] || 0)).slice(0, 3);
    const bar = (k, v) => `<div class="bd-row"><span class="bd-n" style="color:${VAR[k]}" data-v="${v}">${MOTION && v ? 0 : v}</span><div class="bd-track">${v ? `<div class="bd-fill" style="width:${Math.max(8, v / Math.max(n, 1) * 100)}%;background:${VAR[k]}"></div>` : `<div class="bd-gone" style="border-color:${VAR[k]};color:${VAR[k]}"></div>`}</div><span class="bd-l">${form(v, k)}</span></div>`;
    return `<section class="bsday${MOTION ? " pre" : ""}" aria-label="Slepa tačka dana"><div class="wrap">
      <div class="bd-top">
        <div class="bd-text">
          <a href="#/slepe-tacke" class="bd-kick">${EYE}Slepa tačka dana</a>
          <a href="${link(s)}"><h2 class="bd-h">${esc(s.headline)}</h2></a>
          <p class="bd-dek">Ovu vest ${n === 1 ? "objavio je" : "objavilo je"} ${n} ${form(n, loud)} ${form(n, "medij")}${others ? ` (i još ${others} ${others === 1 ? "drugi" : "drugih"})` : ""}. <b>Nijedan ${sideWord(silent)} medij je nije preneo.</b></p>
          ${ai ? `<p class="bd-ai">${esc(ai.ukratko)} <span class="bd-note">AI sažetak</span></p>` : ""}
          <a class="btn dark" href="${link(s)}">Cela priča</a>
        </div>
        <div class="bd-card bd-meter">
          <div class="bd-sub">Ko je objavio</div>
          ${bar(loud, n)}${bar(silent, 0)}
          <div class="bd-logos">${outlets.slice(0, 14).map(id => `<span class="bd-logo">${logo(id, 16)}${esc(src(id).name)}</span>`).join("")}${outlets.length > 14 ? `<span class="bd-logo">+${outlets.length - 14}</span>` : ""}</div>
        </div>
      </div>
      <div class="bd-cards">
        <div class="bd-card"><div class="bd-sub" style="color:${VAR[loud]}">Kako su naslovili ${sideWord(loud)}</div>
          ${loudItems.slice(0, 3).map(i => `<a class="bd-item" ${out(i.url, i.source)}><div class="meta">${logo(i.source, 15)}${esc(src(i.source).name)} · ${clock(i.published)}</div><div class="t">${esc(i.title)}</div></a>`).join("")}
          ${loudItems.length > 3 ? `<a class="bd-more" href="${link(s)}">Svi naslovi (${loudItems.length})</a>` : ""}</div>
        <div class="bd-card"><div class="bd-sub" style="color:${VAR[silent]}">Šta su u isto vreme objavljivali ${sideWord(silent)}</div>
          ${meanwhile.length ? meanwhile.map(x => `<a class="bd-item" href="${link(x)}"><div class="meta">${x.split[silent]} ${form(x.split[silent], silent)} ${form(x.split[silent], "medij")} · ${esc(x.section)}</div><div class="t">${esc(x.headline)}</div></a>`).join("") : `<p class="meta" style="margin:8px 0 0">Nema drugih priča te strane u isto vreme.</p>`}</div>
      </div></div></section>`;
  }

  function aiBox(s) {
    const a = s.ai;
    if (!a || !a.ukratko) return "";
    const side = (k, text) => text && s.split[k] ? `<div class="ai-side" style="border-left-color:${VAR[k]}"><h3 style="color:${VAR[k]}">Kako su uokvirili ${k === "pro_government" ? "opozicioni" : "provladini"}</h3><p>${esc(text)}</p></div>` : "";
    return `<section id="ukratko" class="col" style="margin-top:36px" aria-label="Ukratko"><div class="ai">
      <div class="kicker" style="color:var(--ink2)">Ukratko</div><p class="ai-sum">${esc(a.ukratko)}</p>
      ${a.provladini || a.kriticki ? `<div class="ai-two">${side("pro_government", a.provladini)}${side("critical", a.kriticki)}</div>` : ""}
      ${a.razlika ? `<p class="ai-diff"><b class="sans" style="font-size:14px">Glavna razlika:</b> ${esc(a.razlika)}</p>` : ""}
      <p class="ai-note">Ovaj sažetak je automatski napisao AI model na osnovu naslova i uvoda članaka, bez sopstvene ocene. Može da sadrži greške: proverite u izvornim člancima ispod. <a href="metodologija/">Kako radimo</a></p>
    </div></section>`;
  }
  // ---- Licem u lice: the two sides face each other. A coverage bar, the most typical headline of each side with the words that split them
  // underlined, the side's other headlines rotating underneath, and a mirrored chart of those words. On phones the two sides swipe.
  function h2h(s, its, sw) {
    const pg = its.filter(i => i.camp === "pro_government"), cr = its.filter(i => i.camp === "critical");
    if (!pg.length && !cr.length) return "";
    const rep = typical;
    const a = s.ai || {}, n = +s.sources || its.length, rest = Math.max(0, n - pg.length - cr.length);
    const rows = sw && pg.length && cr.length ? [...sw.pg.slice(0, 2), ...sw.cr.slice(0, 2)] : [];
    const stems = new Set(rows.map(x => x.st));
    const mk = t => stems.size ? esc(t).replace(/[\p{L}\d]+/gu, w => { const st = stemOf(toLat(w)); return stems.has(st) ? `<mark data-w="${st}">${w}</mark>` : w; }) : esc(t);
    const pgFirst = parseInt(s.id.slice(-2), 16) % 2 === 0;   // sides swap from story to story, so neither is always first
    const order = pgFirst ? ["pro_government", "critical"] : ["critical", "pro_government"], L = {pro_government: pg, critical: cr};
    const plural = k => k === "pro_government" ? "opozicionih" : "provladinih";
    const face = (k, i) => { const list = L[k], col = VAR[k], word = k === "pro_government" ? "opozicioni" : "provladini";
      const lab = `<div class="lul-lab"><i></i>${LAB[k]} <span>${list.length} od ${n} medija</span></div>`;
      if (!list.length) return `<article class="lul-face ${i ? "r" : "l"} lul-empty" style="--c:${col}">${lab}
        <p class="lul-silent">${word[0].toUpperCase() + word.slice(1)} mediji ovu vest nisu objavili.</p><p class="lul-sub2">Ako je neki ${word} medij objavi, pojaviće se ovde.</p></article>`;
      const r = rep(list), others = list.filter(x => x !== r), emph = k === "pro_government" ? a.provladini : a.kriticki;
      return `<article class="lul-face ${i ? "r" : "l"}" style="--c:${col}">${lab}
        <h3 class="lul-q"><a ${out(r.url, r.source)}>${mk(r.title)}</a></h3>
        <div class="lul-who">${logo(r.source, 16)}<b>${esc(src(r.source).name)}</b> · ${clock(r.published)}</div>
        ${emph ? `<p class="lul-emph"><b>Naglašavaju:</b> ${esc(emph.replace(/^(Opozicioni|Provladini|Kritički) mediji\s+(ističu|naglašavaju)?\s*/i, ""))}</p>` : ""}
        ${others.length ? `<div class="lul-more"><div class="lul-mh"><span>Još ${others.length} ${plural(k)} naslova</span><button type="button" class="lul-tog">Prikaži sve</button></div>
          <div class="lul-rot">${others.map((x, j) => `<p class="${j ? "" : "cur"}"><a ${out(x.url, x.source)}>${mk(x.title)}</a><small>${esc(src(x.source).name)} · ${clock(x.published)}</small></p>`).join("")}</div>
          ${others.length > 1 ? `<div class="lul-tick"><i></i></div>` : ""}
          <ul class="lul-all">${others.map(x => `<li><a ${out(x.url, x.source)}>${mk(x.title)}</a> <small>${esc(src(x.source).name)}</small></li>`).join("")}</ul></div>` : ""}
      </article>`; };
    const [A, B] = order;
    const meter = `<div class="lul-meter" aria-label="${pg.length} opozicionih, ${cr.length} provladinih${rest ? ", " + rest + " ostalih" : ""} od ${n} medija">
      <div class="lul-bar"><i style="--w:${L[A].length / n * 100}%;background:${VAR[A]}"></i><i style="--w:${rest / n * 100}%;background:#5d6672"></i><i style="--w:${L[B].length / n * 100}%;background:${VAR[B]}"></i></div>
      <div class="lul-ml"><span class="${A}"><b>${L[A].length}</b>${LAB[A].toLowerCase()}</span><span class="c">${rest ? rest + " ostali · " : ""}${n} medija</span><span class="${B}"><b>${L[B].length}</b>${LAB[B].toLowerCase()}</span></div></div>`;
    const sw2 = `<div class="lul-sw" role="tablist" aria-label="Strana"><span class="lul-pill" style="--c:${VAR[A]}" data-c0="${VAR[A]}" data-c1="${VAR[B]}"></span>${order.map((k, i) => `<button type="button" role="tab" data-i="${i}" class="${i ? "" : "act"}">${LAB[k]} · ${L[k].length}</button>`).join("")}</div>`;
    let words = "";
    if (rows.length) {
      const has = (list, st) => list.filter(i => wordsOf(i.title).has(st)).length;
      const R = rows.map(x => ({word: x.word, st: x.st, pro_government: has(pg, x.st), critical: has(cr, x.st)}));
      const sd = (k, side, r) => `<span class="lul-sd ${side}" style="--c:${VAR[k]}"><span class="tr"><i style="--w:${r[k] / L[k].length * 100}%"></i></span><span class="v">${r[k]}/${L[k].length}</span></span>`;
      words = `<div class="lul-words"><h3>Ista vest, druge reči</h3><p class="lul-hint">Koliko naslova svake strane koristi reč. Dodirnite reč da je vidite u naslovima.</p>
        <div class="lul-key"><span class="l" style="color:${VAR[A]}">${LAB[A]} (${L[A].length})</span><span></span><span class="r" style="color:${VAR[B]}">${LAB[B]} (${L[B].length})</span></div>
        ${R.map(r => `<button type="button" class="lul-wr" data-w="${r.st}" aria-pressed="false">${sd(A, "l", r)}<span class="lul-wd">„${esc(r.word)}“</span>${sd(B, "r", r)}</button>`).join("")}
        <p class="lul-note">Reči bira računar iz naslova, ne urednik.</p></div>`;
    }
    return `<section id="licem" class="lul${MOTION ? " pre" : " on"}" aria-label="Licem u lice"><div class="wide">
      <h2 class="lul-h">Licem u lice</h2>
      ${a.razlika ? `<p class="lul-sub"><b>Glavna razlika:</b> ${esc(a.razlika)}</p>` : `<p class="lul-sub">Ista vest, dva naslova. Najtipičniji naslov svake strane.</p>`}
      ${meter}${sw2}
      <div class="lul-faces">${order.map(face).join("")}<div class="lul-vs" aria-hidden="true">vs</div></div>
      ${words}
      ${a.provladini || a.kriticki || a.razlika ? `<p class="ai-note">Rečenice „Naglašavaju“ i „Glavna razlika“ automatski piše AI model na osnovu naslova i uvoda članaka. Može da pogreši: proverite u naslovima ispod. <a href="metodologija/">Kako radimo</a></p>` : ""}
    </div></section>`;
  }
  // Licem u lice behaviour: one entrance when it scrolls into view, rotating headlines, the phone switch, and words lit in the headlines
  function wireH2H() {
    const sec = document.getElementById("licem"); if (!sec || !sec.classList.contains("lul")) return;
    const start = () => { sec.classList.remove("pre"); setTimeout(() => sec.classList.add("on"), 700); };
    if (sec.classList.contains("pre")) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); requestAnimationFrame(start); } }), {threshold: .25}); io.observe(sec); }
    if (MOTION) sec.querySelectorAll(".lul-face").forEach((f, n) => {
      const ps = [...f.querySelectorAll(".lul-rot p")], bar = f.querySelector(".lul-tick i"); if (ps.length < 2) return;
      let i = 0, paused = false; f.addEventListener("mouseenter", () => paused = true); f.addEventListener("mouseleave", () => paused = false);
      f.addEventListener("focusin", () => paused = true); f.addEventListener("focusout", () => paused = false);
      const run = () => { bar.classList.remove("go"); void bar.offsetWidth; bar.classList.add("go"); };
      setTimeout(run, n * 600);
      const t = setInterval(() => { if (!document.body.contains(f)) return clearInterval(t); if (paused || f.classList.contains("open")) return;
        ps[i].classList.remove("cur"); i = (i + 1) % ps.length; ps[i].classList.add("cur"); run(); }, 4000);
    });
    sec.addEventListener("click", e => {
      const t = e.target.closest(".lul-tog"); if (t) { const f = t.closest(".lul-face"); f.classList.toggle("open"); t.textContent = f.classList.contains("open") ? "Sakrij" : "Prikaži sve"; return; }
      const w = e.target.closest(".lul-wr"); if (w) { const on = w.getAttribute("aria-pressed") !== "true";
        sec.querySelectorAll(".lul-wr").forEach(x => x.setAttribute("aria-pressed", "false")); sec.querySelectorAll("mark.hot").forEach(m => m.classList.remove("hot"));
        if (on) { w.setAttribute("aria-pressed", "true"); sec.querySelectorAll(`mark[data-w="${w.dataset.w}"]`).forEach(m => m.classList.add("hot")); } return; }
      const b = e.target.closest(".lul-sw button"); if (b) { const f = sec.querySelectorAll(".lul-face")[b.dataset.i]; const fc = sec.querySelector(".lul-faces"); fc.scrollTo({left: f.offsetLeft - fc.offsetLeft - 20, behavior: MOTION ? "smooth" : "auto"}); }
    });
    const fc = sec.querySelector(".lul-faces"), pill = sec.querySelector(".lul-pill");
    fc.addEventListener("scroll", () => { const i = fc.scrollLeft > (fc.scrollWidth - fc.clientWidth) / 2 ? 1 : 0;
      sec.querySelectorAll(".lul-sw button").forEach((x, n) => x.classList.toggle("act", n === i));
      pill.style.transform = `translateX(${i * 100}%)`; pill.style.setProperty("--c", pill.dataset["c" + i]); }, {passive: true});
  }
  function story(id) {
    const s = D.stories.find(x => x.id === id);
    if (!s) return `${compactHeader()}<div class="wrap empty">Ova vest više nije u izboru poslednjih ${D.hours} sati. <a href="#/" style="text-decoration:underline">Nazad na naslovnu</a></div>${footer()}`;
    const its = s.items.map(i => ({...i, camp: camp(i.source)}));
    const pg = its.filter(i => i.camp === "pro_government"), cr = its.filter(i => i.camp === "critical");
    const sw = storyWords(s), stems = new Set(sw ? [...sw.pg, ...sw.cr].map(x => x.st) : []);
    const wrapW = t => stems.size ? esc(t).replace(/[\p{L}\d]+/gu, w => { const st = stemOf(toLat(w)); return stems.has(st) ? `<span class="wq" data-w="${st}">${w}</span>` : w; }) : esc(t);
    const side = (list, k, title) => `<div class="side" style="border-top-color:${VAR[k]}"><h3 style="color:${VAR[k]}">${title} · ${list.length}</h3>
      ${list.length ? list.map(i => `<a href="${esc(safe(i.url))}" target="_blank" rel="noopener" data-s="${esc(i.source)}"><div class="t">${wrapW(i.title)}</div><div class="meta" style="margin-top:4px">${logo(i.source, 16)}${esc(src(i.source).name)} · ${clock(i.published)}</div></a>`).join("")
        : `<div class="none">Nijedan ${k === "critical" ? "provladini" : "opozicioni"} medij nije objavio ovu vest.</div>`}</div>`;
    const p = s.split.pro_government || 0, c = s.split.critical || 0;
    const rest = ["public", "mixed", "international"].filter(k => s.split[k]).map(k => `${s.split[k]} ${form(s.split[k], k)}`).join(" i ");
    const lead = p && c ? (Math.abs(p - c) <= 1 ? "Vest je ravnomerno pokrivena" : p > c ? "Vest više prate opozicioni mediji" : "Vest više prate provladini mediji") : "Vest prati samo jedna strana";
    const sentence = `${lead}: <b>${p}</b> ${form(p, "pro_government")} i <b>${c}</b> ${form(c, "critical")} ${form(c || p, "medij")}${rest ? `, uz ${rest}` : ""}.`;
    const more = D.stories.filter(x => x.section === s.section && x.id !== s.id).slice(0, 3);
    return `${compactHeader(s.section)}
    <div class="subnav"><div class="wrap"><b style="color:var(--ink)">${esc(s.section)} ›</b>
<button data-go="licem">Licem u lice</button><button data-go="poredjenje">Kako su naslovili</button><button data-go="hronologija">Hronologija</button><button data-go="pokrivenost">Pokrivenost</button><a href="#/izvori">Izvori</a></div></div>
    <article class="story">
      ${s.image ? `<figure class="wide story-fig">${photo(s, "16/9", true)}${s.art ? `<figcaption class="meta">Ilustracija: Obe strane</figcaption>` : s.image_source ? `<figcaption class="meta">Fotografija: ${esc(src(s.image_source).name)}</figcaption>` : ""}</figure>` : ""}
      <div class="col" style="padding-top:${s.image ? 22 : 40}px">
        ${kick(esc(s.section) + (s.blindspot ? " · " + EYE + "Slepa tačka" : ""), s.blindspot ? "amber" : "")}
        <h1 class="hl">${esc(s.headline)}</h1>
        ${s.summary ? `<p class="dek" style="color:var(--ink2);margin:0 0 22px">${esc(tidy(s.summary))}</p>` : ""}
        ${(s.topics || []).length ? `<div class="chips" style="margin:0 0 16px">${s.topics.map(t => `<a class="chip" href="#/tema/${t}">${esc(topicName(t))}</a>`).join("")}</div>` : ""}
        <div class="byline"><div class="meta"><b style="color:var(--ink)">Priču prati ${s.sources} medija</b> · prvi objavio ${esc(src(s.broke).name)} u ${clock(s.first)} · poslednji članak u ${clock(its[its.length - 1].published)}</div>
          ${shareRow(s)}</div>
      </div>
      <section id="pokrivenost" class="col" style="margin-top:30px" aria-label="Pokrivenost"><div class="covbox">
        <div><div class="kicker" style="color:var(--ink2)">Ko je objavio</div><div class="sent">${sentence}</div>${bar(s, 14)}${cov(s)}</div>
        <div>${ORDER.map(k => `<div class="row"><span>${dot(k)}${LAB[k]}</span><b>${s.split[k] || 0}</b></div>`).join("")}</div>
      </div>
      ${profileBox(s)}
      ${s.blindspot ? `<div class="bs-note">${EYE}<b>Slepa tačka.</b> ${bsLabel(s.blindspot)} mediji nisu objavili ovu vest, iako su u to vreme objavljivali druge vesti.</div>` : ""}</section>
      ${h2h(s, its, sw)}
      <section id="poredjenje" class="wide" style="margin-top:44px" aria-label="Kako su naslovili">
        <h2 class="h2">Kako su naslovili</h2>
        <p style="margin:0 0 20px;color:var(--ink2)">Svi naslovi iz oba tabora, po vremenu objave. Naslovi vode na izvorni članak.</p>
        ${(() => { const w = sw; if (!w || (!w.pg.length && !w.cr.length)) return ""; const chips = (arr, k) => arr.map(x => `<button type="button" class="w-chip" data-w="${x.st}" aria-pressed="false" style="border-color:${VAR[k]};color:${VAR[k]};--c:${VAR[k]}" title="U ${x.n} od ${x.of} ${k === "pro_government" ? "opozicionih" : "provladinih"} naslova">${esc(x.word)} <small>${x.n}/${x.of}</small></button>`).join("") || `<span class="meta">nema izdvojenih reči</span>`;
          return `<div class="w-story-box"><a href="#/reci" class="w-title">Reči koje biraju</a><div><span class="w-lab">Opozicija</span>${chips(w.pg, "pro_government")}</div><div><span class="w-lab">Provladini</span>${chips(w.cr, "critical")}</div><p class="meta w-tip">Pređite preko reči ili je dodirnite da vidite gde se javlja u naslovima.</p></div>`; })()}
        <div class="sides">${side(pg, "pro_government", "Opozicioni mediji")}${side(cr, "critical", "Provladini mediji")}</div>
        ${(() => { const qs = storyQuotes(s); return qs.length ? `<h3 class="h3" style="margin:32px 0 12px">Citati u ovoj priči</h3><div class="q-grid">${qs.slice(0, 6).map(x => qCard(x, false)).join("")}</div>` : ""; })()}
        ${(() => { const eps = ((D.podcasts || {}).episodes || []).filter(e => (e.stories || []).includes(s.id)); return eps.length ? `<h3 class="h3" style="margin:32px 0 12px">Razgovori o ovoj temi</h3><div class="ep-grid">${eps.slice(0, 4).map(e => epCard(e, true)).join("")}</div>` : ""; })()}
      </section>
      <section id="hronologija" class="col" style="margin-top:48px" aria-label="Hronologija">
        <h2 class="h2">Hronologija</h2>
        <p style="margin:0 0 22px;color:var(--ink2)">Kako se vest širila kroz medije.</p>
        ${spread(s, its)}
        <ol class="tl">${its.map(i => `<li><div class="when">${clock(i.published)} <span>· ${logo(i.source, 15)}${outletLink(i.source)} · ${dot(i.camp)}${LAB[i.camp]}</span></div><a href="${esc(safe(i.url))}" target="_blank" rel="noopener" data-s="${esc(i.source)}">${esc(i.title)}</a></li>`).join("")}</ol>
      </section>
    </article>
    <div class="col"><p class="meta corr-line">Greška u grupisanju, oznaci ili sažetku? <a href="#/ispravke">Prijavite ispravku</a></p>${newsletter()}</div>
    ${more.length ? `<div class="wrap"><div class="sec-head"><h2>Još iz rubrike ${esc(s.section)}</h2><a href="#/rubrika/${encodeURIComponent(s.section)}">Sve vesti →</a></div><div class="strip">${more.map(stripCard).join("")}</div></div>` : ""}
    ${footer()}`;
  }

  // the story's spread over time: opozicioni articles above the line, provladini below, the rest on it
  function spread(s, its) {
    if (its.length < 3) return "";
    const T = its.map(i => new Date(i.published).getTime()), t0 = Math.min(...T), t1 = Math.max(...T), span = Math.max(t1 - t0, 36e5);
    const pos = t => (t - t0) / span * 100, lane = k => k === "pro_government" ? "pg" : k === "critical" ? "cr" : "mid";
    const stack = {};
    const dots = its.map((i, n) => { const p = pos(T[n]), L = lane(i.camp), b = L + Math.round(p / 1.8), k = stack[b] = (stack[b] || 0) + 1;
      return `<span class="sx-dot sx-${L}" style="left:${p.toFixed(2)}%;--k:${Math.min(k - 1, 5)};--d:${Math.round(p * 14)}ms;background:${VAR[i.camp] || "var(--mix)"}" data-n="${n}" data-p="${p.toFixed(2)}"
        data-time="${clock(i.published)}" data-src="${esc(src(i.source).name)}" data-lab="${esc(LAB[i.camp] || "")}" data-col="${VAR[i.camp] || "var(--mix)"}" data-title="${esc(i.title)}" data-url="${esc(safe(i.url))}"></span>`; }).join("");
    const hrs = span / 36e5, maxT = innerWidth < 600 ? 3 : 6, step = [1, 2, 3, 6, 12, 24].find(h => hrs / h <= maxT) || 24;
    const first = new Date(t0); first.setMinutes(0, 0, 0); let tk = first.getTime() + 36e5, ticks = "";
    let grid = "";
    for (; tk < t1; tk += 36e5) { const d = new Date(tk), p = pos(tk); if (d.getHours() % step) continue; grid += `<span class="sx-grid" style="left:${p.toFixed(2)}%"></span>`;
      if (p > 11 && p < 89) ticks += `<span class="sx-tick" style="left:${p.toFixed(2)}%">${d.getHours() === 0 ? d.toLocaleDateString("sr-Latn-RS", {day: "numeric", month: "numeric"}) : clock(d.toISOString())}</span>`; }
    const fst = k => its.find(i => i.camp === k);
    const fp = fst("pro_government"), fc = fst("critical");
    const gap = (a, b) => { const m = Math.round(Math.abs(new Date(b.published) - new Date(a.published)) / 6e4); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
    const firstLine = fp && fc ? (() => { const [a, b] = new Date(fp.published) <= new Date(fc.published) ? [fp, fc] : [fc, fp];
        const wa = a.camp === "pro_government" ? "opozicioni" : "provladini", wb = b.camp === "pro_government" ? "Opozicija" : "Provladini";
        return `Prvi ${wa}: <b>${esc(src(a.source).name)}</b> u ${clock(a.published)}. ${wb} su se javili ${gap(a, b) === "0 min" ? "u isto vreme" : gap(a, b) + " kasnije"} (<b>${esc(src(b.source).name)}</b>).`; })()
      : fp || fc ? `${fc ? "Opozicioni" : "Provladini"} mediji se nisu javili.` : "";
    return `<div class="sx">${firstLine ? `<p class="sx-first">${firstLine}</p>` : ""}
      <div class="sx-track${MOTION ? " pre" : ""}" tabindex="0" role="slider" aria-label="Članci po vremenu objave. Strelicama birate članak." aria-valuemin="0" aria-valuemax="${its.length - 1}" aria-valuenow="0">
        <span class="sx-lab sx-lab-pg" style="color:var(--pg)">Opozicija${fp ? "" : " · 0"}</span><span class="sx-lab sx-lab-cr" style="color:var(--cr)">Provladini${fc ? "" : " · 0"}</span>
        <span class="sx-line"></span><div class="sx-in">${grid}${dots}<span class="sx-cur" aria-hidden="true"></span></div></div>
      <div class="sx-axis"><div class="sx-in"><span class="sx-tick" style="left:0">${clock(new Date(t0).toISOString())}</span>${ticks}<span class="sx-tick" style="left:100%">${clock(new Date(t1).toISOString())}</span></div></div>
      <a class="sx-read" target="_blank" rel="noopener" href="#"></a>
      <p class="meta sx-hint">Prevucite preko linije da vidite naslove po satima.</p></div>`;
  }
  function wireSpread() {
    const tr = document.querySelector(".sx-track"); if (!tr) return;
    const dots = [...tr.querySelectorAll(".sx-dot")], cur = tr.querySelector(".sx-cur"), rd = document.querySelector(".sx-read");
    let at = -1;
    const show = n => { n = Math.max(0, Math.min(dots.length - 1, n)); if (n === at) return; at = n; const d = dots[n].dataset;
      dots.forEach((x, i) => x.classList.toggle("on", i === n)); cur.style.left = d.p + "%";
      rd.href = d.url; rd.innerHTML = `<span class="sx-r-meta"><i style="background:${d.col}"></i>${d.time} · <b>${d.src}</b> · ${d.lab}</span><span class="sx-r-t">${d.title}</span>`;
      tr.setAttribute("aria-valuenow", n); tr.setAttribute("aria-valuetext", `${d.time}, ${d.src}: ${d.title}`); };
    const near = x => { const r = tr.querySelector(".sx-in").getBoundingClientRect(), p = (x - r.left) / r.width * 100; let b = 0, bd = 1e9; dots.forEach((d, i) => { const dd = Math.abs(+d.dataset.p - p); if (dd < bd) { bd = dd; b = i; } }); return b; };
    tr.addEventListener("pointermove", e => show(near(e.clientX)));
    tr.addEventListener("pointerdown", e => show(near(e.clientX)));
    tr.addEventListener("keydown", e => { const k = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[e.key]; if (k) { e.preventDefault(); show(at + k); } else if (e.key === "Home") show(0); else if (e.key === "End") show(dots.length - 1); });
    show(0);
    reveal(tr);
  }
  // one reveal per element when it scrolls into view (only when motion is allowed)
  function reveal(el, done) {
    if (!el || !el.classList.contains("pre")) { done && done(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.disconnect();
      requestAnimationFrame(() => { el.classList.remove("pre"); done && done(); }); }), {threshold: 0.45});
    io.observe(el);
  }
  function wireBand() {
    const b = document.querySelector(".bsday"); if (!b) return;
    reveal(b, () => b.querySelectorAll(".bd-n[data-v]").forEach(el => { const v = +el.dataset.v; if (!v || !MOTION) return; const t0 = performance.now();
      const tick = t => { const f = Math.min(1, (t - t0 - 150) / 900); el.textContent = Math.round(v * (1 - Math.pow(1 - Math.max(0, f), 3))); if (f < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
  }

  function section(name) {
    name = SECTION_ORDER.find(n => plain(n) === plain(name)) || name;
    const list = D.stories.filter(s => s.section === name);
    return `${header(name)}<main class="wrap"><h1 class="page-h">${esc(name)}</h1><p class="page-p">${list.length} priča koje je objavilo najmanje dva medija u poslednjih ${D.hours} sati.</p>
      ${list.length ? `<div class="strip">${list.slice(0, 4).map(stripCard).join("")}</div><div class="grid3" style="margin-top:28px">${list.slice(4).map(s => listItem(s)).join("")}</div>` : `<div class="empty">Nema vesti u ovoj rubrici.</div>`}
    </main>${footer()}`;
  }
  function search(q) {
    const t = q.toLowerCase();
    const list = D.stories.filter(s => (s.headline + " " + s.summary + " " + s.items.map(i => i.title).join(" ")).toLowerCase().includes(t));
    return `${header()}<main class="wrap"><h1 class="page-h">„${esc(q)}“</h1><p class="page-p">${list.length} priča.</p>
      <div class="grid3">${list.map(s => listItem(s, true)).join("")}</div></main>${footer()}`;
  }
  function blindspots(filter) {
    const want = (filter === "rezimski" || filter === "provladini") ? "pro_government" : filter === "kriticki" ? "critical" : "";
    const sec = decodeURIComponent((location.hash.split("?r=")[1] || ""));
    const all = D.stories.filter(s => s.blindspot);
    const bySide = all.filter(s => !want || s.blindspot === want);
    const list = bySide.filter(s => !sec || s.section === sec).slice().sort((a, b) => b.sources - a.sources || (b.score || 0) - (a.score || 0));
    const loudOf = s => s.blindspot === "pro_government" ? "critical" : "pro_government";
    const label = s => `<span class="bs-label">${EYE}Slepa tačka · <span class="bs-side" style="color:${VAR[s.blindspot]}">0% ${s.blindspot === "pro_government" ? "opozicionih" : "provladinih"}</span> · ${s.sources} ${form(s.sources, "medij")}</span>`;
    const who = s => {
      const names = [...new Set(s.items.filter(i => camp(i.source) === loudOf(s)).map(i => src(i.source).name))];
      return `<div class="who">Objavili: <b>${esc(names.slice(0, 3).join(", "))}</b>${names.length > 3 ? ` i još ${names.length - 3}` : ""}</div>`;
    };
    const covPct = s => `<div class="cov"><span class="pg"><b>${pct(s, "pro_government")}%</b> opozicioni</span><span class="cr"><b>${pct(s, "critical")}%</b> provladini</span></div>`;
    const card = s => `<a class="bs-card" href="${link(s)}">${photo(s)}<div style="margin-top:12px">${label(s)}</div><div class="hl">${esc(s.headline)}</div>${bar(s)}${covPct(s)}${who(s)}</a>`;
    const tab = (key, text, n) => `<a href="#/slepe-tacke${key ? "/" + key : ""}" class="${(filter || "") === key ? "on" : ""}">${text} <b>${n}</b></a>`;
    const secs = SECTION_ORDER.filter(n => bySide.some(s => s.section === n));
    const base = `#/slepe-tacke${filter ? "/" + filter : ""}`;
    const chips = secs.length > 1 ? `<div class="chips"><a class="chip ${!sec ? "on" : ""}" href="${base}">Sve rubrike</a>${secs.map(n => `<a class="chip ${sec === n ? "on" : ""}" href="${base}?r=${encodeURIComponent(n)}">${n} <b>${bySide.filter(s => s.section === n).length}</b></a>`).join("")}</div>` : "";
    const [hero, ...rest] = list;
    const heroHtml = hero ? `<section class="bs-hero" aria-label="Najveća slepa tačka">
        <a href="${link(hero)}">${photo(hero, "16/10")}</a>
        <div>${label(hero)}<a href="${link(hero)}"><h2 class="hl">${esc(hero.headline)}</h2></a>
          ${hero.summary ? `<p class="dek" style="font-size:16px">${esc(tidy(hero.summary, 200))}</p>` : ""}
          ${bar(hero, 8)}${covPct(hero)}
          <div class="pub-list" style="margin-top:16px"><div class="kicker" style="color:var(--ink2)">Ko je objavio</div>
          ${hero.items.filter(i => camp(i.source) === loudOf(hero)).slice(0, 4).map(i => `<a href="${esc(safe(i.url))}" target="_blank" rel="noopener" data-s="${esc(i.source)}"><div class="meta">${dot(loudOf(hero))}${esc(src(i.source).name)} · ${clock(i.published)}</div><div class="t">${esc(i.title)}</div></a>`).join("")}</div>
        </div></section>` : `<div class="empty">Trenutno nema slepih tačaka u ovom izboru.</div>`;
    // near-blindspots: 6+ outlets, the quieter side has at most 15% and is not zero
    const near = D.stories.filter(s => !s.blindspot && s.sources >= 6).map(s => {
      const p = s.split.pro_government || 0, c = s.split.critical || 0;
      const quiet = p < c ? "pro_government" : "critical", q = Math.min(p, c);
      return {s, quiet, q, share: q / s.sources};
    }).filter(x => x.q > 0 && x.share <= 0.15 && (!want || x.quiet === want) && (!sec || x.s.section === sec))
      .sort((a, b) => a.share - b.share || b.s.sources - a.s.sources).slice(0, 6);
    const nearCard = x => `<a class="bs-card" href="${link(x.s)}">${photo(x.s)}<div style="margin-top:12px"><span class="bs-label" style="background:#eef1f5;color:var(--ink2)">Skoro slepa tačka · <span class="bs-side" style="color:${VAR[x.quiet]}">samo ${Math.round(100 * x.share)}% ${x.quiet === "pro_government" ? "opozicionih" : "provladinih"}</span></span></div><div class="hl">${esc(x.s.headline)}</div>${bar(x.s)}${covPct(x.s)}</a>`;
    return `${header("bs")}<main class="wrap">
      <h1 class="page-h" style="display:flex;align-items:center;gap:12px"><span style="color:var(--amber);display:inline-flex">${EYE.replace('class="eye"', 'style="width:36px;height:36px"')}</span>Slepe tačke</h1>
      <p class="page-p">Vesti koje je objavilo više medija jedne strane, a nijedan medij druge. Računa se samo kada su mediji te strane u to vreme bili praćeni i objavljivali druge vesti.</p>
      <nav class="bs-tabs" aria-label="Filter">${tab("", "Sve", all.length)}${tab("rezimski", "Prećutali opozicioni", all.filter(s => s.blindspot === "pro_government").length)}${tab("kriticki", "Prećutali provladini", all.filter(s => s.blindspot === "critical").length)}</nav>
      ${chips}
      ${heroHtml}
      ${rest.length ? `<div class="sec-head"><h2>${want ? (want === "pro_government" ? "Prećutali opozicioni mediji" : "Prećutali provladini mediji") : "Sve slepe tačke"}</h2><span class="meta">${list.length}</span></div><div class="bs-grid">${rest.map(card).join("")}</div>` : ""}
      ${near.length ? `<div class="sec-head"><h2>Skoro slepe tačke</h2><span class="meta">jedna strana je jedva prisutna</span></div><div class="bs-grid">${near.map(nearCard).join("")}</div>` : ""}
      ${newsletter()}
    </main>${footer()}`;
  }
  function sources() {
    const live = D.sources.filter(s => !s.paused), max = Math.max(1, ...D.sources.map(s => s.stories || 0));
    const CAMPS = ["pro_government", "critical", "public", "mixed", "international"].filter(k => D.sources.some(s => s.camp === k));
    // who produces the news: articles in the last D.hours per camp
    const vol = {}; live.forEach(s => vol[s.camp] = (vol[s.camp] || 0) + (s.a36 || 0)); const vtot = Object.values(vol).reduce((a, b) => a + b, 0);
    const card = s => `<a class="iv-c${s.paused ? " iv-paused" : ""}" href="#/izvor/${encodeURIComponent(s.id)}">
        <div class="iv-h">${logo(s.id, 40)}<div><h3>${esc(s.name)}</h3><span>${esc(host(s.home))}</span></div></div>
        <p>${s.paused ? "Pauzirano: " + esc(s.paused) : s.owner ? esc(tidy(s.owner, 110)) : s.note ? esc(s.note) : "Vlasništvo još nije provereno."}</p>
        <div class="iv-f"><span class="iv-bar"><i style="width:${Math.max(3, 100 * (s.stories || 0) / max)}%"></i></span><b>${s.stories || 0}</b><span>${form(s.stories || 0, "prica")}</span></div></a>`;
    const block = k => {
      const list = D.sources.filter(s => s.camp === k).sort((a, b) => (b.stories || 0) - (a.stories || 0));
      const groups = [...new Set(D.sources.filter(s => s.camp === k).map(s => s.group || ""))];
      const body = groups.length > 1
        ? groups.map(g => `<h3 class="iv-g">${esc(g || "Ostali")}</h3><div class="iv-grid">${list.filter(s => (s.group || "") === g).map(card).join("")}</div>`).join("")
        : `<div class="iv-grid">${list.map(card).join("")}</div>`;
      return `<section class="iv-sec" id="iv-${k}" style="--c:${VAR[k]}"><header class="iv-sh"><span class="iv-pill">${LAB[k]}</span><b>${list.length}</b><p>${CAMP_WHY[k] || ""}</p></header>${body}</section>`;
    };
    return `${header("src")}<main class="wide iv">
      <h1 class="iv-t">Ko piše vesti koje čitate</h1>
      <p class="iv-dek">Pratimo ${live.length} medija. Za svaki navodimo vlasnika i izvor tog podatka, oznaku i koliko je priča objavio. Oznake su početne procene zasnovane na javnim analizama medijske scene (CRTA, BIRN Media Ownership Monitor, Raskrikavanje) i proveravamo ih. <a href="metodologija/#oznake">Kako svrstavamo medije</a></p>
      ${vtot ? `<div class="iv-vol"><div class="iv-vol-h">Ko proizvodi vesti: članci u poslednjih ${D.hours} sati</div>
        <div class="iv-vol-bar">${CAMPS.filter(k => vol[k]).map(k => `<a href="#iv-${k}" style="flex:${vol[k]};background:${VAR[k]}" title="${LAB[k]}: ${vol[k]} članaka"><span>${Math.round(100 * vol[k] / vtot)}%</span></a>`).join("")}</div>
        <div class="iv-vol-l">${CAMPS.filter(k => vol[k]).map(k => `<a href="#iv-${k}">${dot(k)}${LAB[k]} <b>${D.sources.filter(s => s.camp === k).length}</b></a>`).join("")}</div></div>` : ""}
      ${CAMPS.map(block).join("")}
    </main>${footer()}`;
  }

  // ---------------------------------------------------------------- web push (OneSignal), asked only after a reader has opened 2 stories
  const PUSH_SEEN = "obe_views", PUSH_NO = "obe_push_no", PUSH_ON = "obe_push", PUSH_ASKED = "obe_push_asked";
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (_) { return null; } };
  const pushReady = () => !!window.OS_APP && "Notification" in window && "serviceWorker" in navigator && location.protocol === "https:";

  // mobile menu: everything the scrolling section row cannot show
  function openMenu() {
    let d = document.getElementById("drawer");
    if (d) d.remove();
    const L = (h, t, x = "") => `<a href="${h}" ${x}>${t}</a>`;
    const topics = (D.topics || []).filter(x => x.stories >= 2).sort((a, b) => b.stories - a.stories).slice(0, 8);
    d = document.createElement("div"); d.id = "drawer"; d.className = "drw";
    d.innerHTML = `<div class="drw-bg" data-close></div><aside class="drw-p" role="dialog" aria-modal="true" aria-label="Meni">
      <div class="drw-top"><span class="drw-t">Meni</span><button type="button" class="drw-x" data-close aria-label="Zatvori"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <div class="drw-b">
        <div class="drw-g"><b>Rubrike</b>${L("#/", "Naslovna")}${L("#/slepe-tacke", EYE + "Slepe tačke", 'class="amber"')}${secsWithNews().map(n => L("#/rubrika/" + encodeURIComponent(n), n)).join("")}</div>
        <div class="drw-g"><b>Alati</b>${L("#/brifing", "Jutarnji brifing")}${L("izbori/", "Izbori 2026")}${L("#/proveri", "Proveri link")}${L("#/najrazlicitije", "Ista vest, različiti naslovi")}${L("#/ton", "Kako se menja ton")}</div>
        ${topics.length ? `<div class="drw-g"><b>U fokusu</b>${topics.map(x => L("#/tema/" + x.slug, esc(x.name))).join("")}</div>` : ""}
        <div class="drw-g"><b>O projektu</b>${L("metodologija/", "Kako radimo")}${L("#/o-nama", "O nama")}${L("#/izvori", "Izvori i vlasništvo")}${L("#/pratim", "Moje praćenje")}${L("#/ispravke", "Ispravke")}${pushReady() ? '<a href="#" data-push-open>Obaveštenja</a>' : ""}<a class="gps" href="https://google.com/preferences/source?q=obestrane.rs" target="_blank" rel="noopener">Dodaj nas kao omiljeni izvor na Google-u</a></div>
      </div></aside>`;
    document.body.appendChild(d);
    document.body.classList.add("drw-on");
    requestAnimationFrame(() => d.classList.add("in"));
    const first = d.querySelector(".drw-x"); if (first) first.focus();
    document.querySelectorAll(".b-tog").forEach(b => b.setAttribute("aria-expanded", "true"));
  }
  function closeMenu() {
    const d = document.getElementById("drawer"); if (!d) return;
    document.body.classList.remove("drw-on");
    document.querySelectorAll(".b-tog").forEach(b => b.setAttribute("aria-expanded", "false"));
    d.classList.remove("in"); setTimeout(() => d.remove(), 220);
  }
  document.addEventListener("click", e => {
    if (e.target.closest(".b-tog")) { e.preventDefault(); openMenu(); return; }
    if (e.target.closest("#drawer [data-close]") || e.target.closest("#drawer a")) closeMenu();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
  window.addEventListener("hashchange", closeMenu);
  // OneSignal's script is often blocked (ad and tracker blockers): then every waiting step gets onFail instead of hanging
  let osState = "", osFails = [];
  const osRun = (fn, onFail) => {
    if (osState === "failed") { if (onFail) onFail(); return; }
    if (onFail) osFails.push(onFail);
    if (!osState) { osState = "loading"; window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(OS => { osState = "ready"; return OS.init({appId: window.OS_APP, serviceWorkerPath: "sw.js", serviceWorkerParam: {scope: "/"}}); });
      const fail = () => { if (osState === "ready") return; osState = "failed"; osFails.splice(0).forEach(f => f()); };
      const sc = document.createElement("script"); sc.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js"; sc.defer = true; sc.onerror = fail; document.head.appendChild(sc);
      setTimeout(fail, 10000); }
    window.OneSignalDeferred.push(fn); };
  function pushAsk(force) {
    if (!pushReady() || document.getElementById("pa")) return;
    if (!force && (Notification.permission !== "default" || ls(PUSH_NO) || Date.now() - +(ls(PUSH_ASKED) || 0) < 30 * 864e5 || +(ls(PUSH_SEEN) || 0) < 2 || document.getElementById("obe-ck"))) return;
    if (!force) ls(PUSH_ASKED, String(Date.now()));
    const d = document.createElement("div"); d.id = "pa"; d.className = "pa"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Obaveštenja");
    d.innerHTML = `<b>Obaveštenja na ovom uređaju</b><p>Izaberite šta želite da dobijate. Možete ih isključiti u podešavanjima pregledača.</p>
      <label><input type="checkbox" name="brifing" checked> Jutarnji brifing, jednom dnevno</label>
      <label><input type="checkbox" name="slepe" checked> Slepa tačka dana, najviše jednom dnevno</label>
      <div class="pa-b"><button type="button" class="y" data-a="on">Uključi</button><button type="button" data-a="no">Ne sada</button></div>`;
    d.addEventListener("click", e => { const a = e.target.closest("[data-a]"); if (!a) return;
      if (a.dataset.a === "no") { ls(PUSH_NO, String(Date.now())); d.remove(); return; }
      const tags = {brifing: d.querySelector("[name=brifing]").checked ? "1" : "0", slepe: d.querySelector("[name=slepe]").checked ? "1" : "0"};
      d.innerHTML = "<p>Potvrdite u prozoru pregledača…</p>";
      osRun(async OS => { try { await OS.Notifications.requestPermission();
        if (OS.Notifications.permission) { await OS.User.addTags(tags); ls(PUSH_ON, "1"); if (window.gtag) window.gtag("event", "push_on", tags);
          d.innerHTML = "<p><b>Uključeno.</b> Prvo obaveštenje stiže sa sledećim brifingom.</p>"; }
        else { ls(PUSH_NO, String(Date.now())); d.innerHTML = "<p>Obaveštenja nisu dozvoljena. Možete ih uključiti u podešavanjima pregledača.</p>"; }
      } catch (_) { d.innerHTML = "<p>Uključivanje nije uspelo. Pokušajte ponovo kasnije.</p>"; } setTimeout(() => d.remove(), 5000); },
      () => { ls(PUSH_NO, String(Date.now())); d.innerHTML = '<p><b>Obaveštenja ne mogu da se uključe.</b> Pregledač ili blokator reklama blokira servis za obaveštenja (OneSignal). Dozvolite obestrane.rs u blokatoru pa probajte ponovo preko linka „Obaveštenja“ u dnu strane.</p><div class="pa-b"><button type="button" data-x>U redu</button></div>';
        d.querySelector("[data-x]").onclick = () => d.remove(); }); });
    document.body.appendChild(d);
  }
  if (pushReady() && ls(PUSH_ON) && Notification.permission === "granted") osRun(() => {});
  document.addEventListener("click", e => { if (e.target.closest("[data-push-open]")) { e.preventDefault(); pushAsk(true); } });
  // ---------------------------------------------------------------- Ispravke
  // Add an entry here whenever something is corrected: {d: "2026-12-10", what: "...", fix: "..."}; newest first.
  const CORRECTIONS = [];
  function corrections() {
    const u = (href, t) => `<a href="${href}" style="text-decoration:underline">${t}</a>`;
    return `${header("about")}<main class="wrap"><div class="prose">
      <h1 class="page-h">Ispravke</h1>
      <p class="dek" style="font-size:21px">Greške se događaju, posebno kada vesti grupiše program. Ovde objavljujemo svaku ispravku, pa možete da vidite šta smo promenili i zašto.</p>
      <h2>Šta ispravljamo</h2>
      <ul><li>Vesti koje su pogrešno grupisane ili povezane sa pogrešnim događajem.</li><li>Oznake medija (opozicija, provladini) i podatke o vlasništvu koji nisu tačni.</li><li>Sažetke i opise uokviravanja koje je napisao AI model, a sadrže grešku.</li><li>Pogrešne datume, brojeve, citate i imena.</li></ul>
      <p>Sam sadržaj članaka ne ispravljamo. Njega objavljuju mediji, pa se ispravke teksta traže od njih.</p>
      <h2>Kako da prijavite grešku</h2>
      <p>Pišite na ${u("mailto:info@obestrane.rs", "info@obestrane.rs")} ili otvorite prijavu na ${u("https://github.com/SrdjanKn/obe-strane/issues\" target=\"_blank\" rel=\"noopener", "GitHubu")}. Navedite link ili naslov vesti i šta smatrate pogrešnim. Ako imate izvor koji to potvrđuje, priložite ga.</p>
      <h2>Šta se dešava dalje</h2>
      <p>Svaku prijavu proveravamo. Ako je greška stvarna, ispravljamo je i upisujemo ovde. Ako nije, objašnjavamo zašto. Način na koji svrstavamo medije opisan je u ${u("metodologija/", "metodologiji")}.</p>
      <h2>Dnevnik ispravki</h2>
      ${CORRECTIONS.length ? `<ul>${CORRECTIONS.map(c => `<li><b>${esc(c.d)}</b> ${esc(c.what)}${c.fix ? ` Ispravljeno: ${esc(c.fix)}` : ""}</li>`).join("")}</ul>` : "<p>Do sada nema upisanih ispravki.</p>"}
    </div></main>${footer()}`;
  }

  // ---------------------------------------------------------------- O nama, metodologija, balans
  function about() {
    const b = D.balance || {};
    const mk = o => ({split: o || {}, sources: Object.values(o || {}).reduce((a, x) => a + x, 0)});
    const row = (label, o) => `<div class="bal-row"><span>${label}</span><div>${bar(o, 12)}</div><span class="pp"><span class="c-pg">${share(o, "pro_government")}% opozicioni</span> · <span class="c-cr">${share(o, "critical")}% provladini</span></span></div>`;
    const shown = mk(b.shown), coll = mk(b.collected), outl = mk(b.outlets);
    const op = outl.split.pro_government || 0, oc = outl.split.critical || 0;
    const live = D.sources.filter(s => !s.paused).length;
    const u = (href, t) => `<a href="${href}" style="text-decoration:underline">${t}</a>`;
    return `${header("about")}<main class="wrap"><div class="prose">
      <h1 class="page-h">O nama</h1>
      <p class="dek" style="font-size:21px">Obe strane pokazuje kako mediji u Srbiji izveštavaju o istim događajima. Na jednom mestu vidite ko je vest objavio, kako ju je naslovio i šta je ko prećutao.</p>
      <p>U Srbiji ista vest često izgleda potpuno drugačije, u zavisnosti od toga koji medij čitate. Opozicioni i provladini mediji biraju različite teme, reči i sagovornike, a neke događaje jedna strana uopšte ne objavi. Mi ne pišemo vesti i ne govorimo vam šta da mislite. Povezujemo članke o istom događaju, pokazujemo ih uporedo i uz svaki dajemo link na izvorni tekst.</p>
      <p>Projekat je nezavisan, neprofitan i u fazi prototipa. Kod je javan na ${u("https://github.com/SrdjanKn/obe-strane\" target=\"_blank\" rel=\"noopener", "GitHubu")}, pa svako može da proveri kako radi.</p>
      <h2 id="metodologija">Metodologija</h2>
      <p>Kako prikupljamo vesti, grupišemo ih u priče, razvrstavamo medije i kako možete da osporite oznaku, opisano je na posebnoj stranici: ${u("metodologija/", "Metodologija")}.</p>
      <h2 id="balans">Naš balans</h2>
      <p>Proveravamo i sami sebe. Ovo su brojevi za poslednjih ${D.hours} sati i računaju se automatski pri svakom ažuriranju.</p>
    </div>
    <div style="max-width:900px">${row("Prikazano na sajtu", shown)}${row("Prikupljeni članci", coll)}${row("Mediji koje pratimo", outl)}</div>
    <div class="prose">
      <p>Pratimo ${op} ${form(op, "pro_government")} i ${oc} ${form(oc, "critical")} ${form(oc, "medij")}. Provladinih medija je više, ali su mnogi manji i objavljuju ređe, pa je broj objava dve strane ujednačeniji od broja medija. U jednoj priči svaki medij se računa samo jednom, koliko god članaka da je objavio.</p>
      <h2>Kontakt</h2>
      <p>Primedbe na oznake, vlasništvo ili grupisanje vesti su dobrodošle: ${u("mailto:info@obestrane.rs", "info@obestrane.rs")} ili ${u("https://github.com/SrdjanKn/obe-strane/issues\" target=\"_blank\" rel=\"noopener", "GitHub")}. Kako osporiti oznaku, pročitajte u ${u("metodologija/#osporavanje", "metodologiji")}.</p>
    </div></main>${footer()}`;
  }

  // ---------------------------------------------------------------- jutarnji brifing
  const chkForm = (val = "", big = false) => `<form class="chk-form" novalidate><input type="url" name="u" inputmode="url" autocomplete="off" placeholder="Nalepite link članka" aria-label="Link članka" value="${esc(val)}"><button class="btn dark" type="submit">Proveri</button></form>`;
  const urlKey = u => { try { const x = new URL(u); return (x.hostname.replace(/^(www|m)\./, "") + x.pathname.replace(/\/+$/, "")).toLowerCase(); } catch (_) { return ""; } };
  const fold = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj");
  function outletFor(u) {
    let h; try { h = new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch (_) { return null; }
    const hosts = [];
    D.sources.forEach(s => { if (s.home) hosts.push([host(s.home).toLowerCase(), s.id]); });
    D.stories.forEach(st => st.items.forEach(i => { const ih = host(i.url).toLowerCase(); if (ih) hosts.push([ih, i.source]); }));
    const hit = hosts.filter(([k]) => h === k || h.endsWith("." + k)).sort((a, b) => b[0].length - a[0].length)[0];
    return hit ? hit[1] : null;
  }
  function checkPage(raw) {
    let u = (raw || "").trim();
    if (u && !/^https?:\/\//i.test(u)) u = "https://" + u;
    const head = `${compactHeader()}<main class="wrap chk-page"><h1 class="page-h">Proveri link</h1>
      <p class="page-p" style="margin-bottom:20px">Nalepite link bilo kog članka iz srpskih medija. Pokazaćemo čiji je medij, kojoj strani pripada i kako je istu vest prenela druga strana.</p>${chkForm(raw, true)}`;
    const end = `</main>${footer()}`;
    if (!u) return head + `<p class="meta" style="margin-top:14px">Na primer: link sa N1, Informera, Danasa ili Kurira.</p>` + end;
    let valid = !/\s/.test(raw.trim()); try { const hn = new URL(u).hostname; if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(hn)) valid = false; } catch (_) { valid = false; }
    if (!valid) return head + `<p class="chk-err">Ovo ne izgleda kao link. Nalepite ceo link članka, sa https://.</p>` + end;
    const sid = outletFor(u);
    if (!sid) return head + `<div class="chk-res"><div class="chk-out" style="border-top-color:var(--ink)"><div><h2>${esc(host(u))}</h2></div><p>Ovaj sajt ne pratimo, pa ne možemo da kažemo kojoj strani pripada. Pratimo ${D.sources.length} medija. <a href="#/izvori" style="text-decoration:underline">Pogledajte listu izvora</a>.</p></div></div>` + end;
    const o = src(sid), col = VAR[o.camp] || "var(--ink)";
    const outlet = `<div class="chk-out" style="border-top-color:${col}">${logo(sid, 48)}<div><span class="camp" style="background:${col}">${LAB[o.camp] || ""}</span><h2>${esc(o.name)}</h2></div>
      <p>${esc(CAMP_WHY[o.camp] || "")}${o.owner ? " Vlasništvo: " + esc(o.owner) : ""} <a href="#/izvor/${encodeURIComponent(sid)}" style="text-decoration:underline">Profil medija</a></p></div>`;
    const key = urlKey(u);
    let st = D.stories.find(x => x.items.some(i => urlKey(i.url) === key)), exact = !!st;
    if (!st) {
      const words = fold(decodeURIComponent(new URL(u).pathname)).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !/^\d+$/.test(w));
      if (words.length >= 2) {
        const scored = D.stories.map(x => { const t = fold(x.headline + " " + x.items.map(i => i.title).join(" ")); return [x, words.filter(w => t.includes(w)).length]; }).sort((a, b) => b[1] - a[1]);
        if (scored[0] && scored[0][1] >= Math.max(2, Math.ceil(words.length * .4))) st = scored[0][0];
      }
    }
    let story = "";
    if (st) {
      const mineCamp = o.camp, other = mineCamp === "pro_government" ? "critical" : mineCamp === "critical" ? "pro_government" : null;
      const others = other ? st.items.filter(i => src(i.source).camp === other).sort((a, b) => a.published.localeCompare(b.published)) : [];
      const otherBlock = !other ? "" : others.length
        ? `<div class="chk-step"><h3>Kako je to prenela druga strana</h3>${others.slice(0, 3).map(i => `<a class="chk-other" style="border-left-color:${VAR[other]}" ${out(i.url, i.source)}><div class="quote" style="font-size:17px">„${esc(i.title)}“</div><div class="meta" style="margin-top:4px">${logo(i.source, 14)}${esc(src(i.source).name)}</div></a>`).join("")}</div>`
        : `<div class="chk-step"><div class="bs-note"><b>${LAB[other]} mediji ovu vest nisu objavili.</b> To je slepa tačka: vest je videla samo jedna strana.</div></div>`;
      story = `<div class="chk-step"><h3>${exact ? "Ovaj članak je deo priče" : "Verovatno je reč o ovoj priči"}</h3>
        <a class="chk-story" href="vest/${st.id}/">${secKick(st, st.sources + " " + form(st.sources, "medij"))}<div class="hl">${esc(st.headline)}</div>${bar(st, 8)}${cov(st)}</a>
        <a class="btn" href="vest/${st.id}/" style="margin-top:6px">Uporedi sve naslove</a></div>${otherBlock}`;
    } else {
      story = `<div class="chk-step"><h3>Priča</h3><p style="margin:0;color:var(--ink2)">Ovaj članak nije među vestima koje smo prikupili u poslednjih ${D.hours} sati, pa ne možemo da ga uporedimo sa drugom stranom. <a href="#/izvor/${encodeURIComponent(sid)}" style="text-decoration:underline">Najnovije vesti ovog medija</a></p></div>`;
    }
    return head + `<div class="chk-res${MOTION ? " chk-anim" : ""}">${outlet}${story}</div>` + end;
  }

  // ---- ton kroz vreme
  function tonePage() {
    const T = D.tone || {terms: [], days: []}, terms = T.terms;
    const days = T.days.filter(d => (d.c.pro_government || [0])[0] >= 150 && (d.c.critical || [0])[0] >= 100);   // skip thin days (too few headlines to compare)
    const head = `${compactHeader()}<main class="wrap ton"><h1 class="page-h">Kako se menja ton</h1>
      <p class="page-p">Posle izbora 25. oktobra 2026. opozicioni mediji su počeli da menjaju način na koji pišu o studentima, SNS-u i novoj vlasti. Ovde svakog dana brojimo koliko često se određene reči pojavljuju u naslovima jedne i druge strane, na 1.000 naslova.</p>`;
    if (days.length < 2) return head + `<p class="meta" style="margin:24px 0 60px">Merenje je tek počelo. Prvi grafikoni se pojavljuju posle dva dana podataka.</p></main>${footer()}`;
    const weekly = days.length >= 21;
    const monday = d => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
    const buckets = []; const idx = {};
    days.forEach(day => { const k = weekly ? monday(day.d) : day.d; if (!(k in idx)) { idx[k] = buckets.length; buckets.push({k, c: {}}); }
      const b = buckets[idx[k]]; for (const camp in day.c) { const r = day.c[camp]; b.c[camp] = (b.c[camp] || r.map(() => 0)).map((v, i) => v + r[i]); } });
    const rate = (b, camp, i) => { const r = b.c[camp]; return r && r[0] ? r[i + 1] / r[0] * 1000 : 0; };
    const fmtD = k => { const [y, m, d] = k.split("-"); return `${+d}. ${+m}.`; };
    const W = 340, H = 130, P = {l: 30, r: 10, t: 12, b: 22};
    const chart = (series, maxV, unit) => {
      const n = buckets.length, x = i => P.l + (n === 1 ? 0 : i * (W - P.l - P.r) / (n - 1)), y = v => H - P.b - (maxV ? v / maxV : 0) * (H - P.t - P.b);
      const elec = buckets.findIndex(b => b.k >= "2026-10-25");
      const grid = [0, maxV / 2, maxV].map(v => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e6ea"/><text x="${P.l - 5}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#5f5f66">${Math.round(v)}${unit}</text>`).join("");
      const lines = series.map(([vals, col]) => `<polyline fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" points="${vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/><circle cx="${x(n - 1)}" cy="${y(vals[n - 1])}" r="3.5" fill="${col}"/>`).join("");
      const ticks = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).map(i => `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}" font-size="10" fill="#5f5f66">${fmtD(buckets[i].k)}</text>`).join("");
      const mark = elec > 0 && buckets[0].k < "2026-10-25" ? `<line x1="${x(elec)}" x2="${x(elec)}" y1="${P.t}" y2="${H - P.b}" stroke="#121212" stroke-dasharray="3 3"/><text x="${x(elec) + 4}" y="${P.t + 9}" font-size="10" fill="#121212">izbori</text>` : "";
      return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${grid}${mark}${lines}${ticks}</svg>`;
    };
    const last = (camp, i) => Math.round(rate(buckets[buckets.length - 1], camp, i));
    // ključna mera: blokaderi / (blokaderi + studenti)
    const iS = terms.findIndex(t => t[0] === "studenti"), iB = terms.findIndex(t => t[0] === "blokaderi");
    const share = (b, camp) => { const r = b.c[camp]; if (!r) return 0; const s = r[iS + 1], bl = r[iB + 1]; return s + bl ? bl / (s + bl) * 100 : 0; };
    const sh = camp => buckets.map(b => share(b, camp));
    const key = iS >= 0 && iB >= 0 ? `<section class="ton-key"><div><h2>„Blokaderi“ ili „studenti“?</h2>
        <p>Od svih naslova koji pominju studente ili blokadere, koliki deo koristi reč „blokaderi“.</p>
        <div class="ton-big"><span style="color:var(--pg)"><b>${Math.round(sh("pro_government").slice(-1)[0])}%</b> opozicioni</span><span style="color:var(--cr)"><b>${Math.round(sh("critical").slice(-1)[0])}%</b> provladini</span></div>
        <p class="meta">${weekly ? "Poslednja nedelja" : "Poslednji dan"}, ${fmtD(buckets[buckets.length - 1].k)}</p></div>
        <div>${chart([[sh("pro_government"), "var(--pg)"], [sh("critical"), "var(--cr)"]], 100, "%")}</div></section>` : "";
    const cards = terms.map(([k, label], i) => {
      const pg = buckets.map(b => rate(b, "pro_government", i)), cr = buckets.map(b => rate(b, "critical", i));
      const maxV = Math.max(5, ...pg, ...cr) * 1.1;
      return `<div class="ton-card"><h3>${esc(label)}</h3><div class="ton-now"><span style="color:var(--pg)">${last("pro_government", i)} opozicioni</span><span style="color:var(--cr)">${last("critical", i)} provladini</span></div>${chart([[pg, "var(--pg)"], [cr, "var(--cr)"]], maxV, "")}</div>`;
    }).join("");
    return head + key + `<div class="sec-head"><h2>Reči u naslovima</h2><span class="meta">na 1.000 naslova, ${weekly ? "po nedeljama" : "po danima"}</span></div>
      <div class="ton-grid">${cards}</div>
      <p class="meta ton-note">Brojimo samo naslove, posle prebacivanja ćirilice u latinicu, sa svim padežima reči. Merenje traje od ${fmtD(days[0].d)} ${days[0].d.slice(0, 4)}. i svakog dana se dopunjuje. Reči ne kažu sve o tonu teksta, ali pokazuju kako se menja rečnik.</p></main>${footer()}`;
  }

  // ---- izbori: ko o kome piše
  const IZ_INK = ["#2b2b2b", "#2f7d5b", "#8a5a3c", "#6b5b95", "#a14d6a", "#5f7a1f", "#4f6d7a"];
  // election page motion: each .iz-anim section plays once when it scrolls into view; numbers count up
  function izAnim() {
    const secs = document.querySelectorAll(".iz-anim"), still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || !("IntersectionObserver" in window)) { secs.forEach(el => el.classList.add("on")); return; }
    secs.forEach(el => el.querySelectorAll("[data-count]").forEach(x => { x.textContent = "0"; }));
    const go = el => { el.classList.add("on"); el.querySelectorAll("[data-count]").forEach((x, k) => { const end = +x.dataset.count, t0 = performance.now() + k * 70, dur = 1100;
      const step = t => { const p = Math.max(0, Math.min(1, (t - t0) / dur)); x.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }); };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { go(e.target); io.unobserve(e.target); } }), {threshold: .2});
    secs.forEach(el => io.observe(el));
  }
  // ---- izbori: vodič za birače (official links only) and silence mode
  // Election silence is switched by the clock, so it needs no deploy. The window is the one reported for earlier elections (48 h before polling
  // day at midnight, until polls close at 20:00); CONFIRM with RIK or a lawyer and change the two dates here if they differ.
  const IZ_SILENCE = {from: "2026-12-25T00:00:00+01:00", to: "2026-12-27T20:00:00+01:00"};
  const izSilent = () => { const t = Date.now(); return t >= Date.parse(IZ_SILENCE.from) && t <= Date.parse(IZ_SILENCE.to); };
  const RIK = "https://www.rik.parlament.gov.rs/";
  const IZ_LINKS = [
    ["Da li sam u biračkom spisku?", "Provera izvoda iz biračkog spiska", RIK + "tekst/9033/provera-izvoda-iz-birackog-spiska.php"],
    ["Gde glasam?", "Biračka mesta na stranici RIK-a", RIK + "biracka-mesta/"],
    ["Portal za birače", "Zvanični portal sa uputstvima", "https://biraci.parlament.gov.rs/"],
    ["O izborima za predsednika", "Pravila i postupak, na stranici RIK-a", RIK + "tekst/78/o-izborima-za-predsednika-republike.php"],
    ["Saopštenja RIK-a", "Odluke, rokovi i lista kandidata", RIK + "sekcija/34/saopstenja-za-javnost.php"]];
  const RIK_PROCLAIMED = new Set(["saicic", "dacic", "karic"]);   // proclaimed by RIK per Tanjug/N1/RSE reports; edit when the list changes
  const izLinks = () => `<div class="iz-gl">${IZ_LINKS.map(([h, t, u]) => `<a href="${u}" target="_blank" rel="noopener"><b>${h}</b><span>${t}</span></a>`).join("")}</div>`;
  function izGuide(C, compact) {
    const wdt = c => { const [, m, d] = (c.withdrawn || "").split("-"); return m ? ` ${+d}. ${+m}.` : ""; };
    const rows = C.map(c => `<li><div><b>${esc(c.name)}</b><span class="meta">${esc(c.nominator || "")}</span></div>
      <span class="iz-gs ${c.status === "withdrawn" ? "off" : ""}">${c.status === "withdrawn" ? "Povukao kandidaturu" + wdt(c) : RIK_PROCLAIMED.has(c.id) ? "Kandidatura proglašena" : "Najavljena kandidatura"}</span></li>`).join("");
    return `<section class="iz-guide${compact ? " iz-guide-c" : ""}" id="vodic"><div class="sec-head"><h2>Vodič za birače</h2><span class="meta">samo zvanični izvori</span></div>
      <p class="page-p">Datum i vreme glasanja, vaše biračko mesto i rokove proveravajte na zvaničnim stranicama Republičke izborne komisije (RIK). Mi ne objavljujemo uputstva o glasanju, nego vas vodimo do izvora.</p>
      ${izLinks()}
      ${rows && !compact ? `<h3 class="iz-gh3">Ko je u trci</h3><ul class="iz-gl2">${rows}</ul><p class="meta">Status prema izveštajima medija o odlukama RIK-a. Zvaničnu listu i redosled kandidata objavljuje RIK.</p>` : ""}
    </section>`;
  }
  const izSilentNote = () => `<section class="iz-silence" role="note"><h2>Izborna tišina</h2>
    <p>Dok traje izborna tišina ne prikazujemo kandidate, njihove izjave ni brojke o pominjanju. Vesti i dalje možete čitati na naslovnoj strani, a uputstva za glasanje su na zvaničnim stranicama RIK-a.</p>${izLinks()}</section>`;
  function izboriPage() {
    const E = D.election || {candidates: [], days: []}, C = E.candidates || [];
    const called = (E.election || {}).called || "2026-11-27";
    const days = (E.days || []).filter(d => d.d >= called);
    const camps = ["pro_government", "public", "mixed", "critical", "international"];
    const cl = k => ((D.camps || {})[k] || {}).label || k;
    const fmtD = k => { const [, m, d] = k.split("-"); return `${+d}. ${+m}.`; };
    const sum = (cand, camp, i) => days.reduce((n, d) => n + ((((d.c[cand] || {})[camp]) || [0, 0])[i]), 0);
    const tot = (cand, i = 1) => camps.reduce((n, k) => n + sum(cand, k, i), 0);
    const out_ = c => c.status === "withdrawn", run = C.filter(c => !out_(c));
    const grand = run.reduce((n, c) => n + tot(c.id), 0);
    const wdate = c => c.withdrawn ? fmtD(c.withdrawn) : "";
    // candidate colours follow list order, not parties; red, blue, purple, grey and teal stay reserved for outlet groups
    const INK = IZ_INK;
    const head = `${compactHeader()}<main class="wrap iz"><h1 class="page-h">Izbori 2026: ko o kome piše</h1>
      <p class="page-p">Predsednički izbori su 27. decembra 2026. Svakog dana brojimo koliko medija piše o kojem kandidatu, koje strane to rade i šta kandidati kažu. Bez anketa, bez prognoza i bez preporuka za koga glasati.</p>`;
    if (izSilent()) return head + izSilentNote() + `</main>${footer()}`;
    if (!C.length || !days.length) return head + izGuide(C) + `<p class="meta" style="margin:24px 0 60px">Merenje je tek počelo. Prvi podaci se pojavljuju posle prve cele dnevne serije.</p></main>${footer()}`;
    // 0. hero: countdown, the field of candidates and their status (list order, not ranked)
    const eDay = Date.parse("2026-12-27T00:00:00+01:00"), left = Math.ceil((eDay - Date.now()) / 864e5);
    const cd = left > 1 ? `<div class="izh-cd"><b>${left}</b><span>dana do<br>izbora</span></div>` : left === 1 ? `<div class="izh-cd"><b>1</b><span>dan do<br>izbora</span></div>` : `<div class="izh-cd izh-cd-done"><span>Izbori su<br>održani</span></div>`;
    const stat = c => out_(c) ? `Odustao ${wdate(c)}` : RIK_PROCLAIMED.has(c.id) ? "Proglašen" : "Najavljen";
    const hero = `<section class="izh"><div class="izh-in">
      <div class="izh-top"><span class="izh-k">Izbori 27. decembra</span>${cd}</div>
      <h1 class="izh-h">Ko o kome piše</h1>
      <p class="izh-p">Brojimo koliko svaki medij piše o kandidatima. Bez anketa, bez prognoza i bez preporuka za koga glasati.</p>
      <div class="izh-field" style="--n:${C.length}">${C.map((c, i) => `<div class="izh-c${out_(c) ? " off" : ""}" style="--c:${INK[i % 7]}"><img src="img/lica/${esc(c.id)}.webp?v=${ART_VER}" alt="" loading="lazy"><b>${esc(c.short)}</b><span>${stat(c)}</span></div>`).join("")}</div>
      <div class="izh-sum"><span><b data-count="${grand}">${grand}</b> članaka</span><span><b>${Object.keys(E.outlets || {}).length || "51"}</b> medija</span><span><b>${days.length}</b> dana</span></div>
      <p class="izh-note">Status prema izveštajima medija o odlukama RIK-a. Zvaničnu listu objavljuje RIK.</p>
    </div></section>`;
    // butterfly: the same candidate, seen from both sides (opposition-labelled outlets left, pro-government-labelled right)
    const bfMax = Math.max(1, ...C.map(c => Math.max(sum(c.id, "pro_government", 1), sum(c.id, "critical", 1))));
    const bfly = `<section class="iz-bf iz-anim" aria-label="Pominjanja po stranama"><div class="sec-head"><h2>Ista trka, dve strane</h2><span class="meta">članci o kandidatu, po grupi medija</span></div>
      <div class="iz-bf-h"><span style="color:var(--pg)">← ${esc(cl("pro_government"))}</span><span style="color:var(--cr)">${esc(cl("critical"))} →</span></div>
      ${C.map((c, i) => { const a = sum(c.id, "pro_government", 1), b = sum(c.id, "critical", 1), s = a + b;
        return `<div class="iz-bf-r${out_(c) ? " iz-out" : ""}" style="--d:${i * 120}ms">
        <div class="iz-bf-l"><em>${a}</em><span style="--w:${(a / bfMax * 100).toFixed(1)}%"></span></div>
        <div class="iz-bf-m"><img src="img/lica/${esc(c.id)}.webp?v=${ART_VER}" alt="" loading="lazy" style="--c:${INK[i % 7]}"><b>${esc(c.short)}</b>${s ? `<small>${Math.round(a / s * 100)} : ${Math.round(b / s * 100)}</small>` : ""}</div>
        <div class="iz-bf-rt"><span style="--w:${(b / bfMax * 100).toFixed(1)}%"></span><em>${b}</em></div></div>`; }).join("")}
      <p class="meta iz-how">Levo članci medija sa oznakom ${esc(cl("pro_government"))}, desno ${esc(cl("critical"))}. Broj ispod imena je odnos te dve strane u procentima. Javni servis i ostali mediji nisu u ovoj slici.</p></section>`;
    // 1. race for attention: one row per candidate, bar length relative to the leader, animated in
    const ranked = C.map((c, i) => ({c, i, n: tot(c.id)})).filter(x => !out_(x.c)).sort((a, b) => b.n - a.n), lead = Math.max(1, (ranked[0] || {n: 1}).n);
    const gone = C.filter(out_);
    const race = `<section class="iz-race iz-anim" aria-label="Udeo pominjanja"><div class="sec-head"><h2>Trka za pažnju</h2><span class="meta">udeo u svim pominjanjima kandidata, od ${fmtD(days[0].d)}</span></div>
      <div class="iz-rows">${ranked.map(({c, i, n}, r) => `<div class="iz-row" style="--c:${INK[i % 7]};--w:${Math.max(n ? 2 : 0, n / lead * 100).toFixed(1)}%;--d:${r * 140}ms">
        <img class="iz-av" src="img/lica/${esc(c.id)}.webp?v=${ART_VER}" alt="" loading="lazy">
        <div><div class="iz-rtop"><b>${esc(c.name)}</b><span><b class="iz-pct"><span data-count="${grand ? Math.round(n / grand * 100) : 0}">${grand ? Math.round(n / grand * 100) : 0}</span>%</b> <span class="meta"><span data-count="${n}">${n}</span> ${n === 1 ? "članak" : "članaka"}</span></span></div>
        <div class="iz-track"><span class="iz-fill"></span></div></div></div>`).join("")}</div>
      ${gone.length ? `<p class="meta iz-gone">Odustali iz trke: ${gone.map(c => `${esc(c.name)} (${wdate(c)}, ${tot(c.id)} ${tot(c.id) === 1 ? "članak" : "članaka"} do tada)`).join(", ")}. Ne ulaze u udeo.</p>` : ""}
      <p class="meta iz-cardlink">Kartica nedelje za deljenje: <a href="og/izbori-nedelja.png" target="_blank" rel="noopener">za Instagram i Threads</a> · <a href="og/izbori-nedelja-x.png" target="_blank" rel="noopener">za X i Facebook</a></p></section>`;
    // 2. one small column chart per candidate (own scale, so a single big spike does not flatten the others)
    const n = days.length, W = 200, H = 84, bw = W / n;
    const series = C.map(c => days.map(d => camps.reduce((a, k) => a + (((d.c[c.id] || {})[k] || [0, 0])[1]), 0)));
    const minis = C.map((c, ci) => { const v = series[ci], m = Math.max(1, ...v), pk = v.indexOf(m), total = v.reduce((a, b) => a + b, 0);
      const bars = v.map((a, i) => { const h = a ? Math.max(3, a / m * (H - 20)) : 0; return `<rect class="iz-col" style="--d:${ci * 90 + i * 55}ms" x="${(i * bw + 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${INK[ci % 7]}" opacity="${i === pk ? 1 : .45}"><title>${fmtD(days[i].d)}: ${a}</title></rect>${i === pk ? `<text class="iz-pk" style="--d:${ci * 90 + n * 55 + 200}ms" x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - h - 5).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#121212">${a}</text>` : ""}`; }).join("");
      return `<div class="iz-mini${out_(c) ? " iz-out" : ""}"><h3><i style="background:${INK[ci % 7]}"></i>${esc(c.short)}${out_(c) ? ` <span class="meta">odustao ${wdate(c)}</span>` : ""}</h3>
        <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(c.name)}: članaka po danima, najviše ${m} dana ${fmtD(days[pk].d)}"><line x1="0" x2="${W}" y1="${H - .5}" y2="${H - .5}" stroke="#d9dce1"/>${bars}</svg>
        <p class="meta">najviše <b>${m}</b> (${fmtD(days[pk].d)}), ukupno ${total}</p></div>`; }).join("");
    const trend = `<section class="iz-anim"><div class="sec-head"><h2>Dan za danom</h2><span class="meta">${fmtD(days[0].d)} – ${fmtD(days[n - 1].d)}</span></div>
      <p class="meta iz-how">Svaki stubić je jedan dan. Visina je broj članaka koji taj dan pominju kandidata. Skala je posebna za svakog kandidata, pa se vidi kada je ko bio u vestima; za poređenje među kandidatima gledajte traku iznad.</p>
      <div class="iz-minis">${minis}</div></section>`;
    // 3. candidate cards with the newest headline from each side
    const recent = E.recent || [];
    const side = (cand, camp) => { const seen = new Set(); return recent.filter(r => r.c.includes(cand) && camp === (src(r.s).camp) && !seen.has(fold(r.t)) && seen.add(fold(r.t))).slice(0, 2)
      .map(r => `<a class="iz-hl" ${out(r.u, r.s)}><span class="iz-src">${logo(r.s, 20)}<span class="meta">${esc(src(r.s).name)}</span></span><div>${esc(r.t)}</div></a>`).join("") || `<p class="meta">Nema naslova u ovom periodu.</p>`; };
    const bar = cand => `<div class="iz-bar" role="img" aria-label="Podela po grupama medija">${camps.map(k => { const v = sum(cand, k, 1); return v ? `<span style="flex:${v};background:${VAR[k]}" title="${esc(cl(k))}: ${v}"></span>` : ""; }).join("")}</div>`;
    const cards = C.map((c, ci) => { const v = tot(c.id), vt = tot(c.id, 0);
      return `<article class="iz-card${out_(c) ? " iz-out" : ""}">${out_(c) ? `<div class="iz-out-b">Odustao ${wdate(c)}</div>` : ""}<img class="iz-face" src="img/lica/${esc(c.id)}.webp?v=${ART_VER}" alt="" loading="lazy" width="1200" height="800"><h3><i style="background:${INK[ci % 7]}"></i>${esc(c.name)}</h3><p class="meta">${esc(c.nominator || "")}</p>
        <div class="iz-n"><b>${v}</b> ${v === 1 ? "članak" : "članaka"} <span class="meta">(${vt} u naslovu)</span></div>
        ${bar(c.id)}<ul class="iz-leg">${camps.filter(k => sum(c.id, k, 1)).map(k => `<li><i style="background:${VAR[k]}"></i>${esc(cl(k))} <b>${sum(c.id, k, 1)}</b></li>`).join("")}</ul>
        <div class="iz-two"><div><h4 style="color:var(--pg)">${esc(cl("pro_government"))}</h4>${side(c.id, "pro_government")}</div><div><h4 style="color:var(--cr)">${esc(cl("critical"))}</h4>${side(c.id, "critical")}</div></div></article>`; }).join("");
    // 4. heatmap: who writes about whom
    const O = E.outlets || {}, order = Object.keys(O).filter(s => src(s) && src(s).name).map(s => [s, C.reduce((a, c) => a + (O[s][c.id] || 0), 0)]).filter(r => r[1]).sort((a, b) => camps.indexOf(src(a[0]).camp) - camps.indexOf(src(b[0]).camp) || b[1] - a[1]).slice(0, 30);
    const cellMax = Math.max(1, ...order.flatMap(([s]) => C.map(c => O[s][c.id] || 0)));
    const groups = camps.map(k => [k, order.filter(([sid]) => src(sid).camp === k)]).filter(g => g[1].length);
    let row = 0;
    const dot = (v, ci) => v ? `<div class="iz-bc"><span class="iz-dot" style="--c:${INK[ci % 7]};--s:${(8 + 30 * Math.sqrt(v / cellMax)).toFixed(0)}px;--d:${Math.min(row, 24) * 35 + ci * 60}ms"></span><em>${v}</em></div>` : `<div class="iz-bc iz-0"></div>`;
    const heat = order.length ? `<section class="iz-anim"><details class="iz-more"${window.innerWidth > 700 ? " open" : ""}><summary class="sec-head"><h2>Medij po medij</h2><span class="meta">članaka po mediju, od ${fmtD(days[0].d)}</span></summary>
      <p class="meta iz-how">Veći krug znači više članaka tog medija o kandidatu. Mediji su složeni po grupama, kao na ostatku sajta.</p>
      <div class="iz-mx" style="--cols:${C.length}"><div></div>${C.map((c, ci) => `<div class="iz-mh"><img src="img/lica/${esc(c.id)}.webp?v=${ART_VER}" alt="" loading="lazy" style="--c:${INK[ci % 7]}"><span>${esc(c.short)}</span></div>`).join("")}
      ${groups.map(([k, rows]) => `<div class="iz-gh" style="--g:${VAR[k]}">${esc(cl(k))}</div>${rows.map(([sid]) => { row++; return `<div class="iz-mr">${esc(src(sid).name)}</div>${C.map((c, ci) => dot(O[sid][c.id] || 0, ci)).join("")}`; }).join("")}`).join("")}</div></details></section>` : "";
    // 5. quotes
    const shortFold = C.map(c => [c.id, fold(toLat(c.short))]);
    const qs = D.stories.flatMap(storyQuotes).filter(q => { const w = fold(toLat(q.who)); return shortFold.some(([, f]) => w.includes(f)); }).sort((a, b) => b.n - a.n).slice(0, 6);
    const quotesSec = qs.length ? `<section><div class="sec-head"><h2>Šta kandidati kažu</h2><span class="meta">izjave koje je preneo najmanje jedan medij sa obe strane ili više njih</span></div><div class="q-grid">${qs.map(q => qCard(q, true)).join("")}</div></section>` : "";
    // 6. blind spots
    const bsAll = (D.stories || []).filter(s => s.blindspot && (s.cand || []).length).sort((a, b) => b.sources - a.sources).slice(0, 8);
    const nm = id => (C.find(c => c.id === id) || {}).short || id;
    const bs = bsAll.length ? `<section><div class="sec-head"><h2>Prećutano o kandidatima</h2><span class="meta">vesti o kandidatu koje je prenela samo jedna strana</span></div>
      <div class="iz-bs">${bsAll.map(s => `<a href="${link(s)}"><span class="meta">${esc(s.cand.map(nm).join(", "))} · ${s.blindspot === "pro_government" ? "opozicioni mediji nisu preneli" : "provladini mediji nisu preneli"}</span><div class="hl">${esc(s.headline)}</div></a>`).join("")}</div></section>` : "";
    return `${compactHeader()}${hero}<main class="wrap iz">` + race + bfly + `<div class="sec-head"><h2>Kako pišu dve strane</h2><span class="meta">najnoviji naslovi o svakom kandidatu</span></div><p class="meta iz-swipe">Prevucite za sledećeg kandidata →</p><div class="iz-grid">${cards}</div>` + trend + heat + quotesSec + bs + izGuide(C, true) + `
      <p class="meta iz-note">Brojimo članke iz medija koje pratimo koji pominju kandidata u naslovu ili uvodu, sa svim padežima i na oba pisma. Nije svako pominjanje vest o kandidatu, pa brojke pokazuju pažnju, a ne ton. Prikazujemo samo naslove i izjave sa vezom ka medijima. Na listi su samo javno najavljeni kandidati; službenu listu objavljuje RIK. Grupe medija su iste kao na ostatku sajta, <a href="metodologija/">kako ih određujemo</a>.</p></main>${footer()}`;
  }

  // ---- reči koje biraju
  const CYRL = {"а":"a","б":"b","в":"v","г":"g","д":"d","ђ":"đ","е":"e","ж":"ž","з":"z","и":"i","ј":"j","к":"k","л":"l","љ":"lj","м":"m","н":"n","њ":"nj","о":"o","п":"p","р":"r","с":"s","т":"t","ћ":"ć","у":"u","ф":"f","х":"h","ц":"c","ч":"č","џ":"dž","ш":"š"};
  const STOPW = new Set(("ali ili koji koja koje kojeg kojem kojih ovo ova ovaj taj nije nisu nece hoce biti bio bila bilo bili bice samo sve svi svih vise manje kada gde kako zasto prema izmedju preko ispred tokom zbog radi protiv godine godina danas juce sutra ovde tamo video foto vesti srbija srbije srbiji srbiju evra dinara miliona milion milijardi hitno uzivo oglasio oglasila rekao rekla kaze izjavio izjavila naveo navela posle pred kroz nakon ovog ovde njegov njena njihov jedan jedna jedno dana dok sada ipak jos vec evo ovim znaci poznato reci beograd beogradu novi nova novu nove novog novom novim ponovo dve dva tri prvi prva prvo ima imaju sada sad zato posto takodje jer").split(" "));
  const toLat = t => [...String(t).toLowerCase()].map(ch => CYRL[ch] ?? ch).join("");
  const stemOf = w => fold(w).slice(0, 6);
  const wordsOf = title => { const seen = new Map(); toLat(title).split(/[^a-z0-9čćšžđ]+/u).forEach(w => { const k = fold(w); if (k.length < 4 || STOPW.has(k) || /^\d+$/.test(k)) return; const st = stemOf(w); if (!seen.has(st)) seen.set(st, w); }); return seen; };
  function storyWords(s) {
    const by = {pro_government: [], critical: []};
    s.items.forEach(i => { const c = src(i.source).camp; if (by[c]) by[c].push(i); });
    if (by.pro_government.length < 2 || by.critical.length < 2) return null;
    const tally = list => { const m = new Map(); list.forEach(i => wordsOf(i.title).forEach((w, st) => { const e = m.get(st) || {n: 0, forms: {}, items: []}; e.n++; e.forms[w] = (e.forms[w] || 0) + 1; e.items.push(i); m.set(st, e); })); return m; };
    const P = tally(by.pro_government), C = tally(by.critical), np = by.pro_government.length, nc = by.critical.length;
    const pick = (A, B, na, nb) => [...A].filter(([st, e]) => e.n >= 2 && e.n / na - ((B.get(st) || {n: 0}).n / nb) >= 0.5)
      .sort((a, b) => b[1].n / na - a[1].n / na).slice(0, 4).map(([st, e]) => ({st, word: Object.entries(e.forms).sort((a, b) => b[1] - a[1])[0][0], n: e.n, of: na, items: e.items}));
    return {pg: pick(P, C, np, nc), cr: pick(C, P, nc, np), pgItems: by.pro_government, crItems: by.critical};
  }
  const markWord = (title, st) => esc(title).replace(/[\p{L}\d]+/gu, w => stemOf(toLat(w)) === st ? `<b class="w-hit">${w}</b>` : w);
  function wordsPage() {
    const W = D.words;
    const exq = (x, k) => `<div class="w-q" style="border-left-color:${VAR[k]}">„${esc(x.t)}“ <span class="meta">${esc(src(x.s).name)}</span></div>`;
    const list = (rows, camp, other) => rows && rows.length ? rows.slice(0, 20).map(r => {
      const mine = camp === "pro_government" ? r.pg_per : r.cr_per, theirs = camp === "pro_government" ? r.cr_per : r.pg_per;
      const times = theirs ? (mine / theirs) : 0;
      return `<details class="w-row" data-f="${mine}"><summary><span class="w-word" style="color:${VAR[camp]}">${esc(r.w)}</span>
        <span class="meta">${times >= 1.5 ? `${times >= 10 ? Math.round(times) : times.toFixed(1).replace(".", ",")}× češće` : ""}${!theirs ? "samo ova strana" : ""}</span></summary>
        <div class="w-ex"><div class="meta" style="margin-bottom:6px">${String(mine).replace(".", ",")} na 1.000 naslova ove strane · ${String(theirs).replace(".", ",")} kod druge</div>
        ${(r.ex[camp] || []).map(x => exq(x, camp)).join("")}${(r.ex[other] || []).slice(0, 1).map(x => exq(x, other)).join("")}</div></details>`; }).join("")
      : `<p class="meta">Za sada nema dovoljno naslova.</p>`;
    return `${compactHeader()}<main class="wrap reci"><h1 class="page-h">Reči koje biraju</h1>
      <p class="page-p">Reči koje se u naslovima jedne strane pojavljuju mnogo češće nego u naslovima druge, u svim vestima iz poslednjih 14 dana. Kliknite na reč da vidite primere naslova. Za reči jedne priče pogledajte okvir „Reči koje biraju“ na stranici te vesti.</p>
      <div class="chips w-sort" role="group" aria-label="Redosled reči"><button type="button" class="chip on" data-sort="d" aria-pressed="true">Najveća razlika</button><button type="button" class="chip" data-sort="f" aria-pressed="false">Najčešće</button></div>
      <div class="w-cols"><section><h2 style="color:var(--pg)">Opozicija piše</h2>${list(W && W.pg, "pro_government", "critical")}</section>
      <section><h2 style="color:var(--cr)">Provladini pišu</h2>${list(W && W.cr, "critical", "pro_government")}</section></div>
      <p class="meta ton-note">Poredimo koliko često se svaka reč javlja u naslovima opozicionih i provladinih medija, uzimajući u obzir da opozicionih naslova ima više. Prikazujemo samo reči sa jasnom razlikom (statistička mera „log-odds“). Različiti oblici iste reči se spajaju, ćirilica se prebacuje u latinicu. Za promene kroz vreme pogledajte <a href="#/ton" style="text-decoration:underline">Kako se menja ton</a>.</p></main>${footer()}`;
  }
  // ---- citati
  const Q_BLOCK = new Set("video foto uzivo blog anketa ekskluzivno hit sok haos drama detalji pogledajte saznaje otkriva novo vesti hronika vreme uzbuna alarm horor jezivo tragedija nesreca najnovije oglasio oglasila stizu stigla upozorenje vazno hitno cena cene rezultati izbori raspored prognoza sport kviz test mapa pitanje odgovor bonus live update dan nedelja jutro vece projekat slucaj afera protest protesti kosovo rusija ukrajina litijum ekspo tema region svet analiza komentar intervju istrazivanje tragom foto-galerija".split(" "));
  const qClean = t => String(t).replace(/\s*[\(\[](video|foto|uživo|uzivo|anketa|galerija)[^\)\]]*[\)\]]\s*/gi, " ").replace(/\s+/g, " ").trim();
  function quoteOf(title) {
    const t = qClean(title), m = t.match(/^([^:„“"”]{2,48}?):\s+(.{12,})$/u);
    if (!m) return null;
    const who = m[1].trim(), words = who.split(/\s+/);
    if (words.length > 4 || /\d/.test(who)) return null;
    if (words.includes("i") || (D.topics || []).some(t => fold(t.name) === fold(who))) return null;
    if (!words.every(w => /^[A-ZČĆŠŽĐА-ЯЂЈЉЊЋЏ]/u.test(w) || /^(de|van|von|al|bin|i)$/.test(w))) return null;
    if (words.some(w => Q_BLOCK.has(fold(toLat(w))))) return null;
    let q = m[2].trim(); const inner = q.match(/[„"“]([^“”"]{12,})[“”"]/u); if (inner) q = inner[1];
    q = q.replace(/^[„"“]+|[“”"]+$/gu, "").trim();
    if (q.split(/\s+/).length < 4) return null;
    if (!/^[„"“A-ZČĆŠŽĐА-ЯЂЈЉЊЋЏ0-9]/u.test(m[2].trim())) return null;   // topic labels ("Litijum: meštani...") continue in lower case
    const last = fold(toLat(words[words.length - 1])).replace(/(a|u|om|e)$/, "");
    const display = words.map(w => w === w.toUpperCase() && w.length > 4 ? w[0] + w.slice(1).toLowerCase() : w).join(" ");
    return {key: last, who: display, q, toks: new Set(toLat(q).split(/[^a-z0-9čćšžđ]+/u).map(w => fold(w).slice(0, 5)).filter(w => w.length >= 4))};
  }
  const jacc = (a, b) => { let i = 0; a.forEach(x => b.has(x) && i++); return i / Math.max(1, Math.min(a.size, b.size)); };
  function storyQuotes(s) {
    const groups = [];
    s.items.forEach(it => { const q = quoteOf(it.title); if (!q) return;
      const g = groups.find(g => g.key === q.key && jacc(g.toks, q.toks) >= 0.5);
      if (g) { g.items.push(it); g.forms.push(q); q.toks.forEach(x => g.toks.add(x)); } else groups.push({key: q.key, toks: new Set(q.toks), items: [it], forms: [q], s}); });
    return groups.filter(g => g.items.length >= 2).map(g => {
      const c = {pro_government: 0, critical: 0, other: 0}; const seen = new Set();
      g.items.forEach(i => { if (seen.has(i.source)) return; seen.add(i.source); const k = src(i.source).camp; c[k in c ? k : "other"]++; });
      const best = g.forms.slice().sort((a, b) => a.q.length - b.q.length)[Math.floor((g.forms.length - 1) / 2)];
      const who = g.forms.map(f => f.who).sort((a, b) => b.length - a.length)[0];
      return {who, q: best.q, n: seen.size, c, s: g.s, items: g.items, first: g.items.slice().sort((a, b) => a.published.localeCompare(b.published))[0]};
    }).sort((a, b) => b.n - a.n);
  }

  // a speaker entry matches by full name first, then by surname (only for single-word keys), so two people with one surname can be told apart
  const speakerInfo = who => { const S = D.speakers || {}, f = t => fold(toLat(t)), full = f(who), last = f(who.split(" ").slice(-1)[0]);
    const keys = Object.keys(S).filter(k => !k.startsWith("_") && k !== "Primer");
    const k = keys.find(k => f(k) === full) || keys.find(k => !/\s/.test(k) && f(k) === last); return k ? S[k] : {}; };
  // which side usually carries a speaker's quotes: over all current quotes, the side with 60%+ of their coverage
  let _lean = null;
  const speakerLean = who => { if (!_lean) { _lean = {}; D.stories.flatMap(storyQuotes).forEach(q => { const k = fold(toLat(q.who.split(" ").slice(-1)[0])), o = _lean[k] = _lean[k] || {pg: 0, cr: 0}; o.pg += q.c.pro_government; o.cr += q.c.critical; }); }
    const o = _lean[fold(toLat(who.split(" ").slice(-1)[0]))]; if (!o || o.pg + o.cr < 4) return ""; const t = o.pg + o.cr; return o.pg / t >= 0.6 ? "pro_government" : o.cr / t >= 0.6 ? "critical" : ""; };
  const qCard = (x, withStory = true) => {
    const one = x.c.pro_government && !x.c.critical ? "pro_government" : x.c.critical && !x.c.pro_government ? "critical" : "";
    const lean = x.c.pro_government > x.c.critical ? "pro_government" : x.c.critical > x.c.pro_government ? "critical" : "";
    const info = speakerInfo(x.who), name = info.name || x.who;
    const ini = name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
    const sl = speakerLean(x.who);
    const ava = info.photo ? `<img class="q-ava" src="${esc(safe(info.photo))}" alt="" loading="lazy">` : `<span class="q-ava" style="background:var(--ink2)" aria-hidden="true">${esc(ini)}</span>`;
    const credit = info.photo && info.credit ? `<div class="q-credit">Foto: ${info.credit_url ? `<a href="${esc(safe(info.credit_url))}" target="_blank" rel="noopener">${esc(info.credit)}</a>` : esc(info.credit)}</div>` : "";
    const outlets = [...new Set(x.items.map(i => i.source))];
    const tot = x.c.pro_government + x.c.critical + x.c.other || 1;
    return `<article class="q-card2">
      <div class="q-head">${ava}<div><div class="q-name">${esc(lat(name))}</div>${info.role ? `<div class="q-role">${esc(info.role)}</div>` : ""}${credit}</div>${one ? `<span class="q-one" style="background:${VAR[one]}">Samo ${one === "pro_government" ? "opozicioni" : "provladini"}</span>` : ""}</div>
      <blockquote class="q-big"><span class="q-mark" style="color:var(--sig)" aria-hidden="true">“</span>„${esc(lat(x.q))}“</blockquote>
      <div class="q-foot"><span class="q-pill"><span class="q-stack">${outlets.slice(0, 5).map(id => `<span class="q-lg">${logo(id, 18)}</span>`).join("")}</span>${x.n} ${form(x.n, "medij")}</span>
        <span class="q-split" title="${x.c.pro_government} ${form(x.c.pro_government, "pro_government")}, ${x.c.critical} ${form(x.c.critical, "critical")}, ${x.c.other} ${form(x.c.other, "ostali")}"><i style="flex:${x.c.pro_government};background:var(--pg)"></i><i style="flex:${x.c.other};background:var(--mix)"></i><i style="flex:${x.c.critical};background:var(--cr)"></i></span>
        <span class="q-counts"><b style="color:var(--pg)">${x.c.pro_government}</b> opozicioni · <b style="color:var(--cr)">${x.c.critical}</b> provladini</span></div>
      ${withStory && jac(tokSet(x.q + " " + x.who), tokSet(x.s.headline)) < 0.45 ? `<a class="q-story" href="vest/${x.s.id}/">Iz priče: ${esc(x.s.headline)}</a>` : ""}</article>`; };
  function quotesPage(filter) {
    const all = D.stories.flatMap(storyQuotes).sort((a, b) => b.n - a.n);
    const isOne = (x, k) => x.c[k] >= 2 && !x.c[k === "pro_government" ? "critical" : "pro_government"];
    const list = filter === "rezimski" ? all.filter(x => isOne(x, "pro_government")) : filter === "kriticki" ? all.filter(x => isOne(x, "critical")) : all;
    const tab = (f, label, n) => `<a href="#/citati${f ? "/" + f : ""}" class="chip ${(filter || "") === f ? "on" : ""}">${label} <small>${n}</small></a>`;
    return `${compactHeader()}<main class="wrap citati"><h1 class="page-h">Citati</h1>
      <p class="page-p">Ko je šta rekao i ko je to preneo. Izjave iz naslova svih medija u poslednjih ${D.hours} sati, spojene kad više medija prenosi istu izjavu. Kad izjavu prenosi samo jedna strana, to je slepa tačka na nivou jedne rečenice.</p>
      <div class="chips" style="margin:18px 0 24px">${tab("", "Sve", all.length)}${tab("rezimski", "Prenose samo opozicioni", all.filter(x => isOne(x, "pro_government")).length)}${tab("kriticki", "Prenose samo provladini", all.filter(x => isOne(x, "critical")).length)}</div>
      <div class="q-grid">${list.slice(0, 60).map(x => qCard(x)).join("") || `<p class="meta">Nema citata za ovaj filter.</p>`}</div>
      <p class="meta ton-note">Citat prepoznajemo po obliku naslova „Ime: izjava“, a izjave istog govornika spajamo kad se reči dovoljno poklapaju. Prikazujemo izjave koje su preneli najmanje dva medija. Govornik može biti i institucija (na primer tužilaštvo ili Batut).</p></main>${footer()}`;
  }

  // ---- podkasti
  const PODLAB = k => LAB[k] || (k === "independent" ? "Nezavisni" : "");
  const PODCOL = k => VAR[k] || "var(--ink3)";
  const epAgo = d => { const h = (Date.now() - new Date(d)) / 36e5; return h < 24 ? `pre ${Math.max(1, Math.round(h))} h` : h < 24 * 7 ? `pre ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? "dan" : "dana"}` : new Date(d).toLocaleDateString("sr-Latn-RS", {day: "numeric", month: "numeric", year: "numeric"}); };
  const epCard = (e, compact = false) => { const P = D.podcasts, sh = P.shows.find(x => x.id === e.show) || {};
    const st = !compact && e.stories && e.stories.length ? D.stories.find(x => x.id === e.stories[0]) : null;
    return `<article class="ep${compact ? " ep-c" : ""}"><a class="ep-img" href="${esc(safe(e.url))}" target="_blank" rel="noopener">${e.img ? `<img src="${esc(safe(e.img))}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span class="ep-play" aria-hidden="true">▶</span></a>
      <div><div class="ep-show"><b>${esc(sh.name || "")}</b> · ${esc(sh.by || "")} <span class="ep-lab" style="background:${PODCOL(sh.camp)}">${PODLAB(sh.camp)}</span></div>
      <a class="ep-title" href="${esc(safe(e.url))}" target="_blank" rel="noopener">${esc(e.title)}</a>
      <div class="meta">${e.date ? epAgo(e.date) : ""}</div>${st ? `<a class="q-story" href="vest/${st.id}/">O temi: ${esc(st.headline)}</a>` : ""}</div></article>`; };
  function podcastsPage(show) {
    const P = D.podcasts || {shows: [], episodes: []};
    const eps = show ? P.episodes.filter(e => e.show === show) : P.episodes;
    const chip = (id, label) => `<a href="#/podkasti${id ? "/" + id : ""}" class="chip ${(show || "") === id ? "on" : ""}">${label}</a>`;
    return `${compactHeader()}<main class="wrap pods"><h1 class="page-h">Podkasti i emisije</h1>
      <p class="page-p">Najnovije epizode razgovornih emisija i podkasta o politici i društvu. Uz svaku emisiju piše kojoj strani pripada medij koji je pravi. Klikom se epizoda otvara na izvornoj platformi.</p>
      <div class="chips" style="margin:18px 0 24px">${chip("", "Sve")}${P.shows.map(sh => chip(sh.id, esc(sh.name))).join("")}</div>
      <div class="ep-grid">${eps.slice(0, 40).map(e => epCard(e)).join("") || `<p class="meta">Za sada nema novih epizoda.</p>`}</div>
      <p class="meta ton-note">Epizode preuzimamo iz javnih kanala emisija (YouTube, RSS, Apple Podcasts). Sadržaj i prava pripadaju autorima.</p></main>${footer()}`;
  }

  // ---- za medije
  const CONTACT_EMAIL = "info@obestrane.rs";   // public contact address (Za medije page)
  const contactLine = () => CONTACT_EMAIL ? `<a href="mailto:${CONTACT_EMAIL}" style="text-decoration:underline">${CONTACT_EMAIL}</a>` : `<b>(kontakt adresa uskoro)</b>`;
  function forPublishers() {
    const top = Object.entries(D.stories.reduce((m, st) => { if (st.image_source) m[st.image_source] = (m[st.image_source] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 12);
    return `${compactHeader()}<main class="wrap prose-page"><h1 class="page-h">Za medije</h1>
      <p class="page-p">Obe strane ne piše vesti. Povezujemo vaše tekstove sa tekstovima drugih medija o istom događaju i šaljemo čitaoce na vaš sajt. Ovde objašnjavamo šta tačno preuzimamo i kako da nas kontaktirate.</p>
      <section class="pp-grid">
        <div class="pp-card"><h2>Šta preuzimamo</h2><ul><li><b>Naslov</b> i <b>kratak uvod</b> (do 300 znakova) iz vašeg javnog RSS-a ili naslovne strane.</li><li><b>Link</b> na originalni tekst. Svaki naslov vodi na vaš sajt.</li><li><b>Naslovnu fotografiju</b> iz vašeg RSS-a ili oznake za deljenje (og:image), uz potpis „Fotografija: naziv medija“.</li><li>Ne preuzimamo ceo tekst i ne prikazujemo ga na našem sajtu.</li></ul></div>
        <div class="pp-card"><h2>Kako koristimo fotografije</h2><ul><li><b>Trenutno ne prikazujemo fotografije medija.</b> Uz priče koristimo sopstvene ilustracije. Ostatak ovog odeljka važi ako fotografije uključimo ponovo, uz dozvolu.</li><li>Fotografija se prikazuje samo uz priču u kojoj je i vaš tekst, sa vašim imenom.</li><li>Biramo samo oštre fotografije dovoljne veličine. Logotipi i grafike se odbacuju kad ih prepoznamo.</li><li>Fotografije se učitavaju sa vašeg servera; ne čuvamo kopije.</li></ul></div>
        <div class="pp-card"><h2>Uklanjanje ili izmena</h2><p>Ako ne želite da prikazujemo vaše fotografije ili tekstove, ili je oznaka vašeg medija pogrešna, pišite nam na ${contactLine()}. Fotografije uklanjamo u najkraćem roku, a oznake preispitujemo i odgovaramo sa obrazloženjem.</p></div>
        <div class="pp-card"><h2>Saradnja</h2><p>Rado ćemo koristiti fotografije uz vašu dozvolu, ispraviti RSS adresu ili dodati rubriku koju propuštamo. Mediji koje ne pratimo mogu da predlože uključivanje. Pišite na ${contactLine()}.</p></div>
      </section>
      ${top.length ? `<h2 class="h3" style="margin:36px 0 10px">Čije fotografije se trenutno najviše prikazuju</h2>
      <div class="pp-top">${top.map(([id, n]) => `<span class="bd-logo">${logo(id, 16)}${esc(src(id).name)} <b>${n}</b></span>`).join("")}</div>` : ""}
      <p class="meta ton-note">Oznake medija (opozicija, provladini, javni servis, između kategorija, međunarodni) objašnjene su na stranici <a href="metodologija/" style="text-decoration:underline">Metodologija</a>, a vlasništvo na stranici <a href="#/izvori" style="text-decoration:underline">Izvori</a>.</p></main>${footer()}`;
  }

  // ---- najrazličitije prenesena vest
  const tokSet = t => new Set(toLat(t).split(/[^a-z0-9čćšžđ]+/u).map(w => fold(w)).filter(w => w.length >= 4 && !STOPW.has(w)).map(w => w.slice(0, 6)));
  const jac = (a, b) => { let i = 0; a.forEach(x => b.has(x) && i++); return i / ((a.size + b.size - i) || 1); };
  function spinScore(st) {
    const pg = st.items.filter(i => camp(i.source) === "pro_government").map(i => tokSet(i.title)), cr = st.items.filter(i => camp(i.source) === "critical").map(i => tokSet(i.title));
    if (pg.length < 2 || cr.length < 2) return null;
    const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const within = [], across = [];
    [pg, cr].forEach(side => side.forEach((a, i) => side.slice(i + 1).forEach(b => within.push(jac(a, b)))));
    pg.forEach(a => cr.forEach(b => across.push(jac(a, b))));
    return {score: avg(within) - avg(across), within: avg(within), across: avg(across)};
  }
  const spunStories = () => D.stories.map(st => ({st, sp: spinScore(st)})).filter(x => x.sp && x.sp.score > 0.05).sort((a, b) => b.sp.score - a.sp.score);
  function spinCard(st, big = false) {
    const side = k => st.items.filter(i => camp(i.source) === k).slice(0, big ? 4 : 3);
    const w = storyWords(st) || {pg: [], cr: []};
    const hl = (t, arr) => { let h = esc(t), hits = 0; arr.forEach(x => { if (hits >= 3) return; h = h.replace(new RegExp(`(^|[^\\p{L}])(${x.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\p{L}]*)`, "iu"), (m, a, b) => (hits++, `${a}<b class="w-hit">${b}</b>`)); }); return h; };
    const col = (k, label, arr) => `<div class="sp-col"><div class="sp-lab" style="color:${VAR[k]}">${label}</div>${side(k).map(i => `<a class="w-q" style="border-left-color:${VAR[k]}" ${out(i.url, i.source)}>„${hl(i.title, arr)}“ <span class="meta">${esc(src(i.source).name)}</span></a>`).join("")}</div>`;
    return `<div class="sp-cols">${col("pro_government", "Opozicioni naslovi", w.pg)}${col("critical", "Provladini naslovi", w.cr)}</div>`;
  }
  // ---- tool cards on home: a small live preview of each tool's own data instead of an illustration
  // ---- data strip (home): four live numbers side by side, in the spirit of a newspaper data module
  function dataStrip(used = new Set()) {
    const S = D.stories.filter(st => Object.values(st.split || {}).reduce((a, b) => a + b, 0) >= 2);
    if (!S.length) return "";
    let both = 0, onlyP = 0, onlyC = 0;
    S.forEach(st => { const a = st.split.pro_government || 0, b = st.split.critical || 0; if (a && b) both++; else if (a) onlyP++; else if (b) onlyC++; });
    const pct = Math.round(both / S.length * 100), L = k => ((D.camps || {})[k] || {}).label || k;
    const w = n => (n / S.length * 100).toFixed(1) + "%";
    const c1 = `<div class="ds-col ds-cov"><h3>Prenele obe strane</h3>
      <div class="ds-big"><b>${pct}</b><span class="ds-pc">%</span><span class="ds-sub"><b>${both}</b> od ${S.length} vesti<br>poslednjih ${D.hours || 36} sati</span></div>
      <div class="ds-stack" role="img" aria-label="Obe strane ${both}, samo ${L("pro_government")} ${onlyP}, samo ${L("critical")} ${onlyC}"><i style="width:${w(both)}" class="ds-both"></i><i style="width:${w(onlyP)};background:var(--pg)"></i><i style="width:${w(onlyC)};background:var(--cr)"></i></div>
      <ul class="ds-leg"><li><i class="ds-both"></i>Obe strane <b>${both}</b></li><li><i style="background:var(--pg)"></i>Samo ${L("pro_government").toLowerCase()} <b>${onlyP}</b></li><li><i style="background:var(--cr)"></i>Samo ${L("critical").toLowerCase()} <b>${onlyC}</b></li></ul>
      <a class="ds-more" href="#/slepe-tacke">Slepe tačke${CHEV}</a></div>`;
    const list = spunStories(), top = list.find(x => !used.has(x.st.id)) || list[0];
    let c2 = "";
    if (top) { const st = top.st; used.add(st.id);
      const q = k => { const i = st.items.find(x => camp(x.source) === k); return i ? `<a class="ds-q" href="${link(st)}" style="--c:${VAR[k]}"><span>„${esc(tidy(i.title, 95))}“</span><small>${esc(src(i.source).name)}</small></a>` : ""; };
      c2 = `<div class="ds-col ds-gap"><h3>Najveća razlika danas</h3><p class="ds-k">Ista vest, naslovi se poklapaju samo <b>${Math.round(top.sp.across * 100)}%</b></p>${q("pro_government")}${q("critical")}
        <a class="ds-more" href="#/najrazlicitije">Svi primeri${CHEV}</a></div>`; }
    const today = new Date().toLocaleDateString("sv-SE", {timeZone: "Europe/Belgrade"}), days = ((D.tone || {}).days || []).filter(d => d.d < today && (d.c.pro_government || d.c.critical)).slice(-30);
    let c3 = "";
    if (days.length > 6) {
      const W = 260, H = 92, P = days.map(d => (d.c.pro_government || [0])[0]), C = days.map(d => (d.c.critical || [0])[0]);
      const mx = Math.max(...P, ...C) || 1, x = i => (i / (days.length - 1) * W).toFixed(1), y = v => (H - 4 - v / mx * (H - 10)).toFixed(1);
      const line = (a, k) => `<polyline points="${a.map((v, i) => x(i) + "," + y(v)).join(" ")}" fill="none" stroke="${VAR[k]}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(a.length - 1)}" cy="${y(a[a.length - 1])}" r="3.6" fill="${VAR[k]}"/>`;
      const area = a => `<polygon points="0,${H} ${a.map((v, i) => x(i) + "," + y(v)).join(" ")} ${W},${H}" fill="var(--pg)" opacity=".08"/>`;
      const dd = iso => { const [, m, d] = iso.split("-"); return `${+d}. ${+m}.`; };
      const sum = a => a.reduce((t, v) => t + v, 0), r = Math.round(sum(P) / Math.max(1, sum(C)) * 10) / 10;
      c3 = `<div class="ds-col ds-vol"><h3>Ko koliko piše</h3><p class="ds-k">Naslovi po danu, poslednjih ${days.length} dana. ${r >= 1 ? `Opozicioni mediji objave <b>${String(r).replace(".", ",")}</b> puta više naslova od provladinih.` : `Provladini mediji objave <b>${String(Math.round(10 / r) / 10).replace(".", ",")}</b> puta više naslova od opozicionih.`}</p>
        <svg class="ds-spark" viewBox="0 -4 ${W} ${H + 4}" preserveAspectRatio="none" role="img" aria-label="Broj naslova po danu za obe grupe medija">${area(P)}${line(P, "pro_government")}${line(C, "critical")}</svg>
        <div class="ds-ax"><span>${dd(days[0].d)}</span><span>${dd(days[days.length - 1].d)}</span></div>
        <ul class="ds-leg"><li><i style="background:var(--pg)"></i>${L("pro_government")} <b>${P[P.length - 1].toLocaleString("sr-RS")}</b> juče</li><li><i style="background:var(--cr)"></i>${L("critical")} <b>${C[C.length - 1].toLocaleString("sr-RS")}</b></li></ul></div>`;
    }
    const c4 = `<div class="ds-col ds-chk"><h3>Kako je druga strana prenela vašu vest?</h3><p class="ds-k">Nalepite link članka iz bilo kog srpskog medija.</p>${chkForm()}
      ${D.briefing ? `<a class="ds-more ds-brief" href="#/brifing">Jutarnji brifing, izdanje u ${clock(D.briefing.made)}${CHEV}</a>` : ""}</div>`;
    return `<section class="ds" aria-label="Danas u brojkama"><div class="ds-head"><h2>Kako danas izveštavaju obe strane</h2><p>${(D.sources || []).filter(x => !x.paused).length} medija · ${D.articles.toLocaleString("sr-RS")} članaka · ažurirano u ${clock(D.generated)}</p></div>
      <div class="ds-row">${c1}${c2}${c3}${c4}</div></section>`;
  }
  function tlBrief() {
    const list = ((D.briefing || {}).stories || []).slice(0, 3);
    const row = s => { const p = s.split.pro_government || 0, c = s.split.critical || 0, t = p + c;
      return `<li><span class="tlp-h">${esc(tidy(s.headline, 90))}</span><span class="tlp-bar" aria-hidden="true">${t ? `<i style="width:${p / t * 100}%;background:var(--pg)"></i><i style="width:${c / t * 100}%;background:var(--cr)"></i>` : ""}</span></li>`; };
    return `<div class="tlp tlp-brief"><ol>${list.map(row).join("")}</ol><p class="tlp-leg">Traka: koliko <b style="color:var(--pg)">opozicionih</b> i <b style="color:var(--cr)">provladinih</b> medija je prenelo vest</p></div>`;
  }
  function tlTone() {
    const T = D.tone || {terms: [], days: []}, iS = T.terms.findIndex(t => t[0] === "studenti"), iB = T.terms.findIndex(t => t[0] === "blokaderi");
    if (iS < 0 || iB < 0) return "";
    const days = T.days.slice(-7), share = k => { let s = 0, b = 0; days.forEach(d => { const r = d.c[k]; if (r) { s += r[iS + 1]; b += r[iB + 1]; } }); return s + b ? Math.round(b / (s + b) * 100) : 0; };
    const row = (k, lab) => { const v = share(k); return `<div class="tlp-t"><span class="tlp-l">${lab}</span><span class="tlp-track"><i style="width:${Math.max(v, 1)}%;background:${VAR[k]}"></i></span><b style="color:${VAR[k]}">${v}%</b></div>`; };
    return `<div class="tlp tlp-tone"><p class="tlp-q">Koliko puta u naslovima piše „blokaderi“ umesto „studenti“, poslednjih 7 dana</p>${row("pro_government", "Opozicija")}${row("critical", "Provladini")}</div>`;
  }
  function tlSpin(used = new Set()) {
    const list = spunStories(), top = list.find(x => !used.has(x.st.id)) || list[0];
    if (!top) return "";
    const first = k => top.st.items.find(i => camp(i.source) === k);
    const q = k => { const i = first(k); return i ? `<span class="tlp-qt" style="border-left-color:${VAR[k]}">„${esc(tidy(i.title, 80))}“<span class="tlp-src">${esc(src(i.source).name)}</span></span>` : ""; };
    return `<div class="tlp tlp-spin">${q("pro_government")}${q("critical")}</div>`;
  }
  function homeSpin(used = new Set()) {
    const list = spunStories(), top = list.find(x => !used.has(x.st.id)) || list[0]; if (!top) return "";
    const st = top.st; used.add(st.id);
    return `<section class="home-box" aria-label="Najrazličitije prenesena vest"><div class="hb-head"><h2>Ista vest, različiti naslovi</h2><a class="btn" href="#/najrazlicitije">Još primera</a></div>
      <div class="sp-box"><a class="sp-story" href="${link(st)}"><span class="kicker">${esc(st.section || "")} · ${st.sources} medija</span><span class="sp-h">${esc(st.headline)}</span></a>
      <p class="sp-note">Najrazličitije prenesena vest dana: naslovi jedne strane međusobno se poklapaju ${Math.round(top.sp.within * 100)}%, a sa naslovima druge strane samo ${Math.round(top.sp.across * 100)}%.</p>${spinCard(st, true)}</div></section>`;
  }
  function spinPage() {
    const list = spunStories().slice(0, 8);
    return `${compactHeader()}<main class="wrap spin-page"><h1 class="page-h">Ista vest, različiti naslovi</h1>
      <p class="page-p">Priče u kojima se naslovi opozicionih i provladinih medija najviše razlikuju, iako govore o istom događaju. Merimo koliko se reči u naslovima poklapaju unutar jedne strane, a koliko između strana. Istaknute su reči koje koristi samo jedna strana.</p>
      ${list.map(({st, sp}) => `<section class="sp-box" style="margin-top:22px"><a class="sp-story" href="${link(st)}"><span class="kicker">${esc(st.section || "")} · ${st.sources} medija · razlika ${Math.round(sp.score * 100)}</span><span class="sp-h">${esc(st.headline)}</span></a>${spinCard(st)}</section>`).join("") || `<p class="meta">Za sada nema priča koje su obe strane dovoljno pratile.</p>`}
      </main>${footer()}`;
  }

  // ---- profil priče (radar)
  const PAX = [["doseg", "Doseg", "koliko medija je prenosi"], ["brzina", "Brzina", "koliko brzo su se javili mediji"], ["svezina", "Svežina", "koliko je skoro stigao poslednji članak"], ["trajanje", "Trajanje", "koliko dugo se o njoj piše"], ["jednostranost", "Jednostranost", "koliko pretežno je prati jedna strana"]];
  function profile(st) {
    const t = st.items.map(i => new Date(i.published).getTime()).sort((a, b) => a - b), t0 = t[0], t1 = t[t.length - 1];
    const maxN = Math.max(...D.stories.slice(0, 60).map(x => x.sources), 10);
    const fast = st.items.filter(i => new Date(i.published).getTime() - t0 <= 2 * 36e5).length;
    const pg = st.split.pro_government || 0, cr = st.split.critical || 0;
    const ageH = (Date.now() - t1) / 36e5, spanH = (t1 - t0) / 36e5;
    const v = {doseg: Math.min(1, st.sources / maxN), brzina: st.items.length ? fast / st.items.length : 0, svezina: Math.max(0, 1 - ageH / 24),
      trajanje: Math.min(1, spanH / 30), jednostranost: pg + cr ? Math.abs(pg - cr) / (pg + cr) : 0};
    const txt = {doseg: `${st.sources} ${form(st.sources, "medij")}`, brzina: `${fast} od ${st.items.length} članaka u prva 2 sata`,
      svezina: ageH < 1 ? `poslednji članak pre ${Math.max(1, Math.round(ageH * 60))} min` : `poslednji članak pre ${Math.round(ageH)} h`,
      trajanje: spanH < 1 ? "manje od sat vremena" : `${Math.round(spanH)} h od prvog do poslednjeg članka`,
      jednostranost: pg + cr ? (pg === cr ? "obe strane podjednako" : `${Math.round(Math.max(pg, cr) / (pg + cr) * 100)}% ${pg > cr ? "opozicioni" : "provladini"}`) : "nijedna strana"};
    return {v, txt, tilt: pg > cr ? "pro_government" : cr > pg ? "critical" : ""};
  }
  function radar(p, size = 220, labels = true) {
    const c = size / 2, R = size / 2 - (labels ? 38 : 8), n = PAX.length, ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    const pt = (i, r) => [c + Math.cos(ang(i)) * r, c + Math.sin(ang(i)) * r];
    const ring = f => PAX.map((_, i) => pt(i, R * f).map(x => x.toFixed(1)).join(",")).join(" ");
    const shape = PAX.map(([k], i) => pt(i, R * Math.max(0.06, p.v[k])).map(x => x.toFixed(1)).join(",")).join(" ");
    const col = p.tilt ? VAR[p.tilt] : "var(--ink2)";
    const pad = labels ? 54 : 0;
    return `<svg viewBox="${-pad} 0 ${size + 2 * pad} ${size}" width="${size + 2 * pad}" height="${size}" style="max-width:100%;height:auto" role="img" aria-label="Profil priče: ${PAX.map(([k, l]) => `${l} ${Math.round(p.v[k] * 100)}%`).join(", ")}">
      ${[0.33, 0.66, 1].map(f => `<polygon points="${ring(f)}" fill="none" stroke="#dfe3e9"/>`).join("")}
      ${PAX.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#dfe3e9"/>`; }).join("")}
      <polygon points="${shape}" fill="${col}" fill-opacity=".18" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>
      ${labels ? PAX.map(([, l], i) => { const [x, y] = pt(i, R + 16); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${Math.abs(x - c) < 4 ? "middle" : x < c ? "end" : "start"}" font-size="11" font-weight="600" fill="#454549" font-family="Inter, sans-serif">${l}</text>`; }).join("") : ""}</svg>`;
  }
  function profileBox(st) {
    const p = profile(st);
    return `<div class="pf-box"><div class="pf-chart">${radar(p, 180)}</div><div class="pf-list"><div class="kicker" style="color:var(--ink2)">Profil priče</div>
      ${PAX.map(([k, l, d]) => `<div class="pf-row"><span class="pf-l">${l}</span><span class="pf-bar"><i style="width:${Math.round(p.v[k] * 100)}%;background:${p.tilt && k === "jednostranost" ? VAR[p.tilt] : "var(--ink)"}"></i></span><span class="pf-t">${esc(p.txt[k])}</span></div>`).join("")}
      <p class="meta" style="margin:8px 0 0">Dalje od centra znači više. Doseg se poredi sa najvećim pričama dana.</p></div></div>`;
  }
  function homeProfiles() {
    const top = D.stories.slice(0, 5); if (top.length < 3) return "";
    return `<section class="home-box" aria-label="Profil najvećih priča"><div class="hb-head"><h2>Kako se porede najveće priče</h2></div>
      <div class="pf-grid">${top.map(st => { const p = profile(st); const ks = PAX.slice().sort((a, b) => p.v[b[0]] - p.v[a[0]]);
        return `<a class="pf-card" href="${link(st)}">${radar(p, 150, false)}<div class="pf-h">${esc(st.headline)}</div><div class="meta">${st.sources} ${form(st.sources, "medij")} · ${st.items.length} članaka</div>
          <div class="pf-sw"><span>Najjače: <b>${ks[0][1]}</b></span><span>Najslabije: <b>${ks[ks.length - 1][1]}</b></span></div></a>`; }).join("")}</div>
      <p class="meta" style="margin-top:10px">${PAX.map(([, l, d]) => `<b>${l}</b>: ${d}`).join(" · ")}. Dalje od centra znači više; boja pokazuje stranu koja priču više prati.</p></section>`;
  }
  function briefingPage() {
    const B = D.briefing;
    if (!B) return `${header("brief")}<div class="wrap empty">Prvi brifing stiže sutra u 7 ujutru.</div>${footer()}`;
    const dateStr = new Date(B.day + "T12:00:00").toLocaleDateString("sr-Latn-RS", {weekday: "long", day: "numeric", month: "long"});
    const live = id => D.stories.some(s => s.id === id);
    const q = (i, cls) => i ? `<a class="${cls}" ${out(i.url, i.source)}><div class="quote" style="font-size:16px">„${esc(i.title)}“</div><div class="meta" style="margin-top:3px">${logo(i.source, 14)}${esc(src(i.source).name)}</div></a>` : "";
    const framing = s => [["pro_government", s.ai.provladini], ["critical", s.ai.kriticki]].filter(x => x[1] && s.split[x[0]]).map(([k, t]) =>
      `<div class="ai-side" style="border-left-color:${VAR[k]}"><h3 style="color:${VAR[k]}">${k === "pro_government" ? "Opozicija" : "Provladini"}</h3><p style="font-size:15.5px">${esc(t)}</p></div>`).join("");
    const full = id => D.stories.find(x => x.id === id) || {};
    const img = s => s.image || full(s.id).image || "";
    const credit = s => { const k = s.image_source || full(s.id).image_source; return k ? `<div class="brief-credit">Fotografija: ${esc(src(k).name)}</div>` : ""; };
    const pic = (s, ratio) => { const ph = photo(Object.assign({}, s, {image: img(s)}), ratio); return live(s.id) ? `<a href="vest/${s.id}/" tabindex="-1" aria-hidden="true">${ph}</a>` : ph; };
    const item = (s, n) => { const has = !!img(s), lead = n === 1 && has;
      return `<article class="brief-item${lead ? " lead" : has ? "" : " no-img"}">${lead ? `<div class="brief-lead-img">${pic(s, "16/9")}${credit(s)}</div>` : ""}<div class="no">${n}</div><div>
        ${kick([esc(s.section), s.sources + " " + form(s.sources, "medij"), s.blindspot ? EYE + bsLabel(s.blindspot) : ""].filter(Boolean).join(" · "), s.blindspot ? "amber" : "")}
        ${live(s.id) ? `<a href="vest/${s.id}/"><h2 class="hl">${esc(s.headline)}</h2></a>` : `<h2 class="hl">${esc(s.headline)}</h2>`}
        ${s.ai && s.ai.ukratko ? `<p style="margin:0 0 14px">${esc(s.ai.ukratko)}</p>` : s.summary ? `<p style="margin:0 0 14px;color:var(--ink2)">${esc(tidy(s.summary, 240))}</p>` : ""}
        ${s.ai && (s.ai.provladini || s.ai.kriticki) ? `<div class="ai-two" style="margin-bottom:14px">${framing(s)}</div>` : (s.pg || s.cr) ? `<div class="quotes2">${q(s.pg, "q-pg")}${q(s.cr, "q-cr")}</div>` : ""}
        ${bar(s, 6)}${cov(s)}</div>${has && !lead ? `<div class="bi-img">${pic(s, "3/2")}</div>` : ""}</article>`; };
    const list = B.stories || [], bs = B.blindspots || [];
    const mins = Math.max(3, Math.round((list.length + bs.length) * 0.6));
    const anyAi = list.some(s => s.ai);
    return `${header("brief")}<main class="col" style="max-width:820px">
      <div class="brief-head">${kick("Jutarnji brifing · " + esc(dateStr))}<h1>Obe strane u 5 minuta</h1>
        <p class="meta" style="font-size:14px;max-width:560px;margin:0 auto">${list.length} najvažnijih vesti iz poslednja 24 sata i kako ih je koja strana prenela. Izdanje se pravi jednom dnevno, u 7 ujutru. Čitanje: oko ${mins} minuta.</p></div>
      ${list.map((s, i) => item(s, i + 1)).join("")}
      ${bs.length ? `<div class="sec-head" style="border-top-color:var(--sig)"><h2 style="color:var(--amber);display:flex;align-items:center">${EYE}Prećutano</h2><span class="meta">objavila samo jedna strana</span></div>${bs.map((s, i) => item(s, list.length + i + 1)).join("")}` : ""}
      ${anyAi ? `<p class="ai-note" style="margin-top:20px">Sažetke i opise uokviravanja napisao je AI model na osnovu naslova i uvoda članaka. Mogu da sadrže greške. <a href="metodologija/">Kako radimo</a></p>` : ""}
      <div class="brief-end">To je sve za danas. Sledeće izdanje je sutra u 7.<br><a href="#/" class="sans" style="font-size:15px;font-style:normal;text-decoration:underline">Vesti tokom dana su na naslovnoj</a></div>
    </main>${footer()}`;
  }

  // ---------------------------------------------------------------- profil medija
  const CAMP_WHY = {pro_government: "Prema javnim analizama medijske scene, ovaj medij je tokom vladavine SNS-a uglavnom prenosio stavove te vlasti i retko je kritikovao.",
    critical: "Ovaj medij je tokom vladavine SNS-a bio na strani opozicije, a sada je okrenut aktuelnoj vlasti.",
    public: "Javni medijski servis, finansiran iz takse i budžeta. Ne računa se ni na jednu stranu.",
    mixed: "Ne pripada jasno nijednoj strani: uređivački je hibridan, poslovni ili specijalizovan.",
    international: "Međunarodni medij na srpskom jeziku. Prikazuje se, ali se ne računa ni na jednu stranu."};
  // a station on the camp scale: honest about being a category, not a measured score
  const SCALE = [["pro_government", "Opozicija"], ["public", "Javni servis"], ["mixed", "Između"], ["critical", "Provladini"]];
  function outletPage(id) {
    const s = D.sources.find(x => x.id === id);
    if (!s) return `${header("src")}<div class="wrap empty">Nepoznat medij. <a href="#/izvori" style="text-decoration:underline">Svi izvori</a></div>${footer()}`;
    const mine = D.stories.filter(x => x.items.some(i => i.source === id));
    const srcLink = u => u ? `<a class="mp-src" href="${esc(safe(u))}" target="_blank" rel="noopener">Izvor: ${esc(host(u))}</a>` : "";
    const date = iso => new Date(iso).toLocaleDateString("sr-Latn-RS", {day: "numeric", month: "long"});
    const C = VAR[s.camp] || "var(--mix)";
    // who else writes the same stories: all outlets in this outlet's stories, minus the outlet itself
    const co = sumSplit(mine); if (co.split[s.camp]) { co.split[s.camp] = Math.max(0, co.split[s.camp] - mine.length); co.sources = Object.values(co.split).reduce((a, b) => a + b, 0); }
    const bsPct = s.stories ? Math.round(100 * s.blind_loud / s.stories) : 0;
    const perDay = Math.round(s.a7 / 7);
    const scale = s.camp === "international"
      ? `<p class="mp-off">Međunarodni medij: prikazujemo ga, ali ga ne računamo ni na jednu stranu.</p>`
      : `<ol class="mp-scale" aria-label="Oznaka medija">${SCALE.map(([k, n]) => `<li class="${k === s.camp ? "on" : ""}" style="--k:${VAR[k]}"${k === s.camp ? ' aria-current="true"' : ""}><i></i><span>${n}</span></li>`).join("")}</ol>`;
    return `${header("src")}<main class="wide mp" style="--c:${C}">
      <nav class="mp-crumb" aria-label="Putanja"><a href="#/izvori">Izvori</a><span aria-hidden="true">/</span><span>${LAB[s.camp]}${s.group ? " · " + esc(s.group) : ""}</span></nav>
      <section class="mp-hero">
        <div class="mp-id">
          <div class="mp-logo">${logo(id, 64)}</div>
          <h1>${esc(s.name)}</h1>
          ${followBtn("o", id)}
          <a class="mp-home" href="${esc(safe(s.home))}" target="_blank" rel="noopener">${esc(host(s.home))} ↗</a>
        </div>
        <div class="mp-where">
          <h2>Gde ga svrstavamo</h2>
          ${scale}
          <p>${CAMP_WHY[s.camp] || ""} Oznaka je početna procena koju proveravamo. <a href="metodologija/">Kako svrstavamo medije</a></p>
          ${s.note ? `<p class="mp-note">${esc(s.note)}</p>` : ""}
        </div>
      </section>
      ${s.paused ? `<div class="bs-note mp-r"><b>Pauzirano.</b> ${esc(s.paused)}</div>` : ""}
      <section class="mp-stats" aria-label="Brojke">
        <div><b>${s.a36}</b><span>članaka u poslednjih ${D.hours} sati</span></div>
        <div><b>${s.a7}</b><span>članaka u 7 dana, oko ${perDay} dnevno</span></div>
        <div><b>${s.stories}</b><span>${form(s.stories, "prica")} koje je pratilo još bar jedan medij</span></div>
        <div class="mp-ring-t"><div class="mp-ring" style="--p:${bsPct}" role="img" aria-label="${bsPct}% priča su slepe tačke"><b>${bsPct}%</b></div><span><b class="mp-n">${s.blind_loud}</b> slepih tačaka: vest koju je druga strana prećutala, a ${esc(s.name)} objavio</span></div>
      </section>
      <div class="mp-two">
        <section class="mp-card mp-own"><h2>Ko je vlasnik</h2>
          ${s.owner ? `<p>${esc(s.owner)}</p>${srcLink(s.owner_src)}` : `<p class="mp-muted">Podatke o vlasništvu još nismo proverili. Ako imate pouzdan izvor, pišite na <a href="mailto:info@obestrane.rs">info@obestrane.rs</a>.</p>`}
          ${s.public_money ? `<div class="mp-money"><h3>Javni novac</h3><p>${esc(s.public_money)}</p>${srcLink(s.public_money_src)}</div>` : ""}
        </section>
        <section class="mp-card mp-co"><h2>S kim deli vesti</h2>
          ${co.sources ? `<p class="mp-muted">Kad ${esc(s.name)} piše o priči, iste vesti objavljuju i ovi mediji (${co.sources} objava u ${mine.length} ${form(mine.length, "prica")}):</p>
            <div class="mp-bar">${ORDER.filter(k => co.split[k]).map(k => `<i style="flex:${co.split[k]};background:${VAR[k]}" title="${LAB[k]}: ${co.split[k]}"></i>`).join("")}</div>
            <ul class="mp-leg">${ORDER.filter(k => co.split[k]).map(k => `<li>${dot(k)}${LAB[k]}<b>${share(co, k)}%</b></li>`).join("")}</ul>` : `<p class="mp-muted">Nema zajedničkih priča u poslednjih ${D.hours} sati.</p>`}
          ${s.sections.length ? `<h3>Najčešće piše o</h3><div class="chips">${s.sections.map(n => `<a class="chip" href="#/rubrika/${encodeURIComponent(n)}">${esc(n)}</a>`).join("")}</div>` : ""}
        </section>
      </div>
      ${mine.length ? `<div class="sec-head"><h2>Priče u kojima se pojavljuje</h2><span class="meta">${mine.length}</span></div><div class="grid3">${mine.slice(0, 12).map(x => listItem(x, true)).join("")}</div>` : ""}
      ${s.recent.length ? `<div class="sec-head"><h2>Najnoviji članci</h2><span class="meta">poslednjih 7 dana</span></div><div class="mp-card mp-recent">${s.recent.map(r => `<a ${out(r.url, id)}><time>${date(r.published)}<br>${clock(r.published)}</time><span>${esc(r.title)}</span></a>`).join("")}</div>` : ""}
    </main>${footer()}`;
  }

  // ---------------------------------------------------------------- teme
  function topicPage(slug) {
    const t = (D.topics || []).find(x => x.slug === slug);
    const list = D.stories.filter(s => (s.topics || []).includes(slug));
    if (!t || !list.length) return `${header("topic")}<div class="wrap empty">Trenutno nema vesti na ovu temu. <a href="#/" style="text-decoration:underline">Nazad na naslovnu</a></div>${footer()}`;
    const agg = sumSplit(list), bs = list.filter(s => s.blindspot).length;
    const p = agg.split.pro_government || 0, c = agg.split.critical || 0;
    const who = p && c ? (Math.abs(p - c) <= Math.max(1, (p + c) * .1) ? "Obe strane podjednako prate ovu temu" : p > c ? "Ovu temu više prate opozicioni mediji" : "Ovu temu više prate provladini mediji") : "Ovu temu prati samo jedna strana";
    const bsWord = bs === 1 ? "slepa tačka" : bs < 5 ? "slepe tačke" : "slepih tačaka";
    return `${header("topic")}<main class="wrap">
      <div style="padding-top:22px">${kick("Tema")}</div><h1 class="page-h" style="margin-top:0">${esc(t.name)}</h1><div style="margin:-4px 0 12px">${followBtn("t", slug)}</div>
      <p class="page-p">${list.length} ${form(list.length, "prica")} u poslednjih ${D.hours} sati. ${who}: ${p} ${form(p, "pro_government")} i ${c} ${form(c, "critical")} ${form(c || p, "medij")}${bs ? `, uz ${bs} ${bsWord}` : ""}.</p>
      <div style="max-width:720px">${bar(agg, 12)}<div class="cov"><span class="pg"><b>${share(agg, "pro_government")}%</b> opozicioni</span><span>${agg.sources} objava</span><span class="cr"><b>${share(agg, "critical")}%</b> provladini</span></div></div>
      <div class="strip" style="margin-top:30px">${list.slice(0, 4).map(stripCard).join("")}</div>
      ${list.length > 4 ? `<div class="grid3" style="margin-top:28px">${list.slice(4).map(s => listItem(s, true)).join("")}</div>` : ""}
    </main>${footer()}`;
  }

  // ---------------------------------------------------------------- moja medijska ishrana
  function dietPage() {
    const d = diet(), cut = Date.now() - 30 * 864e5;
    const reads = d.reads.filter(r => r.t > cut), views = d.views.filter(r => r.t > cut);
    const split = {}; reads.forEach(r => split[r.c] = (split[r.c] || 0) + 1);
    const o = {split, sources: reads.length};
    const top = Object.entries(reads.reduce((m, r) => (m[r.s] = (m[r.s] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const p = share(o, "pro_government"), c = share(o, "critical");
    const lean = Math.abs(p - c) <= 15 ? "Čitate obe strane približno podjednako." : p > c ? "Više čitate opozicione medije." : "Više čitate provladine medije.";
    const weak = p > c ? "critical" : "pro_government";
    const sugg = D.stories.filter(s => (s.split[weak] || 0) >= 1).slice(0, 6);
    const bsViews = new Set(views.filter(v => v.bs).map(v => v.id)).size;
    const n = reads.length, word = n % 10 === 1 && n % 100 !== 11 ? "otvorenog članka" : "otvorenih članaka";
    const body = !n ? `<div class="box"><h2>Još nema podataka</h2><p>Kada otvorite članke iz priča (naslove koji vode na izvorne medije), ovde ćete videti sa koje strane najviše čitate.</p><a class="btn dark" href="#/">Na naslovnu</a></div>` : `
      <div class="box"><h2>Šta čitate</h2><p style="font-size:20px">${lean} Od ${n} ${word}, ${p}% je iz opozicionih, a ${c}% iz provladinih medija.</p>${bar(o, 14)}
        <div style="margin-top:12px">${ORDER.filter(k => split[k]).map(k => `<div class="src-row"><span>${dot(k)}${LAB[k]}</span><b>${split[k]}</b></div>`).join("")}</div></div>
      <div class="two" style="gap:24px">
        <section style="flex:1 1 360px;min-width:0"><div class="box"><h2>Najčešći izvori</h2>${top.map(([sid, k]) => `<div class="src-row"><a href="#/izvor/${encodeURIComponent(sid)}">${logo(sid, 18)}${esc(src(sid).name)}</a><span class="count">${k}</span></div>`).join("")}</div></section>
        <section style="flex:1 1 360px;min-width:0"><div class="box"><h2>Slepe tačke</h2><p>Otvorili ste ${bsViews} ${bsViews === 1 ? "priču koja je slepa tačka" : "priča koje su slepe tačke"}.</p><a class="src-link" href="#/slepe-tacke">Šta je koja strana prećutala →</a></div></section>
      </div>
      ${sugg.length ? `<div class="sec-head"><h2>Proširite vidike</h2><span class="meta">kako su iste priče preneli ${weak === "critical" ? "provladini" : "opozicioni"} mediji</span></div><div class="grid3">${sugg.map(s => {
        const i = s.items.find(x => camp(x.source) === weak);
        return `<div class="li"><a href="${link(s)}"><div class="hl">${esc(s.headline)}</div></a>${i ? `<a ${out(i.url, i.source)} class="meta" style="display:block;margin-top:6px">${logo(i.source, 14)}${esc(src(i.source).name)}: „${esc(tidy(i.title, 90))}“ ↗</a>` : ""}</div>`;
      }).join("")}</div>` : ""}
      <p style="margin-top:28px"><button class="btn" id="diet-clear" type="button">Obriši moje podatke</button></p>`;
    return `${header("diet")}<main class="wide"><h1 class="page-h">Moja medijska ishrana</h1>
      <p class="page-p">Koje medije čitate preko Obe strane u poslednjih 30 dana. Podaci se čuvaju samo u ovom pregledaču i nigde se ne šalju.</p>${body}</main>${footer()}`;
  }

  // ---- share row on a story: official brand glyphs from Simple Icons (CC0), the rest drawn here
  const GLYPH = {
    facebook: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
    x: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
    reddit: "M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z",
    viber: "M11.4 0C9.473.028 5.333.344 3.02 2.467 1.302 4.187.696 6.7.633 9.817.57 12.933.488 18.776 6.12 20.36h.003l-.004 2.416s-.037.977.61 1.177c.777.242 1.234-.5 1.98-1.302.407-.44.972-1.084 1.397-1.58 3.85.326 6.812-.416 7.15-.525.776-.252 5.176-.816 5.892-6.657.74-6.02-.36-9.83-2.34-11.546-.596-.55-3.006-2.3-8.375-2.323 0 0-.395-.025-1.037-.017zm.058 1.693c.545-.004.88.017.88.017 4.542.02 6.717 1.388 7.222 1.846 1.675 1.435 2.53 4.868 1.906 9.897v.002c-.604 4.878-4.174 5.184-4.832 5.395-.28.09-2.882.737-6.153.524 0 0-2.436 2.94-3.197 3.704-.12.12-.26.167-.352.144-.13-.033-.166-.188-.165-.414l.02-4.018c-4.762-1.32-4.485-6.292-4.43-8.895.054-2.604.543-4.738 1.996-6.173 1.96-1.773 5.474-2.018 7.11-2.03zm.38 2.602c-.167 0-.303.135-.304.302 0 .167.133.303.3.305 1.624.01 2.946.537 4.028 1.592 1.073 1.046 1.62 2.468 1.633 4.334.002.167.14.3.307.3.166-.002.3-.138.3-.304-.014-1.984-.618-3.596-1.816-4.764-1.19-1.16-2.692-1.753-4.447-1.765zm-3.96.695c-.19-.032-.4.005-.616.117l-.01.002c-.43.247-.816.562-1.146.932-.002.004-.006.004-.008.008-.267.323-.42.638-.46.948-.008.046-.01.093-.007.14 0 .136.022.27.065.4l.013.01c.135.48.473 1.276 1.205 2.604.42.768.903 1.5 1.446 2.186.27.344.56.673.87.984l.132.132c.31.308.64.6.984.87.686.543 1.418 1.027 2.186 1.447 1.328.733 2.126 1.07 2.604 1.206l.01.014c.13.042.265.064.402.063.046.002.092 0 .138-.008.31-.036.627-.19.948-.46.004 0 .003-.002.008-.005.37-.33.683-.72.93-1.148l.003-.01c.225-.432.15-.842-.18-1.12-.004 0-.698-.58-1.037-.83-.36-.255-.73-.492-1.113-.71-.51-.285-1.032-.106-1.248.174l-.447.564c-.23.283-.657.246-.657.246-3.12-.796-3.955-3.955-3.955-3.955s-.037-.426.248-.656l.563-.448c.277-.215.456-.737.17-1.248-.217-.383-.454-.756-.71-1.115-.25-.34-.826-1.033-.83-1.035-.137-.165-.31-.265-.502-.297zm4.49.88c-.158.002-.29.124-.3.282-.01.167.115.312.282.324 1.16.085 2.017.466 2.645 1.15.63.688.93 1.524.906 2.57-.002.168.13.306.3.31.166.003.305-.13.31-.297.025-1.175-.334-2.193-1.067-2.994-.74-.81-1.777-1.253-3.05-1.346h-.024zm.463 1.63c-.16.002-.29.127-.3.287-.008.167.12.31.288.32.523.028.875.175 1.113.422.24.245.388.62.416 1.164.01.167.15.295.318.287.167-.008.295-.15.287-.317-.03-.644-.215-1.178-.58-1.557-.367-.378-.893-.574-1.52-.607h-.018z",
    whatsapp: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
  };
  const sIcon = k => k === "linkedin" ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><text x="12" y="18" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="21" letter-spacing="-.5" fill="currentColor">in</text></svg>'
    : k === "mail" ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>'
    : `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="${GLYPH[k]}"/></svg>`;
  const SAVED = "obe-strane-sacuvano";
  const saved = () => { try { const a = JSON.parse(localStorage.getItem(SAVED) || "[]"); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  const putSaved = a => { try { localStorage.setItem(SAVED, JSON.stringify(a.slice(0, 200))); } catch (_) {} };
  function shareRow(s) {
    const u = encodeURIComponent(new URL(`vest/${s.id}/`, document.baseURI).href), t = encodeURIComponent(lat(s.headline));
    const nets = [["Facebook", "facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`], ["X", "x", `https://x.com/intent/post?url=${u}&text=${t}`],
      ["LinkedIn", "linkedin", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`], ["Reddit", "reddit", `https://www.reddit.com/submit?url=${u}&title=${t}`],
      ["Viber", "viber", `viber://forward?text=${t}%20${u}`], ["WhatsApp", "whatsapp", `https://wa.me/?text=${t}%20${u}`], ["E-pošta", "mail", `mailto:?subject=${t}&body=${u}`]];
    const on = saved().some(x => x.id === s.id);
    return `<div class="shr" role="group" aria-label="Podeli vest">${nets.map(([n, k, h]) => `<a class="shr-i" href="${h}" ${h.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""} title="Podeli: ${n}" aria-label="Podeli: ${n}">${sIcon(k)}</a>`).join("")}<span class="shr-sep" aria-hidden="true"></span>
      <button class="shr-t" id="copy" type="button" title="Kopiraj link" aria-label="Kopiraj link"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/></svg></button>
      <button class="shr-t" id="save" type="button" aria-pressed="${on}" title="${on ? "Ukloni iz sačuvanih" : "Sačuvaj vest"}" aria-label="Sačuvaj vest"><svg viewBox="0 0 24 24" width="22" height="22" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></button>
      <span class="shr-msg" id="shr-msg" role="status" aria-live="polite"></span></div>`;
  }
  // ---- "Moje praćenje": topics and outlets a reader follows, kept only in this browser (localStorage), never sent anywhere
  const FOLLOW = "obe-strane-prati";
  const follows = () => { try { const a = JSON.parse(localStorage.getItem(FOLLOW) || "[]"); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  const putFollows = a => { try { localStorage.setItem(FOLLOW, JSON.stringify(a.slice(0, 40))); } catch (_) {} };
  const isFollowing = (k, id) => follows().some(f => f.k === k && f.id === id);
  const followBtn = (k, id) => { const on = isFollowing(k, id);
    return `<button type="button" class="fol${on ? " on" : ""}" data-follow="${k}:${esc(id)}" aria-pressed="${on}">${on ? "Pratite" : "Prati"}</button>`; };
  function followPage() {
    const F = follows(), topics = D.topics || [];
    const part = F.map(f => {
      const list = f.k === "t" ? D.stories.filter(x => (x.topics || []).includes(f.id)) : D.stories.filter(x => x.items.some(i => i.source === f.id));
      const name = f.k === "t" ? ((topics.find(t => t.slug === f.id) || {}).name || f.n) : ((D.sources.find(x => x.id === f.id) || {}).name || f.n);
      const href = f.k === "t" ? `#/tema/${esc(f.id)}` : `#/izvor/${esc(f.id)}`;
      const agg = list.length ? sumSplit(list) : null;
      return `<section class="fol-sec"><div class="sec-head"><h2><a href="${href}">${esc(name)}</a> <span class="meta">${f.k === "t" ? "tema" : "medij"}</span></h2>${followBtn(f.k, f.id)}</div>
        ${agg ? `<div style="max-width:560px">${bar(agg, 10)}<div class="cov"><span class="pg"><b>${share(agg, "pro_government")}%</b> opozicioni</span><span>${list.length} ${form(list.length, "prica")}</span><span class="cr"><b>${share(agg, "critical")}%</b> provladini</span></div></div>
        <div class="grid3" style="margin-top:18px">${list.slice(0, 3).map(x => listItem(x, true)).join("")}</div>` : `<p class="meta">Trenutno nema vesti.</p>`}</section>`; }).join("");
    const sug = topics.filter(t => !isFollowing("t", t.slug)).slice(0, 12);
    return `${header("follow")}<main class="wrap"><div class="prose" style="max-width:none"><h1 class="page-h">Moje praćenje</h1>
      <p class="page-p">Pratite teme i medije, pa ovde vidite šta se o njima piše i kako ih pokrivaju obe strane. Lista ostaje samo u ovom pregledaču i nikuda se ne šalje.</p></div>
      ${F.length ? part : `<p class="meta" style="margin:8px 0 24px">Još ništa ne pratite. Pritisnite „Prati“ na stranici teme ili medija.</p>`}
      ${sug.length ? `<section><div class="sec-head"><h2>Teme koje možete da pratite</h2></div><div class="fol-sug">${sug.map(t => `<span class="fol-chip"><a href="#/tema/${esc(t.slug)}">${esc(t.name)}</a>${followBtn("t", t.slug)}</span>`).join("")}</div></section>` : ""}</main>${footer()}`;
  }
  function savedPage() {
    const L = saved().sort((a, b) => b.at - a.at);
    return `${header("saved")}<main class="wrap"><div class="prose"><h1 class="page-h">Sačuvane vesti</h1>
      ${L.length ? `<ul class="saved-l">${L.map(x => `<li><a href="vest/${esc(x.id)}/">${esc(x.t)}</a><button type="button" class="saved-x" data-unsave="${esc(x.id)}" aria-label="Ukloni: ${esc(x.t)}">Ukloni</button></li>`).join("")}</ul>`
        : `<p>Još nema sačuvanih vesti. Na stranici vesti pritisnite oznaku za čuvanje, pored dugmadi za deljenje.</p>`}
      <p class="meta">Sačuvane vesti pamti samo ovaj pregledač. Stare vesti mogu da nestanu sa sajta posle desetak dana.</p></div></main>${footer()}`;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-follow]"); if (!b) return;
    e.preventDefault(); const [k, ...r] = b.dataset.follow.split(":"), id = r.join(":");
    const name = k === "t" ? ((D.topics || []).find(t => t.slug === id) || {}).name : ((D.sources || []).find(x => x.id === id) || {}).name;
    const F = follows(), on = F.some(f => f.k === k && f.id === id);
    putFollows(on ? F.filter(f => !(f.k === k && f.id === id)) : [...F, {k, id, n: name || id}]);
    document.querySelectorAll(`[data-follow="${CSS.escape(b.dataset.follow)}"]`).forEach(x => { x.classList.toggle("on", !on); x.setAttribute("aria-pressed", String(!on)); x.textContent = on ? "Prati" : "Pratite"; });
    if (/pratim/.test(location.hash) && on) render();
  });
  // clean address of the page being read: stories have their own URL (vest/<id>/), everything else stays as is
  // clean addresses: stories, the election page, topics, sections and the main tools have real pages (written by seo.py);
  // everything else keeps the #/ form. cleanOf("tema/izbori") -> "tema/izbori/"
  const CLEAN_TOOLS = new Set(["izbori", "slepe-tacke", "brifing", "izvori", "najrazlicitije", "reci", "ton"]);
  const slug = t => plain(t).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const cleanOf = route => { const [pg, ...r] = String(route || "").split("?")[0].split("/"), arg = r.join("/");
    if (pg === "vest" && arg) return `vest/${arg}/`;
    if (pg === "tema" && arg) return `tema/${arg}/`;
    if (pg === "rubrika" && arg) { const n = SECTION_ORDER.find(x => plain(x) === plain(decodeURIComponent(arg))); return n ? `rubrika/${slug(n)}/` : ""; }
    return CLEAN_TOOLS.has(pg) && !arg ? `${pg}/` : ""; };
  const hashRoute = () => location.hash.split("?")[0].replace(/^#\/?/, "");
  const shareUrl = () => { const c = cleanOf(hashRoute() || window.__ROUTE); return c ? new URL(c, document.baseURI).href : location.href; };
  // story links are real addresses (for search engines and sharing); inside the app a click opens the story without reloading
  document.addEventListener("click", e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]"); if (!a || a.target === "_blank") return;
    const h = a.getAttribute("href"), m = h.match(/^vest\/([^/?#]+)\/?$/);
    if (m && D && D.stories.some(x => x.id === m[1])) { e.preventDefault(); location.hash = "#/vest/" + m[1]; return; }
    // on a story's own page, links like #/izvori would resolve against the site root: keep them inside the page
    if (h.startsWith("#/") && document.baseURI.split("#")[0] !== location.href.split("#")[0]) { e.preventDefault(); location.hash = h; }
  });
  let shownRoute = "";
  function render(nav) {
    if (!D) { app.innerHTML = `<div class="wrap empty">Podaci se još prikupljaju.</div>`; return; }
    // static pages are written with a relative <base>; make it absolute while the address is still the page's own, so changing the address later cannot move it
    { const bs = document.querySelector("base"); if (bs && !/^https?:/.test(bs.getAttribute("href") || "")) bs.href = document.baseURI; }
    // leaving a page that has its own address for one that has none: the address goes back to the site root, so a refresh opens that page
    if (location.hash && /\/(?:vest\/[^/]+|tema\/[^/]+|rubrika\/[^/]+|izbori|slepe-tacke|brifing|izvori|najrazlicitije|reci|ton)\/?$/.test(location.pathname) && !cleanOf(hashRoute()) && history.replaceState) {
      try { history.replaceState(null, "", document.baseURI.split("#")[0] + location.hash); } catch (_) {} }
    shownRoute = hashRoute() || window.__ROUTE || "";
    const [page, ...rest] = (location.hash.split("?")[0].replace(/^#\/?/, "") || window.__ROUTE || "").split("/");
    const arg = decodeURIComponent(rest.join("/"));
    app.innerHTML = page === "vest" ? story(arg) : page === "rubrika" ? section(arg) : page === "slepe-tacke" ? blindspots(arg)
      : page === "izvori" ? sources() : page === "izvor" ? outletPage(arg) : page === "pretraga" ? search(arg)
      : page === "o-nama" ? about() : page === "sacuvano" ? savedPage() : page === "pratim" ? followPage() : page === "brifing" ? briefingPage() : page === "tema" ? topicPage(arg)
      : page === "moja-ishrana" ? dietPage() : page === "proveri" ? checkPage(arg) : page === "ton" ? tonePage() : page === "izbori" ? izboriPage() : page === "reci" ? wordsPage() : page === "citati" ? quotesPage(arg) : page === "podkasti" ? podcastsPage(arg) : page === "za-medije" ? forPublishers() : page === "najrazlicitije" ? spinPage() : page === "ispravke" ? corrections() : V2 ? homeV2() : home();
    document.body.classList.toggle("v2", V2 && !app.querySelector(".compact-head, .util"));
    if (page === "izbori") izAnim();
    // a page opened inside the app gets its real address (vest/<id>/, tema/<slug>/ ...), so a copied link shows its own preview card
    if (location.hash && history.replaceState && cleanOf(hashRoute())) { try {
      const clean = shareUrl(), route = hashRoute();
      if (!document.querySelector("base")) { const b = document.createElement("base"); b.href = document.baseURI.split("#")[0]; document.head.prepend(b); }
      history.replaceState({route}, "", clean); window.__ROUTE = route;
    } catch (_) {} }
    if (page === "o-nama" && arg) setTimeout(() => { const t = document.getElementById(arg); if (t) t.scrollIntoView(); }, 0);
    document.body.classList.remove("hd-hide", "hd-stuck");
    if (page === "vest") { ls(PUSH_SEEN, String(+(ls(PUSH_SEEN) || 0) + 1)); setTimeout(pushAsk, 4000); }
    const tog = document.querySelector(".s-tog");
    if (tog) tog.addEventListener("click", () => { const on = document.body.classList.toggle("ss"); tog.setAttribute("aria-expanded", on); if (on) { window.scrollTo(0, 0); document.getElementById("q").focus(); } });
    const f = document.getElementById("search");
    if (f) f.addEventListener("submit", e => { e.preventDefault(); const v = document.getElementById("q").value.trim(); if (v) location.hash = "#/pretraga/" + encodeURIComponent(v); });
    document.querySelectorAll(".chk-form").forEach(fm => fm.addEventListener("submit", e => { e.preventDefault(); const v = fm.u.value.trim(); location.hash = "#/proveri/" + encodeURIComponent(v); }));
    const io = document.getElementById("intro-ok");
    if (io) io.addEventListener("click", () => { try { localStorage.setItem(INTRO_KEY, "1"); } catch (_) {} const el = io.closest(".intro"); if (el) el.remove(); });
    document.querySelectorAll("form.nlf").forEach(nl => {
      const thanks = '<p class="sans" style="margin:0;font-weight:600">Hvala! Potvrdite prijavu u prozoru koji se otvorio ili u poruci koju smo vam poslali.</p>';
      if (BRIEFING_LIST) nl.addEventListener("submit", () => {
        window.open("https://buttondown.com/" + BRIEFING_LIST, "buttondown-popup", "scrollbars=yes,width=640,height=600");
        if (window.gtag) window.gtag("event", "briefing_signup", {where: nl.dataset.where || ""});
        setTimeout(() => { nl.innerHTML = thanks; }, 400);
      });
      else nl.addEventListener("submit", e => { e.preventDefault(); nl.innerHTML = '<p class="sans" style="margin:0;font-weight:600">Hvala na interesovanju! Prijava e-poštom još nije uključena, pa adresu nismo sačuvali.</p>'; });
    });
    const clr = document.getElementById("diet-clear");
    if (clr) clr.addEventListener("click", () => { try { localStorage.removeItem(DIET); } catch (_) {} render(); });
    const cp = document.getElementById("copy"), msg = document.getElementById("shr-msg");
    const say = m => { if (msg) { msg.textContent = m; clearTimeout(say.t); say.t = setTimeout(() => { msg.textContent = ""; }, 2200); } };
    if (cp) cp.addEventListener("click", async () => {
      try { if (navigator.clipboard) { await navigator.clipboard.writeText(shareUrl()); say("Link kopiran"); } else if (navigator.share) await navigator.share({title: document.title, url: shareUrl()}); } catch (_) {}
    });
    const sv = document.getElementById("save");
    if (sv) sv.addEventListener("click", () => {
      const m = shareUrl().match(/vest\/([^/?]+)/), id = m && m[1], st0 = D.stories.find(x => x.id === id); if (!st0) return;
      const a = saved(), has = a.some(x => x.id === id);
      putSaved(has ? a.filter(x => x.id !== id) : [{id, t: lat(st0.headline), at: Date.now()}, ...a]);
      sv.setAttribute("aria-pressed", String(!has)); sv.title = has ? "Sačuvaj vest" : "Ukloni iz sačuvanih"; sv.querySelector("svg").setAttribute("fill", has ? "none" : "currentColor");
      say(has ? "Uklonjeno iz sačuvanih" : "Sačuvano");
    });
    document.querySelectorAll("[data-unsave]").forEach(b => b.addEventListener("click", () => { putSaved(saved().filter(x => x.id !== b.dataset.unsave)); render(); }));
    document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => { const t = document.getElementById(b.dataset.go); if (t) t.scrollIntoView({behavior: "smooth"}); }));
    const st = page === "vest" && D.stories.find(x => x.id === arg);
    if (nav && st) { const d = diet(); d.views.push({id: st.id, bs: !!st.blindspot, t: Date.now()}); saveDiet(d); }
    document.title = st ? `${st.headline} — Obe strane` : "Obe strane — ista vest, dve strane";
    balanceHome();
    wireBand();
    wireSpread();
    wireWords(); wireH2H(); document.querySelectorAll(".ltk-more").forEach(b => b.onclick = () => { b.closest(".ltk").classList.add("all"); b.remove(); });
    wireSort();
  }
  function wireSort() {
    const g = document.querySelector(".w-sort"); if (!g) return;
    const lists = [...document.querySelectorAll(".w-cols section")].map(sec => { const rows = [...sec.querySelectorAll(".w-row")]; rows.forEach((r, i) => r.dataset.d = i); return {sec, rows}; });
    g.addEventListener("click", e => { const b = e.target.closest("[data-sort]"); if (!b) return;
      g.querySelectorAll("[data-sort]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
      const key = b.dataset.sort;
      lists.forEach(({sec, rows}) => {
        const first = new Map(rows.map(r => [r, r.getBoundingClientRect().top]));
        rows.slice().sort((a, c) => key === "f" ? c.dataset.f - a.dataset.f : a.dataset.d - c.dataset.d).forEach(r => sec.appendChild(r));
        if (!MOTION) return;
        rows.forEach(r => { const dy = first.get(r) - r.getBoundingClientRect().top; if (!dy) return;
          r.animate([{transform: `translateY(${dy}px)`}, {transform: "none"}], {duration: 420, easing: "cubic-bezier(.2,.7,.2,1)"}); });
      }); });
  }
  // "Reči koje biraju" on a story: a word lights up in every headline that uses it; the rest fade
  function wireWords() {
    const box = document.querySelector(".sides"), chips = [...document.querySelectorAll(".w-story-box .w-chip")]; if (!box || !chips.length) return;
    let pinned = "";
    const light = st => { box.classList.toggle("hl-on", !!st);
      box.querySelectorAll(".wq").forEach(x => x.classList.toggle("lit", x.dataset.w === st));
      box.querySelectorAll(".side a").forEach(a => a.classList.toggle("has", !!st && !!a.querySelector(`.wq[data-w="${st}"]`)));
      chips.forEach(c => { c.classList.toggle("on", c.dataset.w === st); c.setAttribute("aria-pressed", c.dataset.w === pinned); }); };
    document.querySelectorAll(".hh-w").forEach(b => b.addEventListener("click", () => { const c = chips.find(c => c.dataset.w === b.dataset.w);
      if (c) { if (pinned !== c.dataset.w) c.click(); box.scrollIntoView({behavior: MOTION ? "smooth" : "auto", block: "start"}); } }));
    chips.forEach(c => {
      c.addEventListener("mouseenter", () => light(c.dataset.w));
      c.addEventListener("mouseleave", () => light(pinned));
      c.addEventListener("focus", () => light(c.dataset.w));
      c.addEventListener("blur", () => light(pinned));
      c.addEventListener("click", () => { pinned = pinned === c.dataset.w ? "" : c.dataset.w; light(pinned); });
    });
  }
  function balanceHome() {
    const f = document.querySelector(".lv-fill"); if (!f) return;
    const items = [...f.children]; items.forEach(x => x.hidden = false);
    const hero = document.querySelector(".lv-hero"), L = document.querySelector(".lv-left"), R = document.querySelector(".lv-right");
    const top = hero.getBoundingClientRect().top, side = [L, R].filter(e => e && Math.abs(e.getBoundingClientRect().top - top) < 4);
    if (!side.length) { items.forEach((x, i) => x.hidden = i >= 4); return; }
    const target = Math.max(...side.map(e => e.offsetHeight));
    let n = items.length - (items.length > 1 ? items.length % 2 : 0); items.forEach((x, i) => x.hidden = i >= n);
    while (n > 0 && hero.offsetHeight > target + 24) { n -= 2; items.forEach((x, i) => x.hidden = i >= n); }
    f.hidden = n <= 0;
  }
  window.addEventListener("resize", () => { clearTimeout(window.__bt); window.__bt = setTimeout(balanceHome, 120); });
  if (document.fonts) document.fonts.ready.then(balanceHome);
  // back/forward between clean addresses and other pages
  const routeOfPath = () => { const rel = decodeURIComponent(location.pathname.slice(new URL(document.baseURI).pathname.length)).replace(/\/$/, ""), r = rel.split("/");
    return (r[0] === "vest" || r[0] === "tema" || r[0] === "rubrika") && r[1] ? r[0] + "/" + r[1] : CLEAN_TOOLS.has(r[0]) && r.length === 1 ? r[0] : ""; };
  window.addEventListener("popstate", () => { if (location.hash) return; window.__ROUTE = routeOfPath(); render(true); window.scrollTo(0, 0); });
  // Back/Forward between a page with its own address (vest/<id>/) and one with a #/ address does not always fire hashchange:
  // each history entry carries its route, and the page is drawn again whenever it differs from what is on screen
  if (window.__ROUTE && !location.hash && history.replaceState) { try { history.replaceState({route: window.__ROUTE}, "", location.href); } catch (_) {} }
  window.addEventListener("popstate", () => setTimeout(() => {
    const st = history.state, want = hashRoute() || (st && st.route) || "";
    if (want === shownRoute) return;
    window.__ROUTE = hashRoute() ? "" : want; render(true); window.scrollTo(0, 0); if (window.obeTrack) window.obeTrack();
  }, 0));
  window.addEventListener("hashchange", () => { window.__ROUTE = ""; render(true); if (!/^#\/o-nama\/./.test(location.hash)) window.scrollTo(0, 0); if (window.obeTrack) window.obeTrack(); });
  setInterval(() => {
    const s = document.createElement("script");
    s.src = "data.js?t=" + Date.now();
    s.onload = () => { const y = window.scrollY; D = prep(window.NEWS_DATA); render(); window.scrollTo(0, y); s.remove(); };
    document.body.appendChild(s);
  }, 5 * 60 * 1000);
  render(true);
  window.__spa = true;
  if (window.obeTrack) window.obeTrack();
})();
