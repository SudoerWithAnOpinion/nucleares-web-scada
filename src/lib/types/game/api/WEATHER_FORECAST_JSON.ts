
type FORECAST_DAY = {
  [key: string]: {
    Temp: number,
    Wind: "LOW" | "MEDIUM" | "STRONG"
    IsRaining: boolean
  }
};

export type WEATHER_FORECAST_JSON = {
  forecast: FORECAST_DAY[]
};