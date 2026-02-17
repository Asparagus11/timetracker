let activities = [];
let config = {};
let allEntries = [];
let workTimes = [];
let currentCalendarDate = new Date();
let currentStatsYear = new Date().getFullYear();
let currentStatsMonth = 'all';
let translations = {};
let currentLang = localStorage.getItem('language') || 'en';

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
    // Load translations first
    await loadTranslations();
    
    // Set today's date as default
    document.getElementById('selected-date').valueAsDate = new Date();
    
    // Load data
    await loadActivities();
    await loadConfig();
    await loadEntries();
    
    // Setup year selector
    setupYearSelector();
    
    // Setup tabs
    setupTabs();
    
    // Setup modal
    setupModal();
    
    // Apply translations
    applyTranslations();
});

async function loadTranslations() {
    const response = await fetch('/api/translations');
    translations = await response.json();
}

function changeLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('language', lang);
    applyTranslations();
    
    // Update language buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === lang);
    });
    
    // Reload dynamic content
    renderActivityButtons();
    updateHeaderInfo();
    renderCalendar();
    renderStatistics();
    loadEntries();
    populateMonthSelect();
}

function t(key) {
    return translations[currentLang]?.[key] || translations['en']?.[key] || key;
}

function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (el.tagName === 'INPUT' && el.type !== 'button') {
            el.placeholder = t(key);
        } else {
            el.textContent = t(key);
        }
    });
    
    // Update HTML lang attribute
    document.documentElement.lang = currentLang;
    
    // Update title
    document.title = t('app_title');
    
    // Update help button title
    const helpBtn = document.querySelector('.help-btn');
    if (helpBtn) helpBtn.title = t('help');
}

function setupTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`${tabName}-tab`).classList.add('active');
            
            // Load calendar when switching to calendar tab
            if (tabName === 'calendar') {
                renderCalendar();
            }
            
            // Load statistics when switching to summary tab
            if (tabName === 'summary') {
                renderStatistics();
            }
            
            // Load all entries when switching to all-entries tab
            if (tabName === 'all-entries') {
                renderAllEntries();
            }
        });
    });
}

function setupModal() {
    const modal = document.getElementById('entry-modal');
    const closeBtn = document.querySelector('.close');
    
    closeBtn.onclick = () => modal.style.display = 'none';
    window.onclick = (e) => {
        if (e.target === modal) modal.style.display = 'none';
    };
}

async function loadActivities() {
    const response = await fetch('/api/activities');
    const data = await response.json();
    activities = data.activities || [];
    renderActivityButtons();
}

async function loadConfig() {
    const response = await fetch('/api/config');
    config = await response.json();
    updateHeaderInfo();
}

function updateHeaderInfo() {
    const hoursPerWeek = config.hours_per_week || 40;
    const hoursPerDay = config.hours_per_day || (hoursPerWeek / 5);
    
    document.getElementById('header-info').textContent = 
        `${t('work_time')}: ${hoursPerDay}h/${t('per_day')} • ${hoursPerWeek}h/${t('per_week')}`;
}

function renderActivityButtons() {
    const container = document.getElementById('activity-buttons');
    container.innerHTML = '';
    
    // Sort activities by category
    const sortedActivities = [...activities].sort((a, b) => {
        const categoryOrder = { 'Work': 1, 'Meeting': 2, 'Training': 3 };
        const orderA = categoryOrder[a.category] || 99;
        const orderB = categoryOrder[b.category] || 99;
        if (orderA !== orderB) return orderA - orderB;
        return a.name.localeCompare(b.name);
    });
    
    // Regular activities
    sortedActivities.forEach(activity => {
        const btn = document.createElement('button');
        btn.className = `activity-btn category-${activity.category.replace(/\s+/g, '-')}`;
        btn.textContent = activity.name;
        btn.title = activity.namelong || activity.name;
        btn.onclick = () => openEntryModal(activity.name, activity.category, false, activity.namelong);
        container.appendChild(btn);
    });
    
    // Vacation button
    const vacationBtn = document.createElement('button');
    vacationBtn.className = 'activity-btn category-Vacation';
    vacationBtn.textContent = t('vacation');
    vacationBtn.title = t('vacation');
    vacationBtn.onclick = () => openEntryModal(t('vacation'), 'Vacation', true);
    container.appendChild(vacationBtn);
    
    // Sick leave button
    const sickBtn = document.createElement('button');
    sickBtn.className = 'activity-btn category-Sick';
    sickBtn.textContent = t('sick');
    sickBtn.title = t('sick');
    sickBtn.onclick = () => openEntryModal(t('sick'), 'Sick', true);
    container.appendChild(sickBtn);
}

