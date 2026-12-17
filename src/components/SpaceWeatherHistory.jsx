import React from 'react';
import { formatWeatherHistory } from '../lib/spaceWeather.js';

const SpaceWeatherHistory = ({ historyData }) => {
  const displayText = formatWeatherHistory(historyData);

  return (
    <div className="space-weather-history">
      <h2>Weather History</h2>
      <p>{displayText}</p>
    </div>
  );
};

export default SpaceWeatherHistory;