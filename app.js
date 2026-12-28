const SPORTS = {
  swim:     { emoji: '🏊', label: 'Swim',     color: '#0284c7', glow: 'rgba(2,132,199,0.15)'   },
  bike:     { emoji: '🚴', label: 'Bike',     color: '#16a34a', glow: 'rgba(22,163,74,0.15)'   },
  run:      { emoji: '🏃', label: 'Run',      color: '#ea580c', glow: 'rgba(234,88,12,0.15)'   },
  strength: { emoji: '💪', label: 'Strength', color: '#7c3aed', glow: null                      },
  rest:     { emoji: '😴', label: 'Rest',     color: '#94a3b8', glow: null                      },
  race:     { emoji: '🏁', label: 'Race Day', color: '#dc2626', glow: 'rgba(220,38,38,0.2)'    },
};

const DAYS      = ['mon','tue','wed','thu','fri','sat','sun'];
const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const RECOVERY_WEEKS = new Set([4, 8, 12, 16, 20]);

// ── Acronym expansion ─────────────────────────────────────────────────

function expandAcronyms(text) {
  return text
    .replace(/\bWU\b/g,     '<abbr title="Warm-Up">WU</abbr>')
    .replace(/\bCD\b/g,     '<abbr title="Cool-Down">CD</abbr>')
    .replace(/\bbrick\b/gi, '<abbr title="Bike-to-run transition workout — jog immediately off the bike to train running on tired legs">brick</abbr>');
}

// ── Date utilities ────────────────────────────────────────────────────