function openEntryModal(activity, category, isVacation, activityLong = null) {
    const modal = document.getElementById('entry-modal');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    
    title.innerHTML = activity + (activityLong ? `<div style="font-size: 0.8em; font-weight: normal; color: #7f8c8d; margin-top: 5px;">${activityLong}</div>` : '');
    
    body.innerHTML = '';
    
    if (isVacation) {
        const label1 = document.createElement('label');
        label1.textContent = t('workdays_count') + ':';
        const input = document.createElement('input');
        input.type = 'number';
        input.id = 'workdays-input';
        input.min = '1';
        input.value = '1';
        const btn = document.createElement('button');
        btn.textContent = t('record');
        btn.onclick = () => submitVacation(activity, category);
        body.appendChild(label1);
        body.appendChild(input);
        body.appendChild(btn);
    } else {
        const label1 = document.createElement('label');
        label1.textContent = t('enter_minutes') + ':';
        const input1 = document.createElement('input');
        input1.type = 'text';
        input1.id = 'minutes-input';
        input1.placeholder = t('enter_minutes_placeholder');
        const label2 = document.createElement('label');
        label2.textContent = t('comment_optional') + ':';
        const input2 = document.createElement('input');
        input2.type = 'text';
        input2.id = 'comment-input';
        input2.placeholder = t('comment_placeholder');
        const btn = document.createElement('button');
        btn.textContent = t('record');
        btn.onclick = () => submitEntry(activity, category, activityLong || '');
        body.appendChild(label1);
        body.appendChild(input1);
        body.appendChild(label2);
        body.appendChild(input2);
        body.appendChild(btn);
    }
    
    modal.style.display = 'block';
}

async function submitEntry(activity, category, activityLong = '') {
    const input = document.getElementById('minutes-input').value.trim();
    const minutes = parseTimeInput(input);
    const comment = document.getElementById('comment-input').value.trim() || null;
    const date = document.getElementById('selected-date').value;
    
    if (!minutes || minutes < 1) {
        alert(t('enter_valid_time'));
        return;
    }
    
    await fetch('/api/entries', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({date, activity, category, minutes, comment, activity_long: activityLong || null})
    });
    
    document.getElementById('entry-modal').style.display = 'none';
    await loadEntries();
}

function parseTimeInput(input) {
    // Check if input contains ":"
    if (input.includes(':')) {
        const parts = input.split(':');
        if (parts.length === 2) {
            const hours = parseInt(parts[0]) || 0;
            const mins = parseInt(parts[1]) || 0;
            return hours * 60 + mins;
        }
    }
    // Otherwise treat as minutes
    return parseInt(input) || 0;
}

async function submitVacation(activity, category) {
    const workdays = parseInt(document.getElementById('workdays-input').value);
    const startDate = document.getElementById('selected-date').value;
    
    if (!workdays || workdays < 1) {
        alert(t('enter_valid_workdays'));
        return;
    }
    
    await fetch('/api/vacation', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({start_date: startDate, workdays, activity, category})
    });
    
    document.getElementById('entry-modal').style.display = 'none';
    await loadEntries();
}

async function loadEntries() {
    const response = await fetch('/api/entries');
    const data = await response.json();
    allEntries = data.entries.filter(e => !e.type); // Store only actual entries
    
    const workTimeResponse = await fetch('/api/work-times');
    const workTimeData = await workTimeResponse.json();
    workTimes = workTimeData.work_times;
    
    renderEntries(data.entries);
}

