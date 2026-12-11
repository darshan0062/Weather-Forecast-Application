/* ═══════════════════════════════════════════════════
   Darshan4Casts – script.js
   Features: Login/Signup, Weather API, Hourly, 3-Day
   Forecast, Charts, AQI, Alerts, Pinned Cities, Theme
   ═══════════════════════════════════════════════════ */

const API_KEY = '8de8f3cad6c44ab5978101630250503';

// ─── CHART INSTANCES ────────────────────────────────
let tempChart, humidityChart, windChart, rainChart;

// ─── STATE ──────────────────────────────────────────
let currentCity = '';
let alerts = JSON.parse(localStorage.getItem('d4c_alerts') || '[]');
let pinnedCities = JSON.parse(localStorage.getItem('d4c_pinned') || '[]');
let currentUser = JSON.parse(localStorage.getItem('d4c_user') || 'null');

// ════════════════════════════════════════════════════
//  CLOCK
// ════════════════════════════════════════════════════
function updateClock() {
  const el = document.getElementById('clock');
  if (el) {
    el.textContent = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  }
}
setInterval(updateClock, 1000);
updateClock();

// ════════════════════════════════════════════════════
//  TOAST
// ════════════════════════════════════════════════════
function showToast(msg, type = '') {
  const wrap = document.getElementById('toast-wrap');
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  wrap.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3000);
}

// ════════════════════════════════════════════════════
//  THEME
// ════════════════════════════════════════════════════
function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') !== 'light';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  document.getElementById('theme-btn').textContent = isDark ? '🌙' : '☀️';
  localStorage.setItem('d4c_theme', isDark ? 'light' : 'dark');
  if (currentCity) updateGraphColors();
}
function loadTheme() {
  const t = localStorage.getItem('d4c_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', t);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = t === 'light' ? '☀️' : '🌙';
}
loadTheme();

// ════════════════════════════════════════════════════
//  AUTH
// ════════════════════════════════════════════════════
function switchTab(tab) {
  document.getElementById('signin-tab').classList.toggle('active', tab === 'signin');
  document.getElementById('signup-tab').classList.toggle('active', tab === 'signup');
  document.getElementById('signin-form').classList.toggle('hidden', tab !== 'signin');
  document.getElementById('signup-form').classList.toggle('hidden', tab !== 'signup');
}

function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-password').value.trim();
  if (!email || !pass) { showToast('Please fill all fields', 'danger'); return; }

  // Simple demo auth – store name from email
  const name = email.split('@')[0];
  const user = { email, name };
  localStorage.setItem('d4c_user', JSON.stringify(user));
  enterApp(user);
}

function handleSignup() {
  const name  = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const pass  = document.getElementById('signup-password').value.trim();
  if (!name || !email || !pass) { showToast('Please fill all fields', 'danger'); return; }

  const user = { email, name };
  localStorage.setItem('d4c_user', JSON.stringify(user));
  enterApp(user);
}

function enterApp(user) {
  currentUser = user;

  const loginPage = document.getElementById('login-page');
  const appPage = document.getElementById('app-page');

  loginPage.style.display = 'none';
  appPage.style.display = 'block';

  document.getElementById('user-avatar').textContent = user.name.charAt(0).toUpperCase();
  showToast(`Welcome, ${user.name}! 👋`, 'success');
  renderSavedCities();
  renderAlertList();

  const last = localStorage.getItem('d4c_last_city');
  if (last) getWeather(last);
}

function logout() {
  localStorage.removeItem('d4c_user');
  document.getElementById('app-page').classList.remove('active');
  document.getElementById('login-page').classList.add('active');
  currentUser = null;
  showToast('Logged out');
}

// Auto-login if session exists
window.addEventListener('DOMContentLoaded', () => {
  localStorage.removeItem('d4c_user');
});

// ════════════════════════════════════════════════════
//  MAIN TAB SWITCHING
// ════════════════════════════════════════════════════
function switchMainTab(name, btn) {
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('tab-' + name).classList.add('active');

  if (name === 'map' && currentCity) renderMap(currentCity);
}