function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatShortDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatLongDate(date) {
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function formatDateRange(startStr, endStr) {
  const s = parseDate(startStr);
  const e = parseDate(endStr);
  const sm = s.toLocaleDateString('en-US', { month: 'short' });
  const em = e.toLocaleDateString('en-US', { month: 'short' });
  return sm === em
    ? `${sm} ${s.getDate()}–${e.getDate()}`
    : `${formatShortDate(s)} – ${formatShortDate(e)}`;
}

function formatMinutes(mins) {
  if (!mins) return '';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function totalWeekMinutes(week) {
  return DAYS.reduce((sum, key) => sum + (week.days[key]?.minutes || 0), 0)
    + (week.floatingStrength?.minutes || 0);
}

function getToday() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function findCurrentWeek(weeks) {
  const today = getToday();
  for (const week of weeks) {
    if (today >= parseDate(week.startDate) && today <= parseDate(week.endDate)) return week;
  }
  if (today < parseDate(weeks[0].startDate)) return weeks[0];
  return weeks[weeks.length - 1];
}

function getTodayDayKey(week) {
  const today   = getToday();
  const wStart  = parseDate(week.startDate);
  const diff    = Math.round((today - wStart) / 86400000);
  if (diff < 0 || diff > 6) return null;
  return DAYS[diff];
}

// ── Countdown ─────────────────────────────────────────────────────────

function renderCountdown(race) {
  const el = document.getElementById('countdown');
  const raceDate = parseDate(race.date);
  raceDate.setHours(7, 30, 0, 0);

  function tick() {
    const diff = raceDate - Date.now();
    if (diff <= 0) {
      el.innerHTML = `<div class="countdown-inner"><span class="countdown-race-name">🏁 Race Day!</span></div>`;
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);

    el.innerHTML = `
      <div class="countdown-inner">
        <span class="countdown-race-name">🏁 ${race.name}</span>
        <div class="countdown-units">
          <div class="countdown-unit"><span class="cu-num">${d}</span><span class="cu-label">days</span></div>
          <span class="countdown-sep">:</span>
          <div class="countdown-unit"><span class="cu-num">${String(h).padStart(2,'0')}</span><span class="cu-label">hrs</span></div>
          <span class="countdown-sep">:</span>
          <div class="countdown-unit"><span class="cu-num">${String(m).padStart(2,'0')}</span><span class="cu-label">min</span></div>
          <span class="countdown-sep">:</span>
          <div class="countdown-unit"><span class="cu-num">${String(s).padStart(2,'0')}</span><span class="cu-label">sec</span></div>
        </div>
      </div>
    `;
  }

  tick();
  setInterval(tick, 1000);
}

// ── Render day detail card ────────────────────────────────────────────

function renderDayDetail(week, dayKey) {
  const section  = document.getElementById('today-section');
  const today    = getToday();
  const todayKey = getTodayDayKey(week);

  if (!dayKey) {
    section.innerHTML = '';
    return;
  }

  const dayIndex = DAYS.indexOf(dayKey);
  const wStart   = parseDate(week.startDate);
  const dayDate  = new Date(wStart.getFullYear(), wStart.getMonth(), wStart.getDate() + dayIndex);
  const isToday  = dayKey === todayKey;

  const session  = week.days[dayKey];
  const sp       = SPORTS[session.sport] || SPORTS.rest;
  const isRest   = session.sport === 'rest';
  const strength = week.floatingStrength;

  const headerLabel = isToday
    ? `Today · ${formatLongDate(today)}`
    : `${DAY_NAMES[dayIndex]} · ${formatLongDate(dayDate)}`;

  if (isRest) {
    section.innerHTML = `
      <div class="today-rest-card">
        <span class="today-rest-emoji">${sp.emoji}</span>
        <div class="today-rest-info">
          <span class="today-label">${headerLabel}</span>
          <p>${session.instructions}</p>
        </div>
      </div>
    `;
    return;
  }

  let metaParts = [];
  if (session.minutes) metaParts.push(`up to ${session.minutes} min`);
  if (session.yards)   metaParts.push(`${session.yards} yd`);
  const meta = metaParts.join(' · ');

  const strengthHtml = (strength && strength.minutes > 0) ? `
    <div class="today-strength">
      <span class="today-strength-emoji">💪</span>
      <div class="today-strength-text">
        <span class="today-strength-label">Floating strength · ${strength.minutes} min</span>
        — ${expandAcronyms(strength.instructions)}
      </div>
    </div>
  ` : '';

  section.innerHTML = `
    <div class="today-card" style="--sport-color:${sp.color};--sport-glow:${sp.glow || 'transparent'}">
      <div class="today-card-header">
        <span class="today-label">${headerLabel}</span>
      </div>
      <div class="today-card-body">
        <div class="today-sport-row">
          <span class="today-emoji">${sp.emoji}</span>
          <div class="today-sport-info">
            <span class="today-sport-name">${sp.label}</span>
            ${meta ? `<span class="today-sport-meta">${meta}</span>` : ''}
          </div>
        </div>
        <div class="today-instructions">${expandAcronyms(session.instructions)}</div>
        ${strengthHtml}
      </div>
    </div>
  `;
}

// ── Render weekly grid ────────────────────────────────────────────────

function renderWeekGrid(week, activeDayKey, onSelect) {
  document.getElementById('week-meta').innerHTML = `
    <div class="week-label-row">
      <span class="week-badge">Week ${week.week} of 23</span>
      <span class="week-dates-text">${formatDateRange(week.startDate, week.endDate)}</span>
    </div>
    <div class="week-focus-text">${week.focus}</div>
  `;

  const pct = ((week.week - 1) / 23) * 100;
  document.getElementById('progress-fill').style.width = `${Math.max(pct, 1)}%`;
  document.getElementById('progress-label').textContent = `Week ${week.week} / 23`;

  const grid  = document.getElementById('day-grid');
  const today = getToday();
  const wStart = parseDate(week.startDate);

  grid.innerHTML = '';

  DAYS.forEach((dayKey, i) => {
    const dayDate  = new Date(wStart.getFullYear(), wStart.getMonth(), wStart.getDate() + i);
    const isToday  = dayDate.getTime() === today.getTime();
    const isActive = dayKey === activeDayKey;
    const session  = week.days[dayKey] || { sport: 'rest', minutes: 0 };
    const sp       = SPORTS[session.sport] || SPORTS.rest;
    const isRest   = session.sport === 'rest';

    const card = document.createElement('div');
    card.className = `day-card${isToday ? ' today' : ''}${isRest ? ' rest-day' : ''}${isActive ? ' selected' : ''}`;

    if (isToday) {
      card.style.setProperty('--today-color', sp.color);
      if (sp.glow) card.style.setProperty('--today-glow', sp.glow);
    }

    let durationStr = session.minutes ? formatMinutes(session.minutes) : '';
    if (session.yards) durationStr += ` · ${session.yards}y`;

    card.innerHTML = `
      <div class="day-name">${DAY_NAMES[i]}</div>
      <div class="day-date">${formatShortDate(dayDate)}</div>
      ${isToday ? '<span class="today-pill">Today</span>' : ''}
      <div class="session ${session.sport}">
        <div class="session-top">
          <span class="session-emoji">${sp.emoji}</span>
          <span class="session-label">${sp.label}</span>
        </div>
        ${durationStr ? `<span class="session-duration">${durationStr}</span>` : ''}
      </div>
    `;

    card.addEventListener('click', () => onSelect(dayKey));
    grid.appendChild(card);
  });
}

// ── Render full schedule list ─────────────────────────────────────────

function renderFullSchedule(weeks, currentWeek) {
  const list = document.getElementById('schedule-list');
  list.innerHTML = '';

  weeks.forEach(week => {
    const isCurrent  = week.week === currentWeek.week;
    const isRecovery = RECOVERY_WEEKS.has(week.week);
    const total      = totalWeekMinutes(week);

    const sportIcons = DAYS.map(key => {
      const s = week.days[key];
      return SPORTS[s?.sport]?.emoji || '😴';
    }).join('');

    const row = document.createElement('div');
    row.className = `week-row${isCurrent ? ' current' : ''}${isRecovery ? ' recovery' : ''}`;
    if (isCurrent) row.dataset.current = 'true';

    row.innerHTML = `
      <span class="week-num">Wk ${week.week}</span>
      <span class="week-row-dates">${formatDateRange(week.startDate, week.endDate)}</span>
      <span class="week-row-focus">${week.focus}</span>
      <span class="week-row-sports">${sportIcons}</span>
      <span class="week-row-total">${formatMinutes(total)}</span>
    `;

    list.appendChild(row);
  });
}

// ── Boot ──────────────────────────────────────────────────────────────

async function init() {
  const { race, weeks } = await fetch('schedule.json').then(r => r.json());

  const current   = findCurrentWeek(weeks);
  let selectedDay = getTodayDayKey(current) || DAYS[0];

  renderCountdown(race);
  renderDayDetail(current, selectedDay);
  renderWeekGrid(current, selectedDay, (dayKey) => {
    selectedDay = dayKey;
    renderDayDetail(current, dayKey);
    document.querySelectorAll('#day-grid .day-card').forEach((card, i) => {
      card.classList.toggle('selected', DAYS[i] === dayKey);
    });
  });
  renderFullSchedule(weeks, current);

  const btn     = document.getElementById('toggle-btn');
  const section = document.getElementById('full-schedule');
  let expanded  = false;

  btn.addEventListener('click', () => {
    expanded = !expanded;
    section.classList.toggle('hidden', !expanded);
    btn.textContent = expanded ? 'Hide schedule ↑' : 'View full schedule ↓';

    if (expanded) {
      const currentRow = section.querySelector('[data-current="true"]');
      if (currentRow) {
        setTimeout(() => currentRow.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
      }
    }
  });
}

init();