function renderEntries(entries) {
    const container = document.getElementById('entries-list');
    container.innerHTML = '';
    
    let currentDate = null;
    let dayEntries = [];
    
    entries.forEach((entry, index) => {
        if (entry.type === 'week_separator') {
            // Show daily total before week separator
            if (currentDate && dayEntries.length > 0) {
                container.appendChild(createDailyTotal(currentDate, dayEntries));
                dayEntries = [];
                currentDate = null;
            }
            container.appendChild(createWeekSeparator());
            return;
        }
        
        if (entry.type === 'week_summary') {
            // Show daily total before week summary
            if (currentDate && dayEntries.length > 0) {
                container.appendChild(createDailyTotal(currentDate, dayEntries));
                dayEntries = [];
                currentDate = null;
            }
            container.appendChild(createWeekSummary(entry.categories));
            return;
        }
        
        // Check if we need to show daily total for previous day
        if (currentDate && currentDate !== entry.date) {
            container.appendChild(createDailyTotal(currentDate, dayEntries));
            dayEntries = [];
        }
        
        currentDate = entry.date;
        dayEntries.push(entry);
        
        container.appendChild(createEntryElement(entry));
        
        // Add daily total for last entry
        if (index === entries.length - 1) {
            container.appendChild(createDailyTotal(currentDate, dayEntries));
        }
    });
}

function createEntryElement(entry) {
    const div = document.createElement('div');
    div.className = 'entry-item';
    
    const hours = Math.floor(entry.minutes / 60);
    const mins = entry.minutes % 60;
    const timeStr = `${hours}:${mins.toString().padStart(2, '0')}h`;
    
    const commentHTML = entry.comment ? `<div class="entry-comment">${entry.comment}</div>` : '';
    const categoryColor = getCategoryColor(entry.category);
    
    const infoDiv = document.createElement('div');
    infoDiv.className = 'entry-info';
    infoDiv.innerHTML = `
        <div class="entry-date">
            <span class="category-indicator" style="background: ${categoryColor};"></span>
            ${formatDate(entry.date)}
        </div>
        <div class="entry-activity">${entry.activity} <span style="color: #95a5a6;">(${entry.category})</span></div>
        ${commentHTML}
        <div class="entry-time">${timeStr}</div>
    `;
    
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'entry-actions';
    
    const editBtn = document.createElement('button');
    editBtn.className = 'edit-btn';
    editBtn.textContent = t('change');
    editBtn.onclick = () => editEntry(entry.id, entry.minutes, entry.comment || '');
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.textContent = t('delete');
    deleteBtn.onclick = () => deleteEntry(entry.id);
    
    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(deleteBtn);
    
    div.appendChild(infoDiv);
    div.appendChild(actionsDiv);
    
    return div;
}

function createDailyTotal(date, entries) {
    const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    
    const maxHours = config.warning_hours_max || 10;
    const minHours = config.warning_hours_min || 5;
    const isOverMax = totalMinutes > maxHours * 60;
    const isUnderMin = totalMinutes < minHours * 60 && totalMinutes > 0;
    
    const div = document.createElement('div');
    div.className = `daily-total ${(isOverMax || isUnderMin) ? 'warning' : ''}`;
    div.textContent = `${t('total')} ${formatDate(date)}: ${hours}:${mins.toString().padStart(2, '0')}h `;
    
    const timeBtn = document.createElement('button');
    timeBtn.textContent = '🕐';
    timeBtn.className = 'time-btn';
    timeBtn.onclick = () => setWorkTime(date);
    div.appendChild(timeBtn);
    
    const workTime = workTimes.find(wt => wt.date === date);
    if (workTime && (workTime.start_time || workTime.end_time)) {
        const timeSpan = document.createElement('span');
        timeSpan.className = 'work-time-display';
        timeSpan.textContent = `${workTime.start_time || '--:--'} - ${workTime.end_time || '--:--'}`;
        div.appendChild(timeSpan);
    }
    
    if (isOverMax) {
        div.appendChild(document.createTextNode(` ⚠️ ${t('warning_more_than')} ${maxHours} ${t('hours')}!`));
    } else if (isUnderMin) {
        div.appendChild(document.createTextNode(` ⚠️ ${t('warning_less_than')} ${minHours} ${t('hours')}!`));
    }
    
    return div;
}

function createWeekSeparator() {
    const div = document.createElement('div');
    div.className = 'week-separator';
    return div;
}

