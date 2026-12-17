// Plain JavaScript module for space weather logic
export const getWeatherDisplay = (weatherData) => {
  if (!weatherData) {
    return "No weather data available";
  }

  return `Temperature: ${weatherData.temperature}°F, Conditions: ${weatherData.conditions}`;
};

export const formatWeatherHistory = (historyData) => {
  if (!historyData || historyData.length === 0) {
    return "No weather history available";
  }

  return historyData.map(entry =>
    `Date: ${entry.date}, Temperature: ${entry.temperature}°F, Conditions: ${entry.conditions}`
  ).join('\n');
};