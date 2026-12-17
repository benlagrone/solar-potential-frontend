import React from 'react';
import { getWeatherDisplay } from '../lib/spaceWeather.js';

const SpaceWeatherNow = ({ weatherData }) => {
  const displayText = getWeatherDisplay(weatherData);

  return (
    <div className="space-weather-now">
      <h2>Current Weather</h2>
      <p>{displayText}</p>
    </div>
  );
};

export default SpaceWeatherNow;