function createWeekSummary(categories) {
    const div = document.createElement('div');
    div.className = 'week-summary';
    
    let totalMinutes = 0;
    let summaryHTML = `<strong>${t('week_total')}:</strong> `;
    
    const categoryEntries = Object.entries(categories).map(([cat, mins]) => {
        totalMinutes += mins;
        const hours = Math.floor(mins / 60);
        const minutes = mins % 60;
        return `${cat}: ${hours}:${minutes.toString().padStart(2, '0')}h`;
    });
    
    summaryHTML += categoryEntries.join(' | ');
    
    const totalHours = Math.floor(totalMinutes / 60);
    const totalMins = totalMinutes % 60;
    summaryHTML += ` <span style="margin-left: 15px; font-weight: bold;">${t('total')}: ${totalHours}:${totalMins.toString().padStart(2, '0')}h</span>`;
    
    // Compare with target
    const hoursPerWeek = config.hours_per_week || 40;
    const targetMinutes = hoursPerWeek * 60;
    const diff = totalMinutes - targetMinutes;
    if (diff !== 0) {
        const diffHours = Math.floor(Math.abs(diff) / 60);
        const diffMins = Math.abs(diff) % 60;
        const sign = diff > 0 ? '+' : '-';
        summaryHTML += ` <span style="color: ${diff > 0 ? '#27ae60' : '#e74c3c'};">(${sign}${diffHours}:${diffMins.toString().padStart(2, '0')}h)</span>`;
    }
    
    div.innerHTML = summaryHTML;
    return div;
}

function formatDate(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    const options = {weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit'};
    const locale = currentLang === 'de' ? 'de-DE' : currentLang === 'fr' ? 'fr-FR' : 'en-US';
    return date.toLocaleDateString(locale, options);
}

async function editEntry(id, currentMinutes, currentComment) {
    const modal = document.getElementById('entry-modal');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    
    const hours = Math.floor(currentMinutes / 60);
    const mins = currentMinutes % 60;
    const timeStr = `${hours}:${mins.toString().padStart(2, '0')}`;
    
    title.textContent = t('edit_entry');
    body.innerHTML = `
        <label>${t('enter_minutes')}:</label>
        <input type="text" id="edit-minutes-input" value="${currentMinutes}" placeholder="${t('enter_minutes_placeholder')}">
        <label>${t('comment_optional')}:</label>
        <input type="text" id="edit-comment-input" value="${currentComment}">
        <button onclick="saveEdit(${id})">${t('save')}</button>
    `;
    
    modal.style.display = 'block';
}

async function editEntryFull(id, currentActivity, currentCategory, currentMinutes, currentComment) {
    const modal = document.getElementById('entry-modal');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    
    // Load activities for autocomplete
    const activitiesResponse = await fetch('/api/activities');
    const activitiesData = await activitiesResponse.json();
    const activities = activitiesData.activities || [];
    
    const hours = (currentMinutes / 60).toFixed(2);
    
    title.textContent = 'Eintrag bearbeiten';
    body.innerHTML = `
        <label>Tätigkeit:</label>
        <input type="text" id="edit-activity-input" list="activities-list" value="${currentActivity}">
        <datalist id="activities-list">
            ${activities.map(a => `<option value="${a.name}">`).join('')}
        </datalist>
        
        <label>Kategorie:</label>
        <input type="text" id="edit-category-input" list="categories-list" value="${currentCategory}">
        <datalist id="categories-list">
            <option value="Arbeit">
            <option value="DBA-intern">
            <option value="Fortbildung">
            <option value="Urlaub">
        </datalist>
        
        <label>Stunden (Dezimal):</label>
        <input type="number" step="0.01" id="edit-hours-input" value="${hours}">
        <label>Kommentar (optional):</label>
        <input type="text" id="edit-comment-input" value="${currentComment}">
        <button onclick="saveEditFull(${id})">Speichern</button>
        <button onclick="deleteEntry(${id})" style="background-color: #e74c3c;">Löschen</button>
    `;
    
    modal.style.display = 'block';
}

async function saveEdit(id) {
    const input = document.getElementById('edit-minutes-input').value.trim();
    const minutes = parseTimeInput(input);
    const comment = document.getElementById('edit-comment-input').value.trim() || null;
    
    if (!minutes || minutes < 1) {
        alert(t('enter_valid_time'));
        return;
    }
    
    await fetch(`/api/entries/${id}`, {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({minutes, comment})
    });
    
    document.getElementById('entry-modal').style.display = 'none';
    await loadEntries();
    
    // Reload all entries tab if active
    const allEntriesTab = document.getElementById('all-entries-tab');
    if (allEntriesTab && allEntriesTab.classList.contains('active')) {
        await renderAllEntries();
    }
}

async function saveEditFull(id) {
    const activity = document.getElementById('edit-activity-input').value;
    const category = document.getElementById('edit-category-input').value;
    const hours = parseFloat(document.getElementById('edit-hours-input').value);
    const comment = document.getElementById('edit-comment-input').value.trim() || null;
    
    if (!hours || hours <= 0) {
        alert('Bitte gültige Stunden eingeben');
        return;
    }
    
    const minutes = Math.round(hours * 60);
    
    await fetch(`/api/entries/${id}`, {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({activity, category, minutes, comment})
    });
    
    document.getElementById('entry-modal').style.display = 'none';
    await loadEntries();
    await renderAllEntries();
}

async function deleteEntry(id) {
    if (confirm(t('delete_confirm'))) {
        await fetch(`/api/entries/${id}`, {method: 'DELETE'});
        await loadEntries();
    }
}

async function setWorkTime(date) {
    const workTime = await fetch('/api/work-times').then(r => r.json());
    const existing = workTime.work_times.find(wt => wt.date === date);
    
    const modal = document.getElementById('entry-modal');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    
    title.textContent = `${t('work_time_for')} ${formatDate(date)}`;
    body.innerHTML = `
        <label>${t('start_time')}:</label>
        <input type="time" id="work-start" value="${existing?.start_time || ''}">
        <label>${t('end_time')}:</label>
        <input type="time" id="work-end" value="${existing?.end_time || ''}">
        <button onclick="saveWorkTime('${date}')">${t('save')}</button>
    `;
    
    modal.style.display = 'block';
}

async function saveWorkTime(date) {
    const startTime = document.getElementById('work-start').value;
    const endTime = document.getElementById('work-end').value;
    
    await fetch('/api/work-times', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({date, start_time: startTime, end_time: endTime})
    });
    
    document.getElementById('entry-modal').style.display = 'none';
    await loadEntries();
}

