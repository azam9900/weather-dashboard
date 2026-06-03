// ============================================================
//  WeatherScope — script.js
//  OpenWeatherMap API integration
//  Replace API_KEY with your actual key from openweathermap.org
// ============================================================

const API_KEY = '5bde1ffbee0345c6f1afbc07b255421f';   // <-- Paste your key here
const BASE    = 'https://api.openweathermap.org/data/2.5';
const ONE_CALL = 'https://api.openweathermap.org/data/3.0/onecall';

let unit = 'C';   // current temp unit
let lastLat = null;
let lastLon = null;

// ── Utility: C → F ──────────────────────────────────────────
function toF(c) { return Math.round(c * 9 / 5 + 32); }
function displayTemp(c) { return unit === 'C' ? Math.round(c) : toF(c); }
function displayUnit() { return unit === 'C' ? '°C' : '°F'; }

// ── Live clock ───────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  document.getElementById('nav-clock').textContent =
    now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
    ' — ' +
    now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// ── Unit toggle ──────────────────────────────────────────────
function setUnit(u, btn) {
  unit = u;
  document.querySelectorAll('.nav-unit-toggle button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (lastLat !== null) fetchWeather(lastLat, lastLon);
}

// ── Search city by name ──────────────────────────────────────
async function searchCity() {
  const q = document.getElementById('search-input').value.trim();
  if (!q) return;
  try {
    const res  = await fetch(`${BASE}/weather?q=${encodeURIComponent(q)}&appid=${API_KEY}&units=metric`);
    const data = await res.json();
    if (data.cod !== 200) { showError('City not found. Try another name.'); return; }
    document.querySelectorAll('.quick-city').forEach(b => b.classList.remove('active'));
    document.getElementById('search-input').value = '';
    fetchWeather(data.coord.lat, data.coord.lon, data.name, data.sys.country);
  } catch (e) {
    showError('Network error. Check your connection.');
  }
}

// ── Quick-city buttons ───────────────────────────────────────
async function loadCity(cityName, btn) {
  document.querySelectorAll('.quick-city').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  try {
    const res  = await fetch(`${BASE}/weather?q=${encodeURIComponent(cityName)}&appid=${API_KEY}&units=metric`);
    const data = await res.json();
    if (data.cod !== 200) { showError('City not found.'); return; }
    fetchWeather(data.coord.lat, data.coord.lon, data.name, data.sys.country);
  } catch (e) {
    showError('Network error. Check your connection.');
  }
}

// ── Core fetch: current + forecast ──────────────────────────
async function fetchWeather(lat, lon, cityName, country) {
  lastLat = lat;
  lastLon = lon;

  try {
    // Current weather
    const curRes  = await fetch(`${BASE}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
    const curData = await curRes.json();

    // 5-day / 3-hour forecast
    const fcRes  = await fetch(`${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
    const fcData = await fcRes.json();

    renderCurrent(curData, cityName, country);
    renderHourly(fcData);
    renderWeekly(fcData);
    renderWind(curData);
    renderAtmosphere(curData);
    renderUV(curData);

    document.getElementById('live-badge').textContent = '● Live';

  } catch (e) {
    showError('Failed to fetch weather data. Check your API key.');
  }
}

// ── Render: current conditions ───────────────────────────────
function renderCurrent(d, cityName, country) {
  const name    = cityName || d.name;
  const cnt     = country  || d.sys.country;
  const tempC   = d.main.temp;
  const feelsC  = d.main.feels_like;
  const cond    = d.weather[0].description.replace(/\b\w/g, c => c.toUpperCase());
  const icon    = owmIcon(d.weather[0].icon);

  document.getElementById('city-name').textContent   = name;
  document.getElementById('city-region').textContent = cnt;

  const now = new Date();
  document.getElementById('cur-date').innerHTML =
    now.toLocaleDateString('en-US', { weekday: 'long' }) + '<br>' +
    now.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

  document.getElementById('main-icon').textContent  = icon;
  document.getElementById('main-temp').textContent  = displayTemp(tempC);
  document.getElementById('temp-unit').textContent  = displayUnit();
  document.getElementById('main-cond').textContent  = cond;
  document.getElementById('feels-like').textContent = `Feels like ${displayTemp(feelsC)}${displayUnit()}`;

  document.getElementById('s-hum').textContent  = d.main.humidity + '%';
  document.getElementById('s-wind').textContent = Math.round(d.wind.speed * 3.6) + ' km/h';
  document.getElementById('s-vis').textContent  = d.visibility ? (d.visibility / 1000).toFixed(1) + ' km' : 'N/A';
  document.getElementById('s-pres').textContent = d.main.pressure + ' hPa';

  // Sun & Sky
  const srTime = new Date(d.sys.sunrise * 1000);
  const ssTime = new Date(d.sys.sunset  * 1000);
  document.getElementById('sunrise').textContent = srTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('sunset').textContent  = ssTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const daylightMs = (d.sys.sunset - d.sys.sunrise) * 1000;
  const dlH = Math.floor(daylightMs / 3600000);
  const dlM = Math.floor((daylightMs % 3600000) / 60000);
  document.getElementById('daylight-label').textContent = `${dlH}h ${dlM}m daylight`;

  const nowTs = Date.now();
  const pct   = Math.min(100, Math.max(0,
    Math.round((nowTs - d.sys.sunrise * 1000) / (daylightMs) * 100)
  ));
  document.getElementById('sun-progress').style.width = pct + '%';

  // Dew point approximation
  const td = Math.round(tempC - (100 - d.main.humidity) / 5);
  document.getElementById('dew-point').textContent      = displayTemp(td) + displayUnit();
  document.getElementById('cloud-cover').textContent    = d.clouds.all + '%';
  document.getElementById('humidity-extra').textContent = d.main.humidity + '%';
  document.getElementById('precip').textContent         = d.rain ? (d.rain['1h'] || 0).toFixed(1) + ' mm' : '0.0 mm';
}

// ── Render: hourly (next 8 slots = 24h) ─────────────────────
function renderHourly(fc) {
  const slots = fc.list.slice(0, 8);
  const html  = slots.map((s, i) => {
    const t    = new Date(s.dt * 1000);
    const time = i === 0 ? 'Now' : t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const icon = owmIcon(s.weather[0].icon);
    const rain = s.pop ? Math.round(s.pop * 100) + '%' : '0%';
    return `
      <div class="hour-card${i === 0 ? ' now' : ''}">
        <div class="hr-time">${time}</div>
        <div class="hr-icon">${icon}</div>
        <div class="hour-t">${displayTemp(s.main.temp)}°</div>
        <div class="hr-rain" style="color:${s.pop > 0.1 ? '#4299e1' : 'var(--slate-light)'}">${rain}</div>
      </div>`;
  }).join('');
  document.getElementById('hourly-row').innerHTML = html;
}

// ── Render: 5-day (one slot per day at ~noon) ────────────────
function renderWeekly(fc) {
  const days   = {};
  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  fc.list.forEach(s => {
    const d   = new Date(s.dt * 1000);
    const key = d.toDateString();
    if (!days[key]) days[key] = { hi: -999, lo: 999, icon: s.weather[0].icon, desc: s.weather[0].description, pop: 0 };
    if (s.main.temp_max > days[key].hi) days[key].hi = s.main.temp_max;
    if (s.main.temp_min < days[key].lo) days[key].lo = s.main.temp_min;
    if (s.pop > days[key].pop) days[key].pop = s.pop;
    if (d.getHours() >= 11 && d.getHours() <= 13) {
      days[key].icon = s.weather[0].icon;
      days[key].desc = s.weather[0].description.replace(/\b\w/g, c => c.toUpperCase());
    }
  });

  const entries = Object.entries(days).slice(0, 5);
  const hiVals  = entries.map(([,v]) => v.hi);
  const loVals  = entries.map(([,v]) => v.lo);
  const mn = Math.min(...loVals), mx = Math.max(...hiVals);

  const today = new Date().toDateString();
  const html  = entries.map(([key, v], i) => {
    const pct  = mx !== mn ? Math.round(((v.hi - mn) / (mx - mn)) * 100) : 50;
    const d    = new Date(key);
    const name = i === 0 && key === today ? 'Today' : dayNames[d.getDay()];
    const icon = owmIcon(v.icon);
    const rain = Math.round(v.pop * 100) + '%';
    return `
      <div class="day-row">
        <div class="day-name">${name}</div>
        <div class="day-icon-sm">${icon}</div>
        <div class="day-desc">${v.desc}</div>
        <div class="day-hi" style="font-size:0.75rem;color:${v.pop > 0.3 ? '#4299e1':'var(--slate-light)'};width:36px;">${rain}</div>
        <div class="range-bar">
          <div class="range-track">
            <div class="range-fill" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="day-hi">${displayTemp(v.hi)}°</div>
        <div class="day-lo">${displayTemp(v.lo)}°</div>
      </div>`;
  }).join('');
  document.getElementById('weekly-body').innerHTML = html;
}

// ── Render: atmosphere card ──────────────────────────────────
function renderAtmosphere(d) {
  document.getElementById('aqi-num').textContent   = d.main.pressure;
  document.getElementById('aqi-label').textContent = 'hPa';

  const td = Math.round(d.main.temp - (100 - d.main.humidity) / 5);
  document.getElementById('atm-hum').textContent   = d.main.humidity + '%';
  document.getElementById('atm-dew').textContent   = displayTemp(td) + displayUnit();
  document.getElementById('atm-cloud').textContent = d.clouds.all + '%';
  document.getElementById('atm-vis').textContent   = d.visibility ? (d.visibility / 1000).toFixed(1) + ' km' : 'N/A';
}

// ── Render: UV index (estimated from cloud cover + time) ─────
function renderUV(d) {
  // OWM free tier doesn't include UV — estimate from clouds & time
  const hour   = new Date().getHours();
  const clouds = d.clouds.all;
  let uv = 0;
  if (hour >= 6 && hour <= 18) {
    const peak = 10 * Math.sin(Math.PI * (hour - 6) / 12);
    uv = Math.max(0, Math.round(peak * (1 - clouds / 130)));
  }

  const pct = Math.min(100, Math.round((uv / 11) * 100));
  document.getElementById('uv-num').textContent        = uv;
  document.getElementById('uv-arrow').style.left       = pct + '%';

  let rec;
  if (uv <= 2)       rec = '🟢 Low UV. No protection needed for most people.';
  else if (uv <= 5)  rec = '🟡 Moderate UV. SPF 30+ recommended if outdoors.';
  else if (uv <= 7)  rec = '🟠 High UV. Wear SPF 50+, seek shade midday.';
  else if (uv <= 10) rec = '🔴 Very High UV. SPF 50+, protective clothing required.';
  else               rec = '🟣 Extreme UV. Avoid outdoor activity 10am–4pm.';
  document.getElementById('uv-rec').textContent = rec;
}

// ── Render: wind compass ─────────────────────────────────────
function renderWind(d) {
  const spd = Math.round(d.wind.speed * 3.6);
  const deg = d.wind.deg || 0;
  const gust = d.wind.gust ? Math.round(d.wind.gust * 3.6) : Math.round(spd * 1.4);
  const bft  = speedToBft(spd);

  document.getElementById('w-speed').textContent = spd;
  document.getElementById('w-dir').textContent   = degToCompass(deg);
  document.getElementById('w-gust').textContent  = gust;
  document.getElementById('w-bft').textContent   = bft;

  const needle = document.getElementById('wind-needle');
  needle.setAttribute('transform', `rotate(${deg}, 60, 60)`);
}

// ── Helpers ──────────────────────────────────────────────────
function degToCompass(deg) {
  const dirs = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}

function speedToBft(kmh) {
  const scale = [1,6,12,20,29,39,50,62,75,89,103,118];
  return scale.findIndex(v => kmh < v) + (kmh < 1 ? 0 : 0) || 12;
}

function owmIcon(code) {
  const map = {
    '01d':'☀️','01n':'🌙','02d':'⛅','02n':'⛅',
    '03d':'☁️','03n':'☁️','04d':'☁️','04n':'☁️',
    '09d':'🌧️','09n':'🌧️','10d':'🌦️','10n':'🌦️',
    '11d':'⛈️','11n':'⛈️','13d':'❄️','13n':'❄️',
    '50d':'🌫️','50n':'🌫️'
  };
  return map[code] || '🌡️';
}

function showError(msg) {
  document.getElementById('main-cond').textContent = '⚠️ ' + msg;
  document.getElementById('live-badge').textContent = '● Error';
  console.error(msg);
}

// ── Init ─────────────────────────────────────────────────────
updateClock();
setInterval(updateClock, 1000);

// Auto detect location on start
function detectLocation() {
  if (!navigator.geolocation) {
    // Browser support nahi — fallback to Faizabad
    loadCity('Faizabad', document.querySelector('.quick-city.active'));
    return;
  }

  document.getElementById('live-badge').textContent = '● Detecting…';
  document.getElementById('main-cond').textContent  = 'Detecting your location…';

  navigator.geolocation.getCurrentPosition(
    // Success
    async (pos) => {
      const { latitude, longitude } = pos.coords;

      // Reverse geocode — city name get karo
      try {
        const res  = await fetch(
          `https://api.openweathermap.org/geo/1.0/reverse?lat=${latitude}&lon=${longitude}&limit=1&appid=${API_KEY}`
        );
        const data = await res.json();
        const city    = data[0]?.name    || 'Your Location';
        const country = data[0]?.country || '';
        fetchWeather(latitude, longitude, city, country);
      } catch (e) {
        fetchWeather(latitude, longitude, 'Your Location', '');
      }
    },
    // Error (user ne deny kiya)
    () => {
      loadCity('Faizabad', document.querySelector('.quick-city.active'));
    },
    { timeout: 8000 }
  );
}

detectLocation();
