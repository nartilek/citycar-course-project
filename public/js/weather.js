'use strict';
// Public API Open-Meteo (free, no key): weather forecast for Almaty for 7 days.
// We show it on the rental page, so the client can choose a car for the weather.

const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=43.2389&longitude=76.8897'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + '&timezone=Asia%2FAlmaty&forecast_days=7';

// WMO weather codes -> icon and name.
function weatherInfo(code) {
    if (code === 0) return ['☀️', 'Clear'];
    if (code <= 3) return ['⛅', 'Cloudy'];
    if (code <= 48) return ['🌫️', 'Fog'];
    if (code <= 67 || (code >= 80 && code <= 82)) return ['🌧️', 'Rain'];
    if (code <= 77 || code === 85 || code === 86) return ['❄️', 'Snow'];
    return ['⛈️', 'Storm'];
}

let forecast = [];

async function loadWeather() {
    const box = document.querySelector('#weather');
    box.innerHTML = '<div class="weather-wide"><div class="spinner-border spinner-border-sm" role="status"></div> Loading the forecast...</div>';
    try {
        const response = await fetch(WEATHER_URL);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const { daily } = await response.json();
        forecast = daily.time.map((day, i) => ({
            date: day,
            code: daily.weather_code[i],
            max: Math.round(daily.temperature_2m_max[i]),
            min: Math.round(daily.temperature_2m_min[i]),
            rain: daily.precipitation_probability_max[i],
        }));
        renderWeather();
    } catch {
        box.innerHTML = '<div class="weather-wide text-muted-cc">The forecast is not available now (no connection to Open-Meteo).</div>';
    }
}

// Draw the forecast and mark the trip days. booking.js calls it when the dates change.
function renderWeather(start = '', end = '') {
    if (!forecast.length) return;
    const box = document.querySelector('#weather');
    box.innerHTML = forecast.map((day, i) => {
        const [icon, label] = weatherInfo(day.code);
        const date = new Date(day.date + 'T00:00');
        const selected = start && day.date >= start && (!end || day.date <= end);
        return `
            <div>
                <div class="weather-day ${selected ? 'selected' : ''}" title="${label}" style="animation-delay:${i * 60}ms">
                    <div class="small fw-bold">${date.toLocaleDateString('en-GB', { weekday: 'short' })}</div>
                    <div class="small text-muted-cc">${date.getDate()}.${String(date.getMonth() + 1).padStart(2, '0')}</div>
                    <div class="weather-icon my-1" aria-hidden="true">${icon}</div>
                    <div class="small"><strong>${day.max}°</strong> / ${day.min}°</div>
                </div>
            </div>`;
    }).join('');

    const tripDays = forecast.filter(d => start && d.date >= start && (!end || d.date <= end));
    const tip = document.querySelector('#weather-tip');
    if (tripDays.some(d => weatherInfo(d.code)[1] === 'Snow' || d.min <= -5)) {
        tip.textContent = '❄️ Snow or frost on your trip days. We suggest an SUV with all-wheel drive.';
    } else if (tripDays.length) {
        tip.textContent = '👍 The weather is fine for any car on your trip days.';
    } else {
        tip.textContent = '';
    }
}

loadWeather();