function openExportModal() {
    const modal = document.getElementById('entry-modal');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    
    // Get date range from entries
    const dates = allEntries.map(e => e.date).sort();
    const minDate = dates[0] || new Date().toISOString().split('T')[0];
    const maxDate = dates[dates.length - 1] || new Date().toISOString().split('T')[0];
    
    title.textContent = t('export');
    body.innerHTML = `
        <label>${t('export_from')}:</label>
        <input type="date" id="export-from" value="${minDate}">
        <label>${t('export_to')}:</label>
        <input type="date" id="export-to" value="${maxDate}">
        <button onclick="exportXLSX()">${t('export_xlsx')}</button>
        <button onclick="exportCSV()">${t('export_csv')}</button>
    `;
    
    modal.style.display = 'block';
}

async function exportXLSX() {
    const fromDate = document.getElementById('export-from').value;
    const toDate = document.getElementById('export-to').value;
    
    if (!fromDate || !toDate) {
        alert(t('fill_both_dates'));
        return;
    }
    
    if (fromDate > toDate) {
        alert(t('from_before_to'));
        return;
    }
    
    // Download XLSX
    window.location.href = `/api/export/csv?from_date=${fromDate}&to_date=${toDate}`;
    
    document.getElementById('entry-modal').style.display = 'none';
}

async function exportCSV() {
    const fromDate = document.getElementById('export-from').value;
    const toDate = document.getElementById('export-to').value;
    
    if (!fromDate || !toDate) {
        alert(t('fill_both_dates'));
        return;
    }
    
    if (fromDate > toDate) {
        alert(t('from_before_to'));
        return;
    }
    
    // Download CSV
    window.location.href = `/api/export/csv-simple?from_date=${fromDate}&to_date=${toDate}`;
    
    document.getElementById('entry-modal').style.display = 'none';
}

function openHelpModal() {
    const modal = document.getElementById('entry-modal');
    const title = document.getElementById('modal-title');
    const body = document.getElementById('modal-body');
    
    title.textContent = t('help_title');
    body.innerHTML = `
        <div style="text-align: left; max-height: 500px; overflow-y: auto;">
            <h3>${t('help_config_json')}</h3>
            <p>${t('help_config_json_text')}</p>
            <ul style="margin-left: 20px;">
                <li><strong>hours_per_week:</strong> ${t('help_config_hours_per_week')}</li>
                <li><strong>hours_per_day:</strong> ${t('help_config_hours_per_day')}</li>
                <li><strong>warning_hours_max:</strong> ${t('help_config_warning_max')}</li>
                <li><strong>warning_hours_min:</strong> ${t('help_config_warning_min')}</li>
                <li><strong>username:</strong> ${t('help_config_username')}</li>
            </ul>
            
            <h3>${t('help_activities_json')}</h3>
            <p>${t('help_activities_json_text')}</p>
            
            <h3>${t('help_special_activities')}</h3>
            <p>${t('help_special_activities_text')}</p>
            
            <h3>${t('help_warnings')}</h3>
            <p>${t('help_warnings_text')}</p>
            
            <h3>${t('help_week_summary')}</h3>
            <p>${t('help_week_summary_text')}</p>
            
            <h3>${t('help_work_time')}</h3>
            <p>${t('help_work_time_text')}</p>
        </div>
    `;
    
    modal.style.display = 'block';
}

