'use strict';
(function () {
  // ---------- Grundlagen ----------
  // Version: neue Funktion → 2. Stelle erhöhen (1.1.0), Fehlerbehebung → 3. Stelle (1.0.1).
  // Muss immer zum Cache-Namen in sw.js passen.
  const APP_VERSION = '1.3.0';
  const STORE_KEY = 'stundenzettel.v1';
  // Eigener Schlüssel, nicht in db: sonst stünde das Datum in der Sicherung selbst
  // und würde beim Laden einer Sicherung mit einem alten Wert überschrieben.
  const BACKUP_KEY = 'stundenzettel.lastBackup';
  const BACKUP_REMIND_DAYS = 30;
  const THEME_KEY = 'stundenzettel.theme'; // 'dark' oder 'light'; ohne Wert: hell
  const LANG_KEY = 'stundenzettel.lang'; // 'de', 'en' oder 'cs'; ohne Wert: Deutsch
  // Deutsche Monatsnamen für das PDF (das PDF ist immer deutsch). Die Oberfläche nutzt i18n.js.
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli',
    'August', 'September', 'Oktober', 'November', 'Dezember'];
  const DEFAULT_SETTINGS = {
    firma: '', // bewusst leer: kommt aus dem Link (#firma=...) oder wird beim ersten Start eingegeben
    name: '',
    mariaHimmelfahrt: true,
    friedensfest: false
  };
  const OV_KEYS = ['summe', 'sonntag', 'feiertag', 'tage', 'urlaub'];

  const $ = (s) => document.querySelector(s);
  const pad = (n) => String(n).padStart(2, '0');

  // ---------- Sprache (nur Oberfläche, das PDF bleibt deutsch) ----------
  const LANGS = ['de', 'en', 'cs'];
  let lang = 'de';
  try { const v = localStorage.getItem(LANG_KEY); if (LANGS.includes(v)) lang = v; } catch (e) { /* bleibt Deutsch */ }
  const L = () => window.I18N[lang];
  // Text in der gewählten Sprache; fehlt er dort, gilt der deutsche. Funktionen bekommen die Sprache und die Werte.
  function t(key, ...args) {
    const cur = L();
    const v = key in cur ? cur[key] : window.I18N.de[key];
    return typeof v === 'function' ? v(cur, ...args) : v;
  }
  // Feiertage werden deutsch berechnet (für das PDF) und nur zur Anzeige übersetzt
  const holName = (n) => (L().holidayNames || {})[n] || n;

  let db = load();
  const start = new Date();
  let curY = start.getFullYear();
  let curM = start.getMonth() + 1; // 1..12
  let editDay = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s.months === 'object') {
          s.settings = Object.assign({}, DEFAULT_SETTINGS, s.settings || {});
          return s;
        }
      }
    } catch (e) { console.error(e); }
    return { settings: Object.assign({}, DEFAULT_SETTINGS), months: {} };
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
    catch (e) { alert(t('saveFailed', e.message)); }
  }

  // Datumsschlüssel immer aus lokalem Jahr/Monat/Tag (kein toISOString → keine UTC-Verschiebung)
  const mKey = (y, m) => y + '-' + pad(m);
  const daysIn = (y, m) => new Date(y, m, 0).getDate();
  const isoLocal = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const deDate = (iso) => { const [y, m, d] = iso.split('-'); return d + '.' + m + '.' + y; };

  function getMonth(y, m) { return db.months[mKey(y, m)] || null; }
  function ensureMonth(y, m) {
    const k = mKey(y, m);
    if (!db.months[k]) db.months[k] = { days: {}, overrides: {}, signature: null, signDate: null };
    const r = db.months[k];
    r.days = r.days || {};
    r.overrides = r.overrides || {};
    return r;
  }
  function entry(y, m, d) { const r = getMonth(y, m); return (r && r.days[d]) || null; }

  // ---------- Feiertage Bayern ----------
  function easter(y) { // Gaußsche Osterformel (gregorianisch)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * mm + 114) / 31), day = ((h + l - 7 * mm + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  let holCache = {};
  function holidays(y) {
    const s = db.settings;
    const key = y + '|' + s.mariaHimmelfahrt + '|' + s.friedensfest;
    if (holCache[key]) return holCache[key];
    const map = {};
    const add = (d, n) => { map[(d.getMonth() + 1) + '-' + d.getDate()] = n; };
    const fix = (m, d, n) => add(new Date(y, m - 1, d), n);
    const e = easter(y);
    const rel = (off, n) => add(new Date(y, e.getMonth(), e.getDate() + off), n);
    fix(1, 1, 'Neujahr');
    fix(1, 6, 'Heilige Drei Könige');
    rel(-2, 'Karfreitag');
    rel(1, 'Ostermontag');
    fix(5, 1, 'Tag der Arbeit');
    rel(39, 'Christi Himmelfahrt');
    rel(50, 'Pfingstmontag');
    rel(60, 'Fronleichnam');
    if (s.friedensfest) fix(8, 8, 'Augsburger Friedensfest');
    if (s.mariaHimmelfahrt) fix(8, 15, 'Mariä Himmelfahrt');
    fix(10, 3, 'Tag der Deutschen Einheit');
    fix(11, 1, 'Allerheiligen');
    fix(12, 25, '1. Weihnachtstag');
    fix(12, 26, '2. Weihnachtstag');
    return (holCache[key] = map);
  }

  // ---------- Berechnung ----------
  function toMin(t) {
    if (!t) return null;
    const [h, mi] = t.split(':').map(Number);
    return h * 60 + mi;
  }
  function span(e) { // Minuten zwischen Beginn und Ende; Ende vor Beginn = über Mitternacht
    const b = toMin(e.beginn), en = toMin(e.ende);
    if (b == null || en == null) return null;
    let x = en - b;
    if (x < 0) x += 1440;
    return x;
  }
  function duration(e) {
    if (!e || (e.typ && e.typ !== 'arbeit')) return 0;
    const s = span(e);
    if (s == null) return 0;
    return Math.max(0, s - (e.pauseMin || 0));
  }
  const fmtH = (min) => (min / 60).toFixed(2).replace('.', ',');

  function dayInfo(y, m, d) {
    const date = new Date(y, m - 1, d);
    const wd = date.getDay();
    const hname = holidays(y)[m + '-' + d] || null;
    const e = entry(y, m, d);
    const isHol = e && typeof e.feiertag === 'boolean' ? e.feiertag : !!hname;
    return { date, wd, hname, isHol, isSun: wd === 0, e, min: duration(e) };
  }

  // Feiertag auf Sonntag zählt nur als Feiertagsstunden (nicht doppelt).
  // Schicht über Mitternacht wird komplett dem Beginn-Tag zugeordnet.
  // Summiert werden die gerundeten Zeilenwerte (Hundertstel-Stunden), damit die Summe
  // auf dem Blatt exakt zu den gedruckten Zeilen passt.
  function computeTotals(y, m) {
    let sum = 0, so = 0, ft = 0, tage = 0, url = 0;
    for (let d = 1; d <= daysIn(y, m); d++) {
      const i = dayInfo(y, m, d);
      if (!i.e) continue;
      if (i.e.typ === 'urlaub') url++;
      if ((i.e.typ || 'arbeit') === 'arbeit' && i.min > 0) {
        const h = Math.round(i.min * 100 / 60);
        sum += h; tage++;
        if (i.isHol) ft += h; else if (i.isSun) so += h;
      }
    }
    const f = (h) => (h / 100).toFixed(2).replace('.', ',');
    return { summe: f(sum), sonntag: f(so), feiertag: f(ft), tage: String(tage), urlaub: String(url) };
  }
  function footerVals(y, m) {
    const c = computeTotals(y, m);
    const ov = (getMonth(y, m) || {}).overrides || {};
    const out = {};
    OV_KEYS.forEach((k) => { out[k] = ov[k] != null ? ov[k] : c[k]; });
    return out;
  }

  // ---------- Monatsansicht ----------
  function renderAll() {
    $('#monthTitle').textContent = t('monthTitle', curM, curY);
    renderSummary();
    renderDays();
    renderBackupHint();
  }
  function renderSummary() {
    const sums = computeTotals(curY, curM);
    const items = [[t('sumHours'), sums.summe], [t('sumSunday'), sums.sonntag], [t('sumHoliday'), sums.feiertag], [t('sumDays'), sums.tage], [t('sumVacation'), sums.urlaub]];
    const box = $('#summary');
    box.textContent = '';
    items.forEach(([label, val]) => {
      const div = document.createElement('div');
      const b = document.createElement('b'); b.textContent = val;
      const s = document.createElement('small'); s.textContent = label;
      div.append(b, s); box.append(div);
    });
  }
  function renderDays() {
    const list = $('#days');
    list.textContent = '';
    const today = new Date();
    for (let d = 1; d <= daysIn(curY, curM); d++) {
      const i = dayInfo(curY, curM, d);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'day';
      if (i.isSun) row.classList.add('sun');
      if (i.isHol) row.classList.add('hol');
      if (today.getFullYear() === curY && today.getMonth() + 1 === curM && today.getDate() === d) {
        row.classList.add('today'); row.id = 'today';
      }
      const num = document.createElement('div'); num.className = 'dnum';
      const nb = document.createElement('b'); nb.textContent = d + '.';
      const ns = document.createElement('small'); ns.textContent = L().weekdays[i.wd];
      num.append(nb, ns);

      const main = document.createElement('div'); main.className = 'dmain';
      const l1 = document.createElement('div'); l1.className = 'l1';
      const l2 = document.createElement('div'); l2.className = 'l2';
      const hours = document.createElement('div'); hours.className = 'dh';
      const e = i.e;
      const typ = e ? (e.typ || 'arbeit') : null;

      if (!e || (typ === 'arbeit' && !e.beginn && !e.ende)) {
        if (!e || !e.taetigkeit) row.classList.add('empty');
        l1.textContent = e && e.taetigkeit ? '' : t('noEntry');
      } else if (typ === 'arbeit') {
        l1.textContent = (e.beginn || '--:--') + ' – ' + (e.ende || '--:--') +
          (e.pauseMin ? '  ·  ' + t('breakShort', e.pauseMin) : '');
        if (e.beginn && !e.ende) {
          const b = document.createElement('span'); b.className = 'badge open'; b.textContent = t('running');
          l1.append(' ', b);
        }
        if (e.ende) hours.textContent = fmtH(i.min);
      } else {
        const b = document.createElement('span');
        b.className = 'badge ' + typ; b.textContent = typ === 'urlaub' ? t('typUrlaub') : t('typKrank');
        l1.append(b);
      }
      const sub = [];
      if (e && e.taetigkeit) sub.push(e.taetigkeit);
      if (i.isHol) sub.push(i.hname ? holName(i.hname) : t('holiday'));
      l2.textContent = sub.join(' · ');
      main.append(l1);
      if (l2.textContent) main.append(l2);

      row.append(num, main, hours);
      row.addEventListener('click', () => openDay(d));
      list.append(row);
    }
  }

  // ---------- Tag bearbeiten ----------
  const dlgDay = $('#dlgDay');
  const fBeginn = $('#fBeginn'), fEnde = $('#fEnde'), fPause = $('#fPause'), fTaet = $('#fTaet'), fFeiertag = $('#fFeiertag');
  const typVal = () => dlgDay.querySelector('input[name=typ]:checked').value;
  const setTyp = (t) => { dlgDay.querySelector('input[name=typ][value="' + t + '"]').checked = true; };

  function fillSuggestions() {
    const seen = new Set(), out = [];
    Object.keys(db.months).sort().reverse().forEach((k) => {
      const days = db.months[k].days || {};
      Object.keys(days).map(Number).sort((a, b) => b - a).forEach((d) => {
        const t = days[d].taetigkeit;
        if (t && !seen.has(t) && out.length < 20) { seen.add(t); out.push(t); }
      });
    });
    const dl = $('#taetList'); dl.textContent = '';
    out.forEach((t) => { const o = document.createElement('option'); o.value = t; dl.append(o); });
  }

  function openDay(d) {
    editDay = d;
    const i = dayInfo(curY, curM, d);
    const e = i.e || {};
    $('#dayTitle').textContent = t('dayTitle', i.wd, d, curM);
    const hol = $('#dayHol');
    hol.textContent = i.hname ? t('holidayName', holName(i.hname)) : '';
    hol.classList.toggle('hidden', !i.hname);
    setTyp(e.typ || 'arbeit');
    fBeginn.value = e.beginn || '';
    fEnde.value = e.ende || '';
    fPause.value = e.pauseMin != null ? e.pauseMin : '';
    fTaet.value = e.taetigkeit || '';
    fFeiertag.checked = i.isHol;
    fillSuggestions();
    updateDayForm();
    dlgDay.showModal();
    dlgDay.querySelector('.sheet-body').scrollTop = 0;
  }

  function updateDayForm() {
    const isWork = typVal() === 'arbeit';
    $('#workFields').classList.toggle('hidden', !isWork);
    document.querySelectorAll('[data-clear]').forEach((b) => {
      b.classList.toggle('invisible', !$('#' + b.dataset.clear).value);
    });
    const p = Number(fPause.value) || 0;
    document.querySelectorAll('#pauseChips .chip').forEach((c) => {
      c.classList.toggle('on', fPause.value !== '' && Number(c.dataset.min) === p);
    });
    const calc = $('#calc');
    calc.classList.remove('warn');
    const e = { beginn: fBeginn.value, ende: fEnde.value, pauseMin: p };
    const s = span(e);
    if (s == null) {
      calc.textContent = fBeginn.value ? t('endOpen') : t('durationNone');
      return;
    }
    let txt = t('duration', fmtH(Math.max(0, s - p)));
    if (toMin(e.ende) < toMin(e.beginn)) txt += t('endsNextDay');
    if (s === 0) { txt = t('sameTime'); calc.classList.add('warn'); }
    else if (p >= s) { txt = t('breakTooLong'); calc.classList.add('warn'); }
    calc.textContent = txt;
  }

  function saveDay() {
    const typ = typVal();
    const p = fPause.value === '' ? 0 : Math.max(0, Math.round(Number(fPause.value) || 0));
    const note = fTaet.value.trim();
    const hname = holidays(curY)[curM + '-' + editDay];
    const e = { typ };
    if (typ === 'arbeit') {
      if (fBeginn.value) e.beginn = fBeginn.value;
      if (fEnde.value) e.ende = fEnde.value;
      if (p) e.pauseMin = p;
      const s = span(e);
      if (s === 0) { alert(t('sameTime')); return; }
      if (s != null && p >= s) { alert(t('breakTooLongAlert')); return; }
    }
    if (note) e.taetigkeit = note;
    if (fFeiertag.checked !== !!hname) e.feiertag = fFeiertag.checked;

    const rec = ensureMonth(curY, curM);
    const empty = typ === 'arbeit' && !e.beginn && !e.ende && !e.taetigkeit && e.feiertag === undefined;
    if (empty) delete rec.days[editDay]; else rec.days[editDay] = e;
    save();
    dlgDay.close();
    renderAll();
  }

  function copyPrev() {
    // letzter Arbeitstag mit Zeiten vor dem aktuellen Tag (auch aus dem Vormonat)
    let y = curY, m = curM, d = editDay - 1;
    for (let guard = 0; guard < 62; guard++) {
      if (d < 1) { m--; if (m < 1) { m = 12; y--; } d = daysIn(y, m); }
      const e = entry(y, m, d);
      if (e && (e.typ || 'arbeit') === 'arbeit' && e.beginn) {
        setTyp('arbeit');
        fBeginn.value = e.beginn || '';
        fEnde.value = e.ende || '';
        fPause.value = e.pauseMin != null ? e.pauseMin : '';
        if (e.taetigkeit) fTaet.value = e.taetigkeit;
        updateDayForm();
        return;
      }
      d--;
    }
    alert(t('noPrevDay'));
  }

  function deleteDay() {
    if (!confirm(t('confirmDelete', editDay))) return;
    const rec = getMonth(curY, curM);
    if (rec) { delete rec.days[editDay]; save(); }
    dlgDay.close();
    renderAll();
  }

  // ---------- Uhrzeit wählen ----------
  // Eigene Uhr-Auswahl statt <input type="time">: Der Android-Dialog zeigt den Button "Festlegen"
  // auf manchen Geräten nur halb an. Der Wert im Feld bleibt "HH:MM" oder leer.
  const tp = (function () {
    const dlg = $('#dlgTime'), hBox = $('#tpH'), mBox = $('#tpM'), dial = $('#tpDial');
    const svg = dial.querySelector('svg');
    const C = 128, R_OUT = 104, R_IN = 68;
    let target = null, hour = 0, min = 0, mode = 'h';
    let drag = null; // { x, y, moved } während der Finger auf der Uhr liegt

    const pos = (deg, r) => [C + r * Math.sin(deg * Math.PI / 180), C - r * Math.cos(deg * Math.PI / 180)];
    const f = (n) => n.toFixed(1);

    function render() {
      hBox.textContent = pad(hour);
      mBox.textContent = pad(min);
      hBox.classList.toggle('on', mode === 'h');
      mBox.classList.toggle('on', mode === 'm');
      hBox.setAttribute('aria-pressed', mode === 'h');
      mBox.setAttribute('aria-pressed', mode === 'm');
      dial.setAttribute('aria-label', mode === 'h' ? t('hour') : t('minute'));
      dial.setAttribute('aria-valuemin', 0);
      dial.setAttribute('aria-valuemax', mode === 'h' ? 23 : 59);
      dial.setAttribute('aria-valuenow', mode === 'h' ? hour : min);
      dial.setAttribute('aria-valuetext', t('timeValue', pad(hour) + ':' + pad(min)));

      // Außen 12, 1–11; innen 00, 13–23. Minuten außen in 5er-Schritten.
      const labels = [];
      for (let i = 0; i < 12; i++) {
        if (mode === 'h') {
          labels.push({ deg: i * 30, r: R_OUT, txt: String(i || 12), val: i || 12 });
          labels.push({ deg: i * 30, r: R_IN, txt: i ? String(i + 12) : '00', val: i ? i + 12 : 0, inner: true });
        } else {
          labels.push({ deg: i * 30, r: R_OUT, txt: String(i * 5), val: i * 5 });
        }
      }
      const inner = hour === 0 || hour > 12;
      const [sx, sy] = mode === 'h' ? pos((hour % 12) * 30, inner ? R_IN : R_OUT) : pos(min * 6, R_OUT);
      const selCircle = '<circle cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + (mode === 'h' && inner ? 18 : 22) + '"';
      const texts = (cls) => labels.map((l) => {
        const [x, y] = pos(l.deg, l.r);
        return '<text class="tp-num' + (l.inner ? ' in' : '') + cls + '" x="' + f(x) + '" y="' + f(y) + '">' + l.txt + '</text>';
      }).join('');
      // Zahlen zweimal: normal und weiß, die weiße Kopie nur innerhalb des Auswahlkreises sichtbar
      let s = '<defs><clipPath id="tpClip">' + selCircle + '/></clipPath></defs>' +
        '<circle class="tp-face" cx="128" cy="128" r="128"/>' +
        '<line class="tp-hand" x1="128" y1="128" x2="' + f(sx) + '" y2="' + f(sy) + '"/>' +
        '<circle class="tp-dot" cx="128" cy="128" r="4"/>' +
        texts('') +
        selCircle + ' class="tp-sel"/>' +
        '<g clip-path="url(#tpClip)">' + texts(' on') + '</g>';
      if (mode === 'm' && min % 5) s += '<circle class="tp-seldot" cx="' + f(sx) + '" cy="' + f(sy) + '" r="3"/>';
      svg.innerHTML = s;
    }

    function setMode(m) { mode = m; render(); }

    // Stelle auf der Uhr in Stunde/Minute umrechnen. exact=false rastet Minuten auf 5er-Schritte ein (Antippen),
    // exact=true gibt jede Minute (Zeiger ziehen).
    function pick(ev, exact) {
      const rect = svg.getBoundingClientRect();
      const k = 256 / rect.width;
      const x = (ev.clientX - rect.left) * k - C, y = (ev.clientY - rect.top) * k - C;
      const deg = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
      if (mode === 'h') {
        const i = Math.round(deg / 30) % 12;
        const inner = Math.hypot(x, y) < (R_OUT + R_IN) / 2;
        hour = inner ? (i ? i + 12 : 0) : (i || 12);
      } else {
        min = exact ? Math.round(deg / 6) % 60 : (Math.round(deg / 30) % 12) * 5;
      }
      render();
    }

    dial.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      dial.setPointerCapture(ev.pointerId);
      drag = { x: ev.clientX, y: ev.clientY, moved: false };
      pick(ev, false);
    });
    dial.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 8) drag.moved = true;
      if (drag.moved) pick(ev, true);
    });
    dial.addEventListener('pointerup', (ev) => {
      if (!drag) return;
      pick(ev, drag.moved);
      drag = null;
      if (mode === 'h') setMode('m'); // nach der Stunde automatisch zu den Minuten
    });
    dial.addEventListener('pointercancel', () => { drag = null; });
    dial.addEventListener('keydown', (ev) => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key];
      if (step) {
        ev.preventDefault();
        if (mode === 'h') hour = (hour + step + 24) % 24; else min = (min + step + 60) % 60;
        render();
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (mode === 'h') setMode('m'); else ok();
      }
    });

    function ok() {
      target.value = pad(hour) + ':' + pad(min);
      target.dispatchEvent(new Event('input', { bubbles: true }));
      dlg.close();
    }

    hBox.addEventListener('click', () => setMode('h'));
    mBox.addEventListener('click', () => setMode('m'));
    $('#tpOk').addEventListener('click', ok);
    $('#tpCancel').addEventListener('click', () => dlg.close());
    // Tippen neben die Auswahl schließt sie ohne Änderung
    dlg.addEventListener('click', (ev) => {
      if (ev.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) dlg.close();
    });

    return {
      open(input) {
        target = input;
        const v = /^(\d{1,2}):(\d{2})$/.exec(input.value);
        if (v) { hour = Number(v[1]) % 24; min = Number(v[2]) % 60; }
        else { const d = new Date(); hour = d.getHours(); min = d.getMinutes(); }
        drag = null;
        setMode('h');
        dlg.showModal();
        dial.focus({ preventScroll: true });
      }
    };
  })();

  // ---------- Unterschrift ----------
  const sig = (function () {
    const c = $('#sig');
    const ctx = c.getContext('2d');
    let drawing = false, last = null, hasInk = false, onChange = () => {};
    function setup() {
      const r = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      c.width = Math.max(1, Math.round(r.width * dpr));
      c.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#14286b'; ctx.fillStyle = '#14286b';
    }
    const pos = (ev) => { const r = c.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
    c.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      c.setPointerCapture(ev.pointerId);
      drawing = true; last = pos(ev); hasInk = true;
      ctx.beginPath(); ctx.arc(last.x, last.y, 1.2, 0, Math.PI * 2); ctx.fill();
    });
    c.addEventListener('pointermove', (ev) => {
      if (!drawing) return;
      ev.preventDefault();
      const evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [];
      (evs.length ? evs : [ev]).forEach((e) => {
        const p = pos(e);
        ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        last = p;
      });
    });
    const end = () => { if (!drawing) return; drawing = false; onChange(hasInk ? c.toDataURL('image/png') : null); };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    function clear() {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore();
      hasInk = false;
    }
    function load(url) {
      setup(); clear();
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        const r = c.getBoundingClientRect();
        const s = Math.min(r.width / img.width, r.height / img.height);
        ctx.drawImage(img, 0, 0, img.width * s, img.height * s);
        hasInk = true;
      };
      img.src = url;
    }
    return { load, clear, set onChange(fn) { onChange = fn; } };
  })();

  function cropSignature(url) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        const data = x.getImageData(0, 0, c.width, c.height).data;
        let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
        for (let yy = 0; yy < c.height; yy++) {
          for (let xx = 0; xx < c.width; xx++) {
            if (data[(yy * c.width + xx) * 4 + 3] > 10) {
              if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
              if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
            }
          }
        }
        if (maxX < 0) return resolve(null);
        const w = maxX - minX + 1, h = maxY - minY + 1;
        const o = document.createElement('canvas');
        o.width = w; o.height = h;
        o.getContext('2d').drawImage(c, minX, minY, w, h, 0, 0, w, h);
        resolve({ url: o.toDataURL('image/png'), w, h });
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  // ---------- PDF ----------
  function labelValue(doc, label, value, x, y, lineLen) {
    doc.setFont('helvetica', 'bold');
    doc.text(label, x, y);
    const lw = doc.getTextWidth(label);
    doc.setFont('helvetica', 'normal');
    if (value) doc.text(value, x + lw + 2.5, y);
    if (lineLen) doc.line(x + lw + 1.5, y + 0.9, x + lw + 1.5 + lineLen, y + 0.9);
  }

  function fitCellText(doc, text, x, top, h, maxW) {
    const base = 8.5;
    for (const fs of [base, 7]) {
      doc.setFontSize(fs);
      if (doc.getTextWidth(text) <= maxW) { doc.text(text, x, top + h - 1.5); doc.setFontSize(base); return; }
    }
    doc.setFontSize(5.6);
    let lines = doc.splitTextToSize(text, maxW);
    if (lines.length > 2) {
      let l = lines[1];
      while (l.length && doc.getTextWidth(l + '...') > maxW) l = l.slice(0, -1);
      lines = [lines[0], l + '...'];
    }
    if (lines.length === 1) doc.text(lines[0], x, top + h - 1.5);
    else { doc.text(lines[0], x, top + 2.2); doc.text(lines[1], x, top + 4.4); }
    doc.setFontSize(base);
  }

  function valueOnLine(doc, label, value, x, y, x2) {
    doc.setFont('helvetica', 'bold');
    doc.text(label, x, y);
    const lx = x + doc.getTextWidth(label) + 1.5;
    doc.line(lx, y + 0.9, x2, y + 0.9);
    doc.setFont('helvetica', 'normal');
    if (value) doc.text(value, (lx + x2) / 2, y, { align: 'center' });
    return lx;
  }

  async function buildPdf(y, m) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    const s = db.settings;
    const rec = getMonth(y, m) || { days: {}, overrides: {} };
    const n = daysIn(y, m);
    const fv = footerVals(y, m);
    const L = 18, R = 192, W = R - L;

    doc.setDrawColor(0); doc.setTextColor(0); doc.setLineWidth(0.25);

    // Kopfbereich
    doc.rect(L, 12, W, 32);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5);
    const title = 'Vorlage zur Dokumentation der täglichen Arbeitszeit';
    doc.text(title, L + 4, 19.5);
    doc.setLineWidth(0.4); doc.line(L + 4, 20.5, L + 4 + doc.getTextWidth(title), 20.5); doc.setLineWidth(0.25);
    doc.setFontSize(9.5);
    labelValue(doc, 'Firma:', s.firma, L + 4, 28, 0);
    labelValue(doc, 'Name des Mitarbeiters:', s.name, L + 4, 34.5, 70);
    labelValue(doc, 'Monat:', MONATE[m - 1] + ' ' + y, L + 4, 41, 70);

    // Tabelle
    const T = 48, HH = 10, RH = 5.1;
    const widths = [10, 19, 19, 17, 26];
    widths.push(W - widths.reduce((a, b) => a + b, 0));
    const xs = [L]; widths.forEach((w) => xs.push(xs[xs.length - 1] + w));
    const tableH = HH + 31 * RH;

    for (let d = n + 1; d <= 31; d++) { // nicht vorhandene Tage grau
      doc.setFillColor(225, 225, 225);
      doc.rect(L, T + HH + (d - 1) * RH, W, RH, 'F');
    }
    doc.rect(L, T, W, tableH);
    for (let i = 1; i < xs.length - 1; i++) doc.line(xs[i], T, xs[i], T + tableH);
    for (let r = 0; r < 31; r++) doc.line(L, T + HH + r * RH, R, T + HH + r * RH);

    const heads = [['Tag'], ['Beginn', 'Uhrzeit'], ['Pause', 'Dauer Std.'], ['Ende', 'Uhrzeit'], ['Dauer: Summe', 'in Stunden'], ['Bemerkung']];
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
    heads.forEach((h, i) => h.forEach((t, j) => doc.text(t, xs[i] + 1.5, T + 4 + j * 3.6)));

    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    for (let d = 1; d <= 31; d++) {
      const top = T + HH + (d - 1) * RH;
      const by = top + RH - 1.5;
      doc.text(d + '.', xs[0] + 1.5, by);
      if (d > n) continue;
      const i = dayInfo(y, m, d);
      const e = i.e;
      const cx = (k) => (xs[k] + xs[k + 1]) / 2;
      const taetW = widths[5] - 3;
      if (e && (e.typ || 'arbeit') === 'arbeit') {
        if (e.beginn) doc.text(e.beginn, cx(1), by, { align: 'center' });
        if ((e.beginn && e.ende) || e.pauseMin) doc.text(fmtH(e.pauseMin || 0), cx(2), by, { align: 'center' });
        if (e.ende) doc.text(e.ende, cx(3), by, { align: 'center' });
        if (e.beginn && e.ende) doc.text(fmtH(i.min), cx(4), by, { align: 'center' });
        if (e.taetigkeit) fitCellText(doc, e.taetigkeit, xs[5] + 1.5, top, RH, taetW);
        else if (i.isHol) holText(doc, i.hname || 'Feiertag', xs[5] + 1.5, by);
      } else if (e) {
        const label = e.typ === 'urlaub' ? 'Urlaub' : 'Abwesend';
        fitCellText(doc, e.taetigkeit ? label + ' – ' + e.taetigkeit : label, xs[5] + 1.5, top, RH, taetW);
      } else if (i.isHol) {
        holText(doc, i.hname || 'Feiertag', xs[5] + 1.5, by);
      }
    }

    // Summen
    const FY = T + tableH + 9;
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Summe:', 74, FY);
    doc.setFont('helvetica', 'normal');
    doc.text(fv.summe, 101, FY, { align: 'center' });
    doc.line(88, FY + 0.9, 114, FY + 0.9);
    doc.line(88, FY + 1.6, 114, FY + 1.6);

    doc.setFontSize(9);
    const RX = 120;
    doc.setFont('helvetica', 'bold');
    const so1 = RX + doc.getTextWidth('Sonntagsstd.:') + 15.5;
    valueOnLine(doc, 'Sonntagsstd.:', fv.sonntag, RX, FY, so1);
    valueOnLine(doc, 'Feiertagsstd.:', fv.feiertag, so1 + 2.5, FY, R);
    valueOnLine(doc, 'Gearbeitete Tage:', fv.tage, RX, FY + 8, R);
    valueOnLine(doc, 'Genommener Urlaub:', fv.urlaub, RX, FY + 16, R);

    // Unterschriften
    const crop = await cropSignature(rec.signature);
    const SY1 = 260, SY2 = 281;
    doc.line(L, SY1, 124, SY1);
    doc.line(L, SY2, 124, SY2);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5);
    [SY1, SY2].forEach((yy, k) => {
      doc.text('Datum', L + 2, yy + 3.5);
      doc.text(k === 0 ? 'Unterschrift des Arbeitnehmers' : 'Unterschrift des Arbeitgebers', 66, yy + 3.5);
    });
    if (crop) {
      doc.setFontSize(10); doc.setFont('helvetica', 'normal');
      if (rec.signDate) doc.text(deDate(rec.signDate), L + 2, SY1 - 1.5);
      const bw = 56, bh = 14;
      const sc = Math.min(bw / crop.w, bh / crop.h);
      const w = crop.w * sc, h = crop.h * sc;
      doc.addImage(crop.url, 'PNG', 66, SY1 - 0.5 - h, w, h);
    }

    const safeName = (s.name || '').trim().replace(/[^\wäöüÄÖÜß-]+/g, '_');
    const name = 'Stundenzettel_' + y + '-' + pad(m) + (safeName ? '_' + safeName : '') + '.pdf';
    return { blob: doc.output('blob'), name };
  }
  function holText(doc, text, x, y) {
    doc.setTextColor(110); doc.setFont('helvetica', 'italic');
    doc.text(text, x, y);
    doc.setTextColor(0); doc.setFont('helvetica', 'normal');
  }

  // ---------- Teilen / Herunterladen ----------
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }
  // Liefert false, wenn das Teilen abgebrochen wurde, sonst true.
  async function shareOrDownload(blob, name, type) {
    const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; console.warn(e); }
    }
    download(blob, name);
    return true;
  }

  // ---------- Monat abschließen ----------
  const dlgExport = $('#dlgExport');
  let pdfPromise = null, pdfTimer = null;
  function invalidatePdf() {
    pdfPromise = null;
    clearTimeout(pdfTimer);
    pdfTimer = setTimeout(() => { if (dlgExport.open) getPdf(); }, 400);
  }
  // PDF vorab erzeugen, damit "Senden" direkt aus dem Tipp heraus teilen kann (iOS verlangt das)
  function getPdf() { return pdfPromise || (pdfPromise = buildPdf(curY, curM)); }

  function fillOverrides() {
    const v = footerVals(curY, curM);
    dlgExport.querySelectorAll('[data-ov]').forEach((inp) => { inp.value = v[inp.dataset.ov]; });
  }
  function renderWarnings() {
    const warn = [];
    if (!db.settings.name.trim()) warn.push(t('warnName'));
    if (!db.settings.firma.trim()) warn.push(t('warnFirma'));
    for (let d = 1; d <= daysIn(curY, curM); d++) {
      const e = entry(curY, curM, d);
      if (e && (e.typ || 'arbeit') === 'arbeit' && !!e.beginn !== !!e.ende) {
        warn.push(e.beginn ? t('warnNoEnd', d) : t('warnNoStart', d));
      }
    }
    const rec = getMonth(curY, curM);
    if (!rec || !rec.signature) warn.push(t('warnUnsigned'));
    const ov = (rec && rec.overrides) || {};
    const calc = computeTotals(curY, curM);
    OV_KEYS.forEach((k) => {
      if (ov[k] != null) warn.push(t('warnOverride', t('ov' + k[0].toUpperCase() + k.slice(1)), ov[k], calc[k]));
    });
    const box = $('#exportWarn');
    box.textContent = '';
    box.classList.toggle('hidden', warn.length === 0);
    if (warn.length) {
      const ul = document.createElement('ul');
      warn.forEach((w) => { const li = document.createElement('li'); li.textContent = w; ul.append(li); });
      box.append(ul);
    }
  }
  function openExport() {
    const rec = ensureMonth(curY, curM);
    $('#exportTitle').textContent = t('monthTitle', curM, curY);
    fillOverrides();
    // Solange nicht unterschrieben ist, gilt das heutige Datum (nicht das Datum des ersten Öffnens).
    if (!rec.signature || !rec.signDate) rec.signDate = isoLocal(new Date());
    $('#fSignDate').value = rec.signDate;
    renderWarnings();
    $('#exportBackup').classList.add('hidden');
    pdfPromise = null;
    dlgExport.showModal();
    requestAnimationFrame(() => { sig.load(rec.signature); getPdf(); });
  }
  sig.onChange = (url) => {
    const rec = ensureMonth(curY, curM);
    if (url && !rec.signature) { // neue Unterschrift → Datum = heute
      rec.signDate = isoLocal(new Date());
      $('#fSignDate').value = rec.signDate;
    }
    rec.signature = url;
    save(); renderWarnings(); invalidatePdf();
  };

  // ---------- Einstellungen ----------
  const dlgSettings = $('#dlgSettings');
  function fillSettings() {
    $('#sName').value = db.settings.name;
    $('#sFirma').value = db.settings.firma;
    $('#sMariae').checked = db.settings.mariaHimmelfahrt;
    $('#sFriedensfest').checked = db.settings.friedensfest;
  }
  function openSettings() { fillSettings(); dlgSettings.showModal(); }

  // ---------- Hell / Dunkel ----------
  function applyTheme(dark) {
    if (dark) document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    $('#themeColor').content = dark ? '#2f6aa3' : '#1f4e79';
    const b = $('#btnTheme');
    b.setAttribute('aria-pressed', String(dark));
    b.title = dark ? t('themeToLight') : t('themeToDark');
  }
  function toggleTheme() {
    const dark = document.documentElement.dataset.theme !== 'dark';
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) { console.warn(e); }
    applyTheme(dark);
  }
  applyTheme(localStorage.getItem(THEME_KEY) === 'dark');

  // ---------- Sprache anwenden ----------
  function applyStaticTexts() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('input[name=lang]').forEach((r) => { r.checked = r.value === lang; });
  }
  function setLang(v) {
    if (!LANGS.includes(v)) return;
    lang = v;
    try { localStorage.setItem(LANG_KEY, v); } catch (e) { console.warn(e); }
    applyStaticTexts();
    applyTheme(document.documentElement.dataset.theme === 'dark'); // Titel des Knopfs
    renderAll();
  }
  applyStaticTexts();
  $('#appVersion').textContent = APP_VERSION;
  function settingsChanged() {
    db.settings.name = $('#sName').value.trim();
    db.settings.firma = $('#sFirma').value.trim();
    db.settings.mariaHimmelfahrt = $('#sMariae').checked;
    db.settings.friedensfest = $('#sFriedensfest').checked;
    if (db.settings.name && db.settings.firma) $('#setupHint').classList.add('hidden');
    holCache = {};
    save(); renderAll();
  }
  // Sicherung immer nur speichern, nie über das Teilen-Menü
  function backup() {
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
    download(blob, 'Stundenzettel-Sicherung_' + isoLocal(new Date()) + '.json');
    markBackup();
  }
  function markBackup() {
    try { localStorage.setItem(BACKUP_KEY, String(Date.now())); } catch (e) { console.warn(e); }
    renderBackupHint();
  }
  function hasEntries() {
    return Object.values(db.months).some((r) => r && r.days && Object.keys(r.days).length > 0);
  }
  function renderBackupHint() {
    const ts = Number(localStorage.getItem(BACKUP_KEY)) || 0;
    const age = ts ? Math.floor((Date.now() - ts) / 86400000) : null;
    const show = hasEntries() && (age === null || age >= BACKUP_REMIND_DAYS);
    $('#backupHint').classList.toggle('hidden', !show);
    if (show) {
      $('#backupHintText').textContent = age === null
        ? t('backupNever')
        : t('backupAge', age);
    }
  }
  function restore(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data || typeof data.months !== 'object') throw new Error(t('notABackup'));
        if (!confirm(t('confirmRestore'))) return;
        data.settings = Object.assign({}, DEFAULT_SETTINGS, data.settings || {});
        db = data; holCache = {};
        save(); fillSettings();
        markBackup(); // die Daten entsprechen jetzt einer vorhandenen Sicherungsdatei
        renderAll();
        alert(t('restored'));
      } catch (e) { alert(t('readError', e.message)); }
    };
    r.readAsText(file);
  }

  // ---------- Ereignisse ----------
  $('#prev').addEventListener('click', () => { curM--; if (curM < 1) { curM = 12; curY--; } renderAll(); window.scrollTo(0, 0); });
  $('#next').addEventListener('click', () => { curM++; if (curM > 12) { curM = 1; curY++; } renderAll(); window.scrollTo(0, 0); });
  $('#btnSettings').addEventListener('click', openSettings);
  $('#btnTheme').addEventListener('click', toggleTheme);
  $('#btnExport').addEventListener('click', openExport);
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $('#' + b.dataset.close).close()));

  $('#daySave').addEventListener('click', saveDay);
  $('#btnDelete').addEventListener('click', deleteDay);
  $('#btnCopyPrev').addEventListener('click', copyPrev);
  dlgDay.querySelectorAll('input[name=typ]').forEach((r) => r.addEventListener('change', updateDayForm));
  [fBeginn, fEnde, fPause].forEach((el) => el.addEventListener('input', updateDayForm));
  document.querySelectorAll('[data-now]').forEach((b) => b.addEventListener('click', () => {
    const d = new Date();
    $('#' + b.dataset.now).value = pad(d.getHours()) + ':' + pad(d.getMinutes());
    updateDayForm();
  }));
  document.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => {
    $('#' + b.dataset.clear).value = '';
    updateDayForm();
  }));
  [fBeginn, fEnde].forEach((el) => {
    el.addEventListener('click', () => tp.open(el));
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tp.open(el); }
    });
  });
  document.querySelectorAll('#pauseChips .chip').forEach((b) => b.addEventListener('click', () => {
    fPause.value = b.dataset.min; updateDayForm();
  }));

  dlgExport.querySelectorAll('[data-ov]').forEach((inp) => inp.addEventListener('input', () => {
    const rec = ensureMonth(curY, curM);
    const k = inp.dataset.ov;
    const computed = computeTotals(curY, curM)[k];
    const v = inp.value.trim();
    if (v === '' || v === computed) delete rec.overrides[k]; else rec.overrides[k] = v;
    save(); renderSummary(); renderWarnings(); invalidatePdf();
  }));
  $('#btnRecalc').addEventListener('click', () => {
    ensureMonth(curY, curM).overrides = {};
    save(); fillOverrides(); renderSummary(); renderWarnings(); invalidatePdf();
  });
  $('#fSignDate').addEventListener('change', (ev) => {
    ensureMonth(curY, curM).signDate = ev.target.value || null;
    save(); invalidatePdf();
  });
  $('#btnSigClear').addEventListener('click', () => {
    sig.clear();
    ensureMonth(curY, curM).signature = null;
    save(); renderWarnings(); invalidatePdf();
  });
  $('#btnShare').addEventListener('click', async () => {
    const { blob, name } = await getPdf();
    // Nach dem Senden die Sicherung anbieten (eigener Knopf, weil der Tipp fürs Teilen schon verbraucht ist)
    if (await shareOrDownload(blob, name, 'application/pdf')) $('#exportBackup').classList.remove('hidden');
  });
  $('#btnExportBackup').addEventListener('click', () => {
    backup();
    $('#exportBackup').classList.add('hidden');
  });
  $('#btnDownload').addEventListener('click', async () => { const { blob, name } = await getPdf(); download(blob, name); });
  $('#btnPreview').addEventListener('click', async () => {
    const w = window.open('', '_blank');
    const { blob } = await getPdf();
    const url = URL.createObjectURL(blob);
    if (w) w.location.href = url; else location.href = url;
  });
  dlgExport.addEventListener('close', renderAll);

  ['sName', 'sFirma'].forEach((id) => $('#' + id).addEventListener('change', settingsChanged));
  ['sMariae', 'sFriedensfest'].forEach((id) => $('#' + id).addEventListener('change', settingsChanged));
  document.querySelectorAll('input[name=lang]').forEach((r) => r.addEventListener('change', () => setLang(r.value)));
  $('#btnBackup').addEventListener('click', backup);
  $('#btnBackupHint').addEventListener('click', backup);
  $('#btnRestore').addEventListener('click', () => $('#fileRestore').click());
  $('#fileRestore').addEventListener('change', (ev) => { if (ev.target.files[0]) restore(ev.target.files[0]); ev.target.value = ''; });

  window.addEventListener('resize', () => {
    if (dlgExport.open) sig.load((getMonth(curY, curM) || {}).signature);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlgDay.open) renderAll(); });

  dlgSettings.addEventListener('close', settingsChanged);

  // ---------- Start ----------
  // Firmenname aus dem Link übernehmen (#firma=...). Der Teil nach "#" wird nie an den Server gesendet.
  try {
    const firma = new URLSearchParams(location.hash.slice(1)).get('firma');
    if (firma && firma.trim() && firma.trim() !== db.settings.firma) {
      db.settings.firma = firma.trim();
      save();
    }
  } catch (e) { console.warn(e); }

  renderAll();
  const todayRow = document.getElementById('today');
  if (todayRow) todayRow.scrollIntoView({ block: 'center' });

  // Erster Start: Name/Firma fehlen → Einstellungen mit Hinweis öffnen
  if (!db.settings.name.trim() || !db.settings.firma.trim()) {
    $('#setupHint').classList.remove('hidden');
    openSettings();
  }

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  }
})();
