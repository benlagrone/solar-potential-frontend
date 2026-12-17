import { test } from 'node:test';
import assert from 'node:assert';
import { getWeatherDisplay, formatWeatherHistory } from '../lib/spaceWeather.js';

test('getWeatherDisplay handles null weather data', () => {
  const result = getWeatherDisplay(null);
  assert.equal(result, "No weather data available");
});

test('getWeatherDisplay formats weather data correctly', () => {
  const weatherData = {
    temperature: 72,
    conditions: 'Sunny'
  };

  const result = getWeatherDisplay(weatherData);
  assert.equal(result, "Temperature: 72°F, Conditions: Sunny");
});

test('formatWeatherHistory handles empty history', () => {
  const result = formatWeatherHistory(null);
  assert.equal(result, "No weather history available");
});

test('formatWeatherHistory formats history data correctly', () => {
  const historyData = [
    {
      date: '2023-01-01',
      temperature: 65,
      conditions: 'Cloudy'
    },
    {
      date: '2023-01-02',
      temperature: 70,
      conditions: 'Sunny'
    }
  ];

  const result = formatWeatherHistory(historyData);
  assert.equal(result, "Date: 2023-01-01, Temperature: 65°F, Conditions: Cloudy\nDate: 2023-01-02, Temperature: 70°F, Conditions: Sunny");
});