function changeMonth(delta) {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() + delta);
    renderCalendar();
}

function renderCalendar() {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    
    // Update header
    const monthNames = t('months');
    document.getElementById('calendar-month').textContent = `${monthNames[month]} ${year}`;
    
    // Get first and last day of month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // Monday = 0
    
    const grid = document.getElementById('calendar-grid');
    grid.innerHTML = '';
    
    // Day headers
    const weekdaysShort = t('weekdays_short');
    weekdaysShort.forEach(day => {
        const header = document.createElement('div');
        header.className = 'calendar-day-header';
        header.textContent = day;
        grid.appendChild(header);
    });
    
    // Previous month days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
        const day = prevMonthLastDay - i;
        grid.appendChild(createCalendarDay(day, year, month - 1, true));
    }
    
    // Current month days
    const today = new Date();
    for (let day = 1; day <= lastDay.getDate(); day++) {
        const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
        grid.appendChild(createCalendarDay(day, year, month, false, isToday));
    }
    
    // Next month days
    const remainingCells = 42 - (startDay + lastDay.getDate());
    for (let day = 1; day <= remainingCells; day++) {
        grid.appendChild(createCalendarDay(day, year, month + 1, true));
    }
}

function createCalendarDay(day, year, month, otherMonth, isToday = false) {
    const div = document.createElement('div');
    div.className = `calendar-day ${otherMonth ? 'other-month' : ''} ${isToday ? 'today' : ''}`;
    
    const dayNumber = document.createElement('div');
    dayNumber.className = 'calendar-day-number';
    dayNumber.textContent = day;
    div.appendChild(dayNumber);
    
    if (!otherMonth) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEntries = allEntries.filter(e => e.date === dateStr);
        
        dayEntries.forEach(entry => {
            const entryDiv = document.createElement('div');
            entryDiv.className = 'calendar-entry';
            entryDiv.style.background = getCategoryColor(entry.category);
            
            const hours = Math.floor(entry.minutes / 60);
            const mins = entry.minutes % 60;
            entryDiv.textContent = `${entry.activity} (${hours}:${String(mins).padStart(2, '0')}h)`;
            entryDiv.title = entry.comment || entry.activity;
            
            div.appendChild(entryDiv);
        });
    }
    
    return div;
}

function getCategoryColor(category) {
    const colors = {
        'Work': '#3498db',
        'Meeting': '#9b59b6',
        'Training': '#e67e22',
        'Vacation': '#27ae60',
        'Sick': '#e74c3c'
    };
    return colors[category] || '#95a5a6';
}

function setupYearSelector() {
    const select = document.getElementById('year-select');
    const currentYear = new Date().getFullYear();
    
    // Get unique years from entries
    const years = [...new Set(allEntries.map(e => new Date(e.date).getFullYear()))];
    if (years.length === 0) years.push(currentYear);
    
    years.sort((a, b) => b - a).forEach(year => {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        if (year === currentYear) option.selected = true;
        select.appendChild(option);
    });
    
    select.addEventListener('change', (e) => {
        currentStatsYear = parseInt(e.target.value);
        renderStatistics();
    });
    
    // Setup month selector
    populateMonthSelect();
    const monthSelect = document.getElementById('month-select');
    monthSelect.addEventListener('change', (e) => {
        currentStatsMonth = e.target.value;
        renderStatistics();
    });
}

function populateMonthSelect() {
    const monthSelect = document.getElementById('month-select');
    monthSelect.innerHTML = `<option value="all">${t('all_months')}</option>`;
    const months = t('months');
    months.forEach((month, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = month;
        monthSelect.appendChild(option);
    });
}