// ════════════════════════════════════════════════════
//  SEARCH
// ════════════════════════════════════════════════════
const cityInput = document.getElementById('city-input');
cityInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') { searchCity(); cityInput.blur(); }
});
cityInput.addEventListener('input', debounce(fetchSuggestions, 350));

function searchCity() {
  const city = cityInput.value.trim();
  if (city) { getWeather(city); hideSuggestions(); }
}

async function fetchSuggestions() {
  const q = cityInput.value.trim();
  if (q.length < 2) { hideSuggestions(); return; }
  try {
    const res = await fetch(`https://api.weatherapi.com/v1/search.json?key=${API_KEY}&q=${q}`);
    const data = await res.json();
    const box = document.getElementById('search-suggestions');
    box.innerHTML = '';
    if (!data.length) { hideSuggestions(); return; }
    data.slice(0, 5).forEach(item => {
      const d = document.createElement('div');
      d.className = 'suggestion-item';
      d.textContent = `${item.name}, ${item.country}`;
      d.onclick = () => { cityInput.value = item.name; hideSuggestions(); getWeather(item.name); };
      box.appendChild(d);
    });
    box.classList.remove('hidden');
  } catch(e) {}
}

function hideSuggestions() {
  document.getElementById('search-suggestions').classList.add('hidden');
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-bar-wrap')) hideSuggestions();
});

// ════════════════════════════════════════════════════
//  WEATHER FETCH
// ════════════════════════════════════════════════════
async function getWeather(city) {
  try {
    const [curRes, foreRes] = await Promise.all([
      fetch(`https://api.weatherapi.com/v1/current.json?key=${API_KEY}&q=${encodeURIComponent(city)}&aqi=yes`),
      fetch(`https://api.weatherapi.com/v1/forecast.json?key=${API_KEY}&q=${encodeURIComponent(city)}&days=7&aqi=yes&hour=1`)
    ]);

    const cur  = await curRes.json();
    const fore = await foreRes.json();

    if (cur.error) { showToast('City not found 🌍', 'danger'); return; }

    currentCity = city;
    localStorage.setItem('d4c_last_city', city);
    cityInput.value = city;

    renderHero(cur, fore);
    renderHourly(fore.forecast.forecastday[0].hour, fore.forecast.forecastday);
    renderForecast(fore.forecast.forecastday);
    renderCharts(fore.forecast.forecastday);
    renderAQI(cur.current.air_quality);
    checkAlerts(city, cur.current.temp_c);

  } catch(e) {
    showToast('Failed to fetch weather', 'danger');
  }
}

// ════════════════════════════════════════════════════
//  HERO
// ════════════════════════════════════════════════════
function renderHero(cur, fore) {
  const loc = cur.location;
  const w   = cur.current;
  const ast = fore.forecast.forecastday[0].astro;

  document.getElementById('hero-city').textContent    = loc.name;
  document.getElementById('hero-country').textContent = `${loc.region ? loc.region + ', ' : ''}${loc.country}`;
  document.getElementById('hero-temp').textContent    = `${Math.round(w.temp_c)}°`;
  document.getElementById('hero-desc').textContent    = w.condition.text;
  document.getElementById('hero-icon').textContent    = conditionEmoji(w.condition.code, w.is_day);

  document.getElementById('hero-feels').textContent   = `Feels like ${Math.round(w.feelslike_c)}°C`;
  document.getElementById('hero-wind').textContent    = `Wind ${Math.round(w.wind_kph)} km/h ${w.wind_dir}`;
  document.getElementById('hero-uv').textContent      = `UV ${w.uv}`;

  document.getElementById('s-humidity').textContent   = `${w.humidity}%`;
  document.getElementById('s-pressure').textContent   = `${w.pressure_mb} hPa`;
  document.getElementById('s-vis').textContent        = `${w.vis_km} km`;
  document.getElementById('s-dew').textContent        = `${w.dewpoint_c !== undefined ? Math.round(w.dewpoint_c) : '—'}°C`;
  document.getElementById('s-sunrise').textContent    = ast.sunrise;
  document.getElementById('s-sunset').textContent     = ast.sunset;
}

