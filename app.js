const SPORTS = {
  swim:     { emoji: '🏊', label: 'Swim',     color: '#38bdf8', glow: 'rgba(56,189,248,0.25)'  },
  bike:     { emoji: '🚴', label: 'Bike',     color: '#4ade80', glow: 'rgba(74,222,128,0.25)'  },
  run:      { emoji: '🏃', label: 'Run',      color: '#fb923c', glow: 'rgba(251,146,60,0.25)'  },
  strength: { emoji: '💪', label: 'Strength', color: '#c084fc', glow: 'rgba(192,132,252,0.25)' },
  rest:     { emoji: '😴', label: 'Rest',     color: '#4b5563', glow: null                      },
  race:     { emoji: '🏁', label: 'Race Day', color: '#f87171', glow: 'rgba(248,113,113,0.35)'  },
};

const DAYS      = ['mon','tue','wed','thu','fri','sat','sun'];
const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

// Weeks that are explicitly recovery weeks
const RECOVERY_WEEKS = new Set([4, 8, 12, 16, 20]);

function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatShortDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateRange(startStr, endStr) {
  const s = parseDate(startStr);
  const e = parseDate(endStr);
  const sm = s.toLocaleDateString('en-US', { month: 'short' });
  const em = e.toLocaleDateString('en-US', { month: 'short' });
  if (sm === em) {
    return `${sm} ${s.getDate()}–${e.getDate()}`;
  }
  return `${formatShortDate(s)} – ${formatShortDate(e)}`;
}

function formatMinutes(mins) {
  if (!mins) return '';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function totalWeekMinutes(week) {
  return DAYS.reduce((sum, key) => {
    return sum + (week.days[key] || []).reduce((s, s2) => s + (s2.minutes || 0), 0);
  }, 0);
}

function getToday() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function findCurrentWeek(weeks) {
  const today = getToday();
  for (const week of weeks) {
    if (today >= parseDate(week.startDate) && today <= parseDate(week.endDate)) {
      return week;
    }
  }
  // Before training starts → show week 1
  if (today < parseDate(weeks[0].startDate)) return weeks[0];
  // After training ends → show last week
  return weeks[weeks.length - 1];
}

// Pick the dominant sport color for a day (ignoring rest/strength as secondary)
function primarySportForDay(sessions) {
  const primary = sessions.find(s => s.sport !== 'strength' && s.sport !== 'rest');
  return primary ? primary.sport : (sessions[0]?.sport || 'swim');
}

function renderCurrentWeek(week, totalWeeks) {
  // ── Week meta header ──
  document.getElementById('week-meta').innerHTML = `
    <div class="week-label-row">
      <span class="week-badge">Week ${week.week} of ${totalWeeks}</span>
      <span class="week-dates-text">${formatDateRange(week.startDate, week.endDate)}</span>
    </div>
    <div class="week-focus-text">${week.focus}</div>
  `;

  // ── Progress bar ──
  const pct = ((week.week - 1) / totalWeeks) * 100;
  document.getElementById('progress-fill').style.width = `${Math.max(pct, 1)}%`;
  document.getElementById('progress-label').textContent = `Week ${week.week} / ${totalWeeks}`;

  // ── Day cards ──
  const grid   = document.getElementById('day-grid');
  const today  = getToday();
  const wStart = parseDate(week.startDate);

  grid.innerHTML = '';

  DAYS.forEach((dayKey, i) => {
    const dayDate  = new Date(wStart.getFullYear(), wStart.getMonth(), wStart.getDate() + i);
    const isToday  = dayDate.getTime() === today.getTime();
    const sessions = week.days[dayKey] || [{ sport: 'rest', minutes: 0 }];
    const isRest   = sessions.length === 1 && sessions[0].sport === 'rest';

    const card = document.createElement('div');
    card.className = `day-card${isToday ? ' today' : ''}${isRest ? ' rest-day' : ''}`;

    if (isToday) {
      const sport = primarySportForDay(sessions);
      const sp    = SPORTS[sport] || SPORTS.swim;
      card.style.setProperty('--today-color', sp.color);
      if (sp.glow) card.style.setProperty('--today-glow', sp.glow);
    }

    const sessionsHtml = sessions.map(s => {
      const sp  = SPORTS[s.sport] || SPORTS.rest;
      const dur = s.minutes ? formatMinutes(s.minutes) : '';
      const note = s.note ? ` · ${s.note}` : '';
      return `
        <div class="session ${s.sport}">
          <div class="session-top">
            <span class="session-emoji">${sp.emoji}</span>
            <span class="session-label">${sp.label}</span>
          </div>
          ${dur ? `<span class="session-duration">${dur}${note}</span>` : ''}
        </div>
      `;
    }).join('');

    card.innerHTML = `
      <div class="day-name">${DAY_NAMES[i]}</div>
      <div class="day-date">${formatShortDate(dayDate)}</div>
      ${isToday ? '<span class="today-pill">Today</span>' : ''}
      <div class="sessions">${sessionsHtml}</div>
    `;

    grid.appendChild(card);
  });
}

function renderFullSchedule(weeks, currentWeek) {
  const list = document.getElementById('schedule-list');
  list.innerHTML = '';

  weeks.forEach(week => {
    const isCurrent = week.week === currentWeek.week;
    const isRecovery = RECOVERY_WEEKS.has(week.week);
    const total = totalWeekMinutes(week);

    // One emoji per day showing primary sport
    const sportIcons = DAYS.map(key => {
      const sessions = week.days[key] || [{ sport: 'rest' }];
      const sport    = primarySportForDay(sessions);
      return SPORTS[sport]?.emoji || '😴';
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

async function init() {
  const { weeks } = await fetch('schedule.json').then(r => r.json());

  const current = findCurrentWeek(weeks);
  renderCurrentWeek(current, weeks.length);
  renderFullSchedule(weeks, current);

  // ── Toggle full schedule ──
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