function renderStatistics() {
    let yearEntries = allEntries.filter(e => new Date(e.date).getFullYear() === currentStatsYear);
    
    // Filter by month if selected
    if (currentStatsMonth !== 'all') {
        const month = parseInt(currentStatsMonth);
        yearEntries = yearEntries.filter(e => new Date(e.date).getMonth() === month);
    }
    
    renderTotalStats(yearEntries);
    renderCategoryStats(yearEntries);
    renderMonthlyStats(yearEntries);
    renderTargetStats(yearEntries);
    renderActivityStats(yearEntries);
}

function renderTotalStats(entries) {
    const container = document.getElementById('total-stats');
    const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0);
    const totalHours = Math.floor(totalMinutes / 60);
    const totalMins = totalMinutes % 60;
    
    const workDays = new Set(entries.filter(e => e.category !== 'Vacation').map(e => e.date)).size;
    const vacationDays = entries.filter(e => e.category === 'Vacation').length;
    
    container.innerHTML = `
        <div class="stat-row">
            <span class="stat-label">${t('total_hours')}:</span>
            <span class="stat-value">${totalHours}:${String(totalMins).padStart(2, '0')}h</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">${t('work_days')}:</span>
            <span class="stat-value">${workDays}</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">${t('vacation_days')}:</span>
            <span class="stat-value">${vacationDays}</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">${t('avg_hours_per_day')}:</span>
            <span class="stat-value">${workDays > 0 ? (totalMinutes / workDays / 60).toFixed(1) : 0}h</span>
        </div>
    `;
}