// ════════════════════════════════════════════════════
//  AQI
// ════════════════════════════════════════════════════
function renderAQI(aqi) {
  if (!aqi) return;
  const bar = document.getElementById('aqi-bar');
  bar.style.display = 'flex';
  const idx = aqi['us-epa-index'] || 1;
  const map = {1:['Good','#4ade80',10], 2:['Moderate','#facc15',30], 3:['Sensitive','#fb923c',50], 4:['Unhealthy','#f87171',70], 5:['Very Unhealthy','#c084fc',90], 6:['Hazardous','#ef4444',100]};
  const [label, color, pct] = map[idx] || ['Good','#4ade80',10];
  document.getElementById('aqi-fill').style.width  = pct + '%';
  document.getElementById('aqi-fill').style.background = color;
  document.getElementById('aqi-text').textContent  = label;
  document.getElementById('aqi-text').style.color  = color;
}

// ════════════════════════════════════════════════════
//  HOURLY
// ════════════════════════════════════════════════════
function renderHourly(hours, forecastDays) {
  const wrap = document.getElementById('hourly-scroll');
  wrap.innerHTML = '';

  // Show today + tomorrow hours (48h)
  const allHours = [
    ...(forecastDays[0]?.hour || []),
    ...(forecastDays[1]?.hour || [])
  ];

  const now = new Date();
  // Show from current hour onwards, max 24
  const filtered = allHours.filter(h => new Date(h.time) >= new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours())).slice(0, 24);

  filtered.forEach((h, i) => {
    const d = document.createElement('div');
    const t = new Date(h.time);
    const isNow = i === 0;
    d.className = 'hourly-card' + (isNow ? ' now' : '');
    d.innerHTML = `
      <div class="hourly-time">${isNow ? 'Now' : formatHour(t)}</div>
      <div class="hourly-icon">${conditionEmoji(h.condition.code, h.is_day)}</div>
      <div class="hourly-temp">${Math.round(h.temp_c)}°</div>
      <div class="hourly-rain">💧${h.chance_of_rain}%</div>
    `;
    wrap.appendChild(d);
  });
}

function formatHour(d) {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
}

// ════════════════════════════════════════════════════
//  3-DAY FORECAST
// ════════════════════════════════════════════════════
function renderForecast(days) {
  const grid = document.getElementById('forecast-grid');
  grid.innerHTML = '';

  days.slice(0, 3).forEach((day, i) => {
    const d  = new Date(day.date);
    const dd = day.day;
    const card = document.createElement('div');
    card.className = 'forecast-card';
    card.innerHTML = `
      <div class="fc-day">${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long' })}</div>
      <div class="fc-date">${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
      <div class="fc-main">
        <div class="fc-icon">${conditionEmoji(dd.condition.code, 1)}</div>
        <div>
          <div class="fc-temps">
            <span class="fc-high">${Math.round(dd.maxtemp_c)}°</span>
            <span class="fc-low">${Math.round(dd.mintemp_c)}°</span>
          </div>
          <div class="fc-desc">${dd.condition.text}</div>
        </div>
      </div>
      <div class="fc-meta">
        <div class="fc-meta-item">💧 <strong>${dd.avghumidity}%</strong></div>
        <div class="fc-meta-item">🌧 <strong>${dd.daily_chance_of_rain}%</strong></div>
        <div class="fc-meta-item">💨 <strong>${Math.round(dd.maxwind_kph)} km/h</strong></div>
        <div class="fc-meta-item">☀️ UV <strong>${dd.uv}</strong></div>
      </div>
    `;
    grid.appendChild(card);
  });
}

// ════════════════════════════════════════════════════
//  CHARTS
// ════════════════════════════════════════════════════
function chartColors() {
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  return {
    text: isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)',
    grid: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
  };
}

function makeChart(id, label, data, labels, color, destroyRef) {
  if (destroyRef) destroyRef.destroy();
  const { text } = chartColors();
  return new Chart(document.getElementById(id), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label,
        data,
        borderColor: color,
        backgroundColor: color.replace(')', ',0.12)').replace('rgb','rgba'),
        tension: 0.4,
        fill: true,
        pointBackgroundColor: color,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: false, grid: { color: chartColors().grid }, ticks: { color: text } },
        x: { grid: { display: false }, ticks: { color: text } }
      }
    }
  });
}

