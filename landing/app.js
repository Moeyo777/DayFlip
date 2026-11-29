// 데이플립 랜딩: 날짜·시계 채우기와 화면에 들어올 때만 도는 모션
(() => {
  const ACCENT = '#e30000';
  const SAT = '#0066cc';
  const LOOP_MS = 1800;
  const KEY_PRESS_MS = 260;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');

  let lunarFmt = null;
  try {
    lunarFmt = new Intl.DateTimeFormat('ko-KR-u-ca-dangi', { month: 'long', day: 'numeric' });
  } catch (e) {
    lunarFmt = null; // 음력 달력을 모르는 브라우저는 음력 줄을 비운다
  }

  const info = (d) => {
    const w = d.getDay();
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      weekday: d.toLocaleDateString('ko-KR', { weekday: 'long' }),
      color: w === 0 ? ACCENT : w === 6 ? SAT : '#1d1d1f',
      doy: Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 864e5),
      lunar: lunarFmt ? '음력 ' + lunarFmt.format(d) : ''
    };
  };

  // [data-d="today.day"] 같은 자리에 값을, [data-c="today"]에 요일 색을 넣는다
  const fill = () => {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    const msLeft = new Date(y, m, d + 1) - now;
    const vals = {
      today: info(now),
      yday: info(new Date(y, m, d - 1)),
      tmrw: info(new Date(y, m, d + 1)),
      time: pad(now.getHours()) + ':' + pad(now.getMinutes()),
      left: Math.floor(msLeft / 36e5) + '시간 ' + pad(Math.floor((msLeft % 36e5) / 6e4)) + '분'
    };
    $$('[data-d]').forEach((el) => {
      const v = el.dataset.d.split('.').reduce((o, k) => (o == null ? o : o[k]), vals);
      el.textContent = v == null ? '' : v;
    });
    $$('[data-c]').forEach((el) => { el.style.color = vals[el.dataset.c].color; });
    return now;
  };

  const startClock = () => {
    fill();
    $('#left-line').hidden = false;
    setInterval(fill, 10000);
  };

  // 푸터 위 띠: 오늘부터 21일, 끊김 없이 돌도록 두 번 이어 붙임
  const buildStrip = () => {
    const now = new Date();
    const cards = Array.from({ length: 21 }, (_, i) => {
      const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const w = t.getDay();
      const today = i === 0;
      const bg = today ? '#fff' : '#141414';
      const soft = today ? '#6e6e73' : '#98989d';
      const color = today
        ? (w === 0 ? ACCENT : w === 6 ? SAT : '#1d1d1f')
        : (w === 0 ? '#ff453a' : w === 6 ? '#2997ff' : '#f5f5f7');
      const label = today ? '오늘' : (t.getMonth() + 1) + '월 · ' + '일월화수목금토'[w];
      return '<div style="flex:none;width:88px;margin-right:12px;box-sizing:border-box;border-radius:16px;background:' + bg + ';padding:12px 0 14px;text-align:center">'
        + '<div style="font-size:12px;font-weight:600;color:' + soft + '">' + label + '</div>'
        + '<div style="margin-top:6px;font-size:40px;font-weight:800;letter-spacing:-.05em;line-height:1;color:' + color + '">' + t.getDate() + '</div></div>';
    }).join('');
    $('#marq').innerHTML = cards + cards;
  };

  // 검은 띠: 어제 종이 찢기 / 다시 걸기
  const setupBand = () => {
    const btn = $('#band-btn');
    const sheet = $('#band-sheet');
    let torn = false;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      torn = !torn;
      sheet.classList.remove('tear', 'rehang');
      sheet.classList.add(torn ? 'tear' : 'rehang');
      btn.textContent = torn ? '어제 종이 다시 걸기' : '어제 종이 찢기';
    });
  };

  // 기능1: 0 음력, 1 n번째 날, 2 시계, 3 날씨, 4 다크 모드
  const f1 = { i: -1, manual: false };
  const setF1 = (i) => {
    f1.i = i;
    $('.f1card').classList.toggle('dark', i === 4);
    $$('[data-spot]').forEach((el) => el.classList.toggle('on', Number(el.dataset.spot) === i));
    $$('[data-chip]').forEach((el) => el.setAttribute('aria-pressed', String(Number(el.dataset.chip) === i)));
  };
  const setupChips = () => {
    $$('[data-chip]').forEach((el) => {
      const pick = () => { f1.manual = true; setF1(Number(el.dataset.chip)); };
      ['click', 'mouseenter', 'focus'].forEach((ev) => el.addEventListener(ev, pick));
    });
  };

  // 공휴일 주간이 보이면 연휴를 물들이고 D-day를 32에서 25까지 센다
  const revealWeek = () => {
    $('[data-watch="week"]').classList.add('lit');
    if (reduced) return;
    const badge = $('#dd-badge');
    let dd = 32;
    badge.textContent = 'D-' + dd;
    const count = setInterval(() => {
      dd -= 1;
      badge.textContent = 'D-' + dd;
      if (dd <= 25) clearInterval(count);
    }, 110);
  };

  const vis = {};
  const keys = { i: -1, release: 0 };
  const tick = () => {
    if (reduced) return;
    if (vis.f1 && !f1.manual) setF1((f1.i + 1) % 5);
    if (vis.keys) {
      keys.i = (keys.i + 1) % 3;
      const caps = $$('.cap');
      const cards = $$('.keycard');
      caps.forEach((c, n) => c.classList.toggle('on', n === keys.i));
      cards.forEach((c, n) => c.classList.toggle('act', n === keys.i));
      clearTimeout(keys.release);
      keys.release = setTimeout(() => caps.forEach((c) => c.classList.remove('on')), KEY_PRESS_MS);
    }
  };

  const onSeen = (key, el, seen) => {
    if (key === 'hero' || key === 'week') {
      if (!seen) return;
      io && io.unobserve(el);
      if (key === 'hero') $('#yday-sheet').classList.add('tear-hero');
      else revealWeek();
      return;
    }
    vis[key] = seen;
    if (key === 'priv' || key === 'marq') el.classList.toggle('idle', !seen);
    if (key === 'keys' && !seen) $$('.keycard').forEach((c) => c.classList.remove('act'));
  };

  let io = null;
  const watchSections = () => {
    const els = $$('[data-watch]');
    if (typeof IntersectionObserver === 'undefined') {
      // 관찰을 못 하면 결과 상태로 바로
      $('#yday-sheet').hidden = true;
      els.forEach((el) => onSeen(el.dataset.watch, el, true));
      return;
    }
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => onSeen(e.target.dataset.watch, e.target, e.isIntersecting));
    }, { threshold: 0.35 });
    els.forEach((el) => io.observe(el));
  };

  startClock();
  buildStrip();
  setupBand();
  setupChips();
  $('#yday-sheet').hidden = false;
  watchSections();
  setInterval(tick, LOOP_MS);
})();