function renderCategoryStats(entries) {
    const container = document.getElementById('category-stats');
    const categories = {};
    
    entries.forEach(e => {
        categories[e.category] = (categories[e.category] || 0) + e.minutes;
    });
    
    const hoursPerDay = config.hours_per_day || 8;
    
    let html = '';
    Object.entries(categories).sort((a, b) => b[1] - a[1]).forEach(([cat, mins]) => {
        const days = (mins / 60 / hoursPerDay).toFixed(1);
        const color = getCategoryColor(cat);
        
        html += `
            <div class="stat-row">
                <span class="stat-label" style="color: ${color};">● ${cat}:</span>
                <span class="stat-value">${days} ${t('days')}</span>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function renderMonthlyStats(entries) {
    const container = document.getElementById('monthly-stats');
    const months = {};
    
    entries.forEach(e => {
        const month = new Date(e.date).getMonth();
        months[month] = (months[month] || 0) + e.minutes;
    });
    
    const monthNames = t('months_short');
    let html = '';
    
    Object.entries(months).sort((a, b) => parseInt(a[0]) - parseInt(b[0])).forEach(([month, mins]) => {
        const hours = Math.floor(mins / 60);
        const minutes = mins % 60;
        
        html += `
            <div class="stat-row">
                <span class="stat-label">${monthNames[month]}:</span>
                <span class="stat-value">${hours}:${String(minutes).padStart(2, '0')}h</span>
            </div>
        `;
    });
    
    container.innerHTML = html || `<p style="color: #7f8c8d;">${t('no_data')}</p>`;
}

function renderActivityStats(entries) {
    const container = document.getElementById('activity-stats');
    const activities = {};
    
    // Aggregate by activity
    entries.forEach(e => {
        activities[e.activity] = (activities[e.activity] || 0) + e.minutes;
    });
    
    if (Object.keys(activities).length === 0) {
        container.innerHTML = `<p style="color: #7f8c8d;">${t('no_data')}</p>`;
        return;
    }
    
    // Sort by hours descending
    const sorted = Object.entries(activities).sort((a, b) => b[1] - a[1]);
    
    let html = '<table class="activity-stats-table" style="width: 100%; border-collapse: collapse;">';
    html += '<thead><tr style="background: #34495e; color: white;">';
    html += `<th style="padding: 10px; text-align: left;">${t('activity')}</th>`;
    html += `<th style="padding: 10px; text-align: right;">${t('hours')}</th>`;
    html += `<th style="padding: 10px; text-align: right;">${t('days')}</th>`;
    html += `<th style="padding: 10px; text-align: right;">${t('percentage')}</th>`;
    html += '</tr></thead><tbody>';
    
    const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0);
    const hoursPerDay = config.hours_per_day || 8;
    
    sorted.forEach(([activity, mins]) => {
        const hours = Math.floor(mins / 60);
        const minutes = mins % 60;
        const days = (mins / 60 / hoursPerDay).toFixed(1);
        const percentage = ((mins / totalMinutes) * 100).toFixed(1);
        
        html += '<tr style="border-bottom: 1px solid #ecf0f1;">';
        html += `<td style="padding: 8px;">${activity}</td>`;
        html += `<td style="padding: 8px; text-align: right;">${hours}:${String(minutes).padStart(2, '0')}h</td>`;
        html += `<td style="padding: 8px; text-align: right;">${days}</td>`;
        html += `<td style="padding: 8px; text-align: right;">${percentage}%</td>`;
        html += '</tr>';
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

function renderTargetStats(entries) {
    const container = document.getElementById('target-stats');
    
    // Calculate weeks in year with entries
    const weeks = {};
    entries.forEach(e => {
        const date = new Date(e.date);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - (date.getDay() === 0 ? 6 : date.getDay() - 1));
        const weekKey = weekStart.toISOString().split('T')[0];
        weeks[weekKey] = (weeks[weekKey] || 0) + e.minutes;
    });
    
    const hoursPerWeek = config.hours_per_week || 40;
    const targetMinutes = hoursPerWeek * 60;
    const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0);
    const weeksCount = Object.keys(weeks).length;
    const targetTotal = targetMinutes * weeksCount;
    const diff = totalMinutes - targetTotal;
    const diffHours = Math.floor(Math.abs(diff) / 60);
    const diffMins = Math.abs(diff) % 60;
    
    const percentage = targetTotal > 0 ? (totalMinutes / targetTotal * 100).toFixed(1) : 0;
    
    container.innerHTML = `
        <div class="stat-row">
            <span class="stat-label">${t('target')} (${weeksCount} ${t('weeks')}):</span>
            <span class="stat-value">${Math.floor(targetTotal / 60)}:${String(targetTotal % 60).padStart(2, '0')}h</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">${t('actual')}:</span>
            <span class="stat-value">${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}h</span>
        </div>
        <div class="stat-row">
            <span class="stat-label">${t('difference')}:</span>
            <span class="stat-value ${diff >= 0 ? 'positive' : 'negative'}">
                ${diff >= 0 ? '+' : '-'}${diffHours}:${String(diffMins).padStart(2, '0')}h
            </span>
        </div>
        <div class="progress-bar">
            <div class="progress-fill" style="width: ${Math.min(percentage, 100)}%; background: ${diff >= 0 ? '#27ae60' : '#e74c3c'};"></div>
        </div>
        <div style="text-align: center; margin-top: 10px; font-weight: bold; color: ${diff >= 0 ? '#27ae60' : '#e74c3c'};">
            ${percentage}%
        </div>
    `;
}


async function renderAllEntries() {
    const container = document.getElementById('all-entries-list');
    
    // Fetch all entries directly
    const response = await fetch('/api/entries');
    const data = await response.json();
    const entries = data.entries.filter(e => !e.type); // Filter out separators and summaries
    
    if (!entries || entries.length === 0) {
        container.innerHTML = `<p>${t('no_entries')}</p>`;
        return;
    }
    
    let html = '<table class="all-entries-table">';
    html += '<thead><tr>';
    html += `<th>${t('date')}</th>`;
    html += `<th>${t('activity')}</th>`;
    html += `<th>${t('category')}</th>`;
    html += `<th>${t('hours')}</th>`;
    html += `<th>${t('comment_optional')}</th>`;
    html += `<th>${t('edit')}</th>`;
    html += '</tr></thead><tbody>';
    
    // Sort by date descending (newest first)
    entries.sort((a, b) => b.date.localeCompare(a.date));
    
    entries.forEach(entry => {
        const hours = (entry.minutes / 60).toFixed(2);
        html += '<tr>';
        html += `<td>${entry.date}</td>`;
        html += `<td>${entry.activity}</td>`;
        html += `<td>${entry.category}</td>`;
        html += `<td>${hours}</td>`;
        html += `<td>${entry.comment || ''}</td>`;
        html += `<td><button class="edit-btn" onclick="editEntryFull(${entry.id}, '${entry.activity}', '${entry.category}', ${entry.minutes}, '${(entry.comment || '').replace(/'/g, "\\'")}')">✏️ ${t('edit')}</button></td>`;
        html += '</tr>';
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}