function renderCharts(days) {
  const labels = days.map(d => new Date(d.date).toLocaleDateString('en-US', { weekday: 'short' }));
  tempChart     = makeChart('tempChart',     'Temp °C',  days.map(d => d.day.avgtemp_c),          labels, 'rgb(56,189,248)',  tempChart);
  humidityChart = makeChart('humidityChart', 'Humidity', days.map(d => d.day.avghumidity),         labels, 'rgb(129,140,248)', humidityChart);
  windChart     = makeChart('windChart',     'Wind km/h',days.map(d => d.day.maxwind_kph),         labels, 'rgb(251,146,60)',  windChart);
  rainChart     = makeChart('rainChart',     'Rain %',   days.map(d => d.day.daily_chance_of_rain),labels, 'rgb(96,165,250)',  rainChart);
}

function updateGraphColors() {
  // Just re-render if we have current data
  if (currentCity) getWeather(currentCity);
}

// ════════════════════════════════════════════════════
//  WIND MAP (OpenStreetMap embed)
// ════════════════════════════════════════════════════
function renderMap(city) {
  const wrap = document.getElementById('map-embed-wrap');
  if (wrap.innerHTML) return; // already loaded
  // Use windy.com embedded map – free for personal use
  wrap.innerHTML = `<iframe src="https://embed.windy.com/embed2.html?lat=20&lon=78&detailLat=20&detailLon=78&zoom=5&level=surface&overlay=wind&product=ecmwf&menu=&message=&marker=&calendar=now&pressure=&type=map&location=coordinates&detail=&metricWind=km%2Fh&metricTemp=%C2%B0C&radarRange=-1" frameborder="0"></iframe>`;
}

// ════════════════════════════════════════════════════
//  TEMPERATURE ALERTS
// ════════════════════════════════════════════════════
function toggleAlertPanel() {
  document.getElementById('alert-panel').classList.toggle('hidden');
}

function addAlert() {
  const city = document.getElementById('alert-city-input').value.trim();
  const thr  = parseFloat(document.getElementById('alert-threshold').value) || 35;
  if (!city) { showToast('Enter a city name', 'danger'); return; }

  const id = Date.now();
  alerts.push({ id, city, threshold: thr, triggered: false });
  saveAlerts();
  renderAlertList();
  document.getElementById('alert-city-input').value = '';
  showToast(`Alert added for ${city} > ${thr}°C`, 'success');

  // Check immediately
  checkSingleAlert(alerts[alerts.length - 1]);
}

function removeAlert(id) {
  alerts = alerts.filter(a => a.id !== id);
  saveAlerts();
  renderAlertList();
}

function saveAlerts() {
  localStorage.setItem('d4c_alerts', JSON.stringify(alerts));
}

