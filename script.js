
const API_KEY = '180e5e8ced2e66d5b45566145f1f66db';
const BASE    = 'https://api.openweathermap.org/data/2.5';

let unit     = 'C';
let lastData = null;

function toF(c)         { return Math.round(c * 9 / 5 + 32); }
function displayTemp(c) { return unit === 'C' ? Math.round(c) : toF(c); }

function fmtDate(d) {
  return d.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

function getWeatherIcon(id, isDay) {
  if (id >= 200 && id < 300) return '⛈️';
  if (id >= 300 && id < 400) return '🌦️';
  if (id >= 500 && id < 600) {
    if (id === 500) return '🌧️';
    if (id >= 502) return '⛈️';
    return '🌧️';
  }
  if (id >= 600 && id < 700) return '❄️';
  if (id >= 700 && id < 800) return '🌫️';
  if (id === 800) return isDay ? '☀️' : '🌙';
  if (id === 801) return isDay ? '🌤️' : '🌙';
  if (id === 802) return '⛅';
  if (id === 803 || id === 804) return '☁️';
  return '🌡️';
}

function setUnit(u) {
  unit = u;

  document.getElementById('btn-c').className = 'unit-btn' + (u === 'C' ? ' active' : '');
  document.getElementById('btn-f').className = 'unit-btn' + (u === 'F' ? ' active' : '');

  const c2 = document.getElementById('btn-c2');
  const f2 = document.getElementById('btn-f2');
  if (c2) c2.className = 'unit-btn-sm' + (u === 'C' ? ' active' : '');
  if (f2) f2.className = 'unit-btn-sm' + (u === 'F' ? ' active' : '');

  if (lastData) renderWeather(lastData.current, lastData.forecast);
}

function showError(msg) {
  const el = document.getElementById('error-msg');
  el.textContent = msg;
  el.style.display = 'block';
  document.getElementById('loading').style.display = 'none';
}

function hideError() {
  document.getElementById('error-msg').style.display = 'none';
}

function showLoading() {
  document.getElementById('loading').style.display = 'block';
  hideError();
}

function hideLoading() {
  document.getElementById('loading').style.display = 'none';
}

async function getWeather() {
  const city = document.getElementById('city-input').value.trim();
  if (!city) { showError('Please enter a city name.'); return; }

  showLoading();

  try {
    const [curRes, foreRes] = await Promise.all([
      fetch(`${BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`),
      fetch(`${BASE}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`)
    ]);

    const cur  = await curRes.json();
    const fore = await foreRes.json();

    if (cur.cod && cur.cod !== 200) {
      showError('City not found. Please check the spelling and try again.');
      return;
    }

    lastData = { current: cur, forecast: fore };
    renderWeather(cur, fore);

  } catch (err) {
    showError('Network error. Please check your internet connection.');
    console.error(err);
  }
}

function getGeoWeather() {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }

  showLoading();

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      try {
        const [curRes, foreRes] = await Promise.all([
          fetch(`${BASE}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`),
          fetch(`${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`)
        ]);

        const cur  = await curRes.json();
        const fore = await foreRes.json();

        lastData = { current: cur, forecast: fore };
        renderWeather(cur, fore);

      } catch (err) {
        showError('Could not fetch weather for your location.');
        console.error(err);
      }
    },
    () => showError('Location access denied. Please allow location or search by city.')
  );
}

function renderWeather(cur, fore) {
  hideLoading();
  hideError();

  const now     = Date.now();
  const sunrise = cur.sys.sunrise * 1000;
  const sunset  = cur.sys.sunset  * 1000;
  const isDay   = now > sunrise && now < sunset;
  const wid     = cur.weather[0].id;

  document.getElementById('w-city').textContent  = `${cur.name}, ${cur.sys.country}`;
  document.getElementById('w-date').textContent  = fmtDate(new Date());
  document.getElementById('w-icon').textContent  = getWeatherIcon(wid, isDay);
  document.getElementById('w-temp').textContent  = displayTemp(cur.main.temp);
  document.getElementById('w-unit').textContent  = '°' + unit;
  document.getElementById('w-desc').textContent  = cur.weather[0].description;
  document.getElementById('w-feels').textContent = displayTemp(cur.main.feels_like) + '°';
  document.getElementById('w-hum').textContent   = cur.main.humidity + '%';
  document.getElementById('w-wind').textContent  = Math.round(cur.wind.speed * 3.6);
  document.getElementById('w-vis').textContent   = cur.visibility
    ? (cur.visibility / 1000).toFixed(1) : '—';
  document.getElementById('w-pres').textContent  = cur.main.pressure;

  const uvVal = estimateUV(wid, isDay);
  document.getElementById('w-uv').textContent       = uvVal;
  document.getElementById('w-uv-label').textContent = uvLabel(uvVal);

  buildForecast(fore);

  document.getElementById('search-view').style.display = 'none';
  document.getElementById('weather-view').style.display = 'block';

  setUnit(unit);
}

function estimateUV(wid, isDay) {
  if (!isDay) return 0;
  if (wid >= 200 && wid < 600) return Math.floor(Math.random() * 2) + 1;
  if (wid >= 600 && wid < 800) return Math.floor(Math.random() * 2) + 1;
  if (wid === 800) return Math.floor(Math.random() * 4) + 6;
  if (wid <= 802)  return Math.floor(Math.random() * 3) + 3;
  return 2;
}

function uvLabel(val) {
  if (val <= 2) return 'low';
  if (val <= 5) return 'moderate';
  if (val <= 7) return 'high';
  return 'very high';
}

function buildForecast(fore) {
  const days     = {};
  const todayKey = new Date().toLocaleDateString('en-US', { weekday: 'short' });

  fore.list.forEach((f) => {
    const key = new Date(f.dt * 1000).toLocaleDateString('en-US', { weekday: 'short' });
    if (key === todayKey) return;
    if (!days[key]) {
      days[key] = { hi: -Infinity, lo: Infinity, id: f.weather[0].id };
    }
    days[key].hi = Math.max(days[key].hi, f.main.temp_max);
    days[key].lo = Math.min(days[key].lo, f.main.temp_min);
  });

  const row = document.getElementById('forecast-row');
  row.innerHTML = '';

  Object.entries(days).slice(0, 5).forEach(([day, d]) => {
    const icon = getWeatherIcon(d.id, true);
    row.innerHTML += `
      <div class="forecast-card">
        <div class="fc-day">${day}</div>
        <span class="fc-icon">${icon}</span>
        <div class="fc-temp">${displayTemp(d.hi)}°</div>
        <div class="fc-lo">${displayTemp(d.lo)}°</div>
      </div>`;
  });
}

function goBack() {
  document.getElementById('weather-view').style.display = 'none';
  document.getElementById('search-view').style.display  = 'flex';
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('city-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') getWeather();
  });
});