function renderAlertList() {
  const list = document.getElementById('alert-list');
  if (!list) return;
  list.innerHTML = '';
  if (!alerts.length) {
    list.innerHTML = '<p style="font-size:13px;color:var(--text3);text-align:center;padding:8px">No alerts set</p>';
    return;
  }
  alerts.forEach(a => {
    const d = document.createElement('div');
    d.className = 'alert-item' + (a.triggered ? ' triggered' : '');
    d.innerHTML = `
      <div class="alert-item-left">
        ${a.triggered ? '🔴' : '🔔'} ${a.city}
        <span>Alert if &gt; ${a.threshold}°C ${a.triggered ? '· ⚠️ Triggered!' : ''}</span>
      </div>
      <button onclick="removeAlert(${a.id})">✕</button>
    `;
    list.appendChild(d);
  });

  // Update badge
  const triggered = alerts.filter(a => a.triggered).length;
  const badge = document.getElementById('alert-count');
  if (triggered > 0) {
    badge.textContent = triggered;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

async function checkSingleAlert(alert) {
  try {
    const res = await fetch(`https://api.weatherapi.com/v1/current.json?key=${API_KEY}&q=${encodeURIComponent(alert.city)}&aqi=no`);
    const data = await res.json();
    if (data.error) return;
    const temp = data.current.temp_c;
    if (temp >= alert.threshold && !alert.triggered) {
      alert.triggered = true;
      saveAlerts();
      renderAlertList();
      showToast(`🌡️ ${alert.city} is ${Math.round(temp)}°C! Above your ${alert.threshold}°C threshold.`, 'danger');

      // Browser notification
      if (Notification.permission === 'granted') {
        new Notification(`🌡️ Heat Alert – ${alert.city}`, {
          body: `Temperature is ${Math.round(temp)}°C, above your ${alert.threshold}°C threshold.`,
          icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🌤️</text></svg>'
        });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(p => {
          if (p === 'granted') new Notification(`🌡️ Heat Alert – ${alert.city}`, { body: `Temp is ${Math.round(temp)}°C` });
        });
      }
    } else if (temp < alert.threshold && alert.triggered) {
      alert.triggered = false;
      saveAlerts();
      renderAlertList();
    }
  } catch(e) {}
}

function checkAlerts(city, currentTemp) {
  alerts.forEach(a => {
    if (a.city.toLowerCase() === city.toLowerCase()) {
      if (currentTemp >= a.threshold && !a.triggered) {
        a.triggered = true;
        saveAlerts();
        renderAlertList();
        showToast(`🌡️ ${city} is ${Math.round(currentTemp)}°C! Above your ${a.threshold}°C alert.`, 'danger');
      } else if (currentTemp < a.threshold) {
        a.triggered = false;
      }
    }
  });
  saveAlerts();
  renderAlertList();
}

// Background polling – check all alerts every 10 minutes
setInterval(() => { alerts.forEach(checkSingleAlert); }, 10 * 60 * 1000);

// ════════════════════════════════════════════════════
//  PINNED CITIES
// ════════════════════════════════════════════════════
function pinCurrentCity() {
  if (!currentCity) { showToast('Search a city first'); return; }
  if (pinnedCities.includes(currentCity)) { showToast('Already pinned'); return; }
  pinnedCities.push(currentCity);
  localStorage.setItem('d4c_pinned', JSON.stringify(pinnedCities));
  renderSavedCities();
  showToast(`📌 ${currentCity} pinned!`, 'success');
}

function removePin(city) {
  pinnedCities = pinnedCities.filter(c => c !== city);
  localStorage.setItem('d4c_pinned', JSON.stringify(pinnedCities));
  renderSavedCities();
}

function renderSavedCities() {
  const wrap = document.getElementById('saved-cities-wrap');
  if (!wrap) return;
  wrap.innerHTML = '<button class="city-chip add-chip" onclick="pinCurrentCity()">+ Pin current</button>';
  pinnedCities.forEach(city => {
    const chip = document.createElement('button');
    chip.className = 'city-chip';
    chip.innerHTML = `${city} <span class="chip-remove" onclick="event.stopPropagation();removePin('${city}')">✕</span>`;
    chip.addEventListener('click', () => getWeather(city));
    wrap.insertBefore(chip, wrap.firstChild);
  });
}

// ════════════════════════════════════════════════════
//  EMOJI HELPER
// ════════════════════════════════════════════════════
function conditionEmoji(code, isDay) {
  if (code === 1000) return isDay ? '☀️' : '🌙';
  if ([1003,1006].includes(code)) return isDay ? '⛅' : '🌥️';
  if ([1009,1030].includes(code)) return '☁️';
  if ([1063,1150,1153,1180,1183].includes(code)) return '🌦️';
  if ([1186,1189,1192,1195,1240,1243,1246].includes(code)) return '🌧️';
  if ([1273,1276].includes(code)) return '⛈️';
  if ([1066,1114,1210,1213,1216,1219,1222,1225,1255,1258].includes(code)) return '❄️';
  if ([1069,1072,1168,1171,1198,1201,1204,1207,1249,1252].includes(code)) return '🌨️';
  if ([1087,1279,1282].includes(code)) return '🌩️';
  if (code === 1135 || code === 1147) return '🌫️';
  return '🌤️';
}

// ════════════════════════════════════════════════════
//  UTILITY
// ════════════════════════════════════════════════════
function debounce(fn, delay) {
  let t;
  return function(...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), delay); };
}
