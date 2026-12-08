/** Unit conversion tables. Linear units convert via a factor to the base unit. */
export interface Unit { id: string; label: string; factor?: number; toBase?: (v: number) => number; fromBase?: (v: number) => number }
export interface Quantity { id: string; label: string; base: string; units: Unit[] }

export const QUANTITIES: Quantity[] = [
  { id: "length", label: "Length", base: "m", units: [
    { id: "mm", label: "Millimetre (mm)", factor: 0.001 }, { id: "cm", label: "Centimetre (cm)", factor: 0.01 }, { id: "m", label: "Metre (m)", factor: 1 },
    { id: "km", label: "Kilometre (km)", factor: 1000 }, { id: "in", label: "Inch (in)", factor: 0.0254 }, { id: "ft", label: "Foot (ft)", factor: 0.3048 },
    { id: "yd", label: "Yard (yd)", factor: 0.9144 }, { id: "mi", label: "Mile (mi)", factor: 1609.344 }, { id: "nmi", label: "Nautical mile", factor: 1852 },
    { id: "um", label: "Micrometre (µm)", factor: 1e-6 }, { id: "nm", label: "Nanometre (nm)", factor: 1e-9 }, { id: "ly", label: "Light-year", factor: 9.4607304725808e15 },
  ] },
  { id: "mass", label: "Weight / mass", base: "kg", units: [
    { id: "mg", label: "Milligram (mg)", factor: 1e-6 }, { id: "g", label: "Gram (g)", factor: 0.001 }, { id: "kg", label: "Kilogram (kg)", factor: 1 },
    { id: "t", label: "Tonne (t)", factor: 1000 }, { id: "quintal", label: "Quintal (100 kg)", factor: 100 }, { id: "oz", label: "Ounce (oz)", factor: 0.028349523125 },
    { id: "lb", label: "Pound (lb)", factor: 0.45359237 }, { id: "st", label: "Stone (st)", factor: 6.35029318 }, { id: "ct", label: "Carat (ct)", factor: 0.0002 },
    { id: "tola", label: "Tola (11.6638 g)", factor: 0.0116638038 }, { id: "ust", label: "Short ton (US)", factor: 907.18474 },
  ] },
  { id: "temperature", label: "Temperature", base: "c", units: [
    { id: "c", label: "Celsius (°C)", toBase: (v) => v, fromBase: (v) => v },
    { id: "f", label: "Fahrenheit (°F)", toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
    { id: "k", label: "Kelvin (K)", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    { id: "r", label: "Rankine (°R)", toBase: (v) => ((v - 491.67) * 5) / 9, fromBase: (v) => ((v + 273.15) * 9) / 5 },
  ] },
  { id: "speed", label: "Speed", base: "mps", units: [
    { id: "mps", label: "Metres/second (m/s)", factor: 1 }, { id: "kmh", label: "Kilometres/hour (km/h)", factor: 1 / 3.6 },
    { id: "mph", label: "Miles/hour (mph)", factor: 0.44704 }, { id: "kn", label: "Knot (kn)", factor: 1852 / 3600 }, { id: "fps", label: "Feet/second (ft/s)", factor: 0.3048 },
    { id: "mach", label: "Mach (at sea level, 15 °C)", factor: 340.29 },
  ] },
  { id: "area", label: "Area", base: "m2", units: [
    { id: "cm2", label: "Square centimetre", factor: 1e-4 }, { id: "m2", label: "Square metre (m²)", factor: 1 }, { id: "km2", label: "Square kilometre", factor: 1e6 },
    { id: "ha", label: "Hectare (ha)", factor: 10000 }, { id: "acre", label: "Acre", factor: 4046.8564224 }, { id: "in2", label: "Square inch", factor: 0.00064516 },
    { id: "ft2", label: "Square foot (sq ft)", factor: 0.09290304 }, { id: "yd2", label: "Square yard (gaj)", factor: 0.83612736 }, { id: "mi2", label: "Square mile", factor: 2589988.110336 },
    { id: "cent", label: "Cent (1/100 acre)", factor: 40.468564224 }, { id: "guntha", label: "Guntha (121 sq yd)", factor: 101.17141056 },
  ] },
  { id: "volume", label: "Volume", base: "l", units: [
    { id: "ml", label: "Millilitre (ml)", factor: 0.001 }, { id: "l", label: "Litre (l)", factor: 1 }, { id: "m3", label: "Cubic metre (m³)", factor: 1000 },
    { id: "tsp", label: "Teaspoon (metric, 5 ml)", factor: 0.005 }, { id: "tbsp", label: "Tablespoon (metric, 15 ml)", factor: 0.015 }, { id: "cup", label: "Cup (metric, 250 ml)", factor: 0.25 },
    { id: "usgal", label: "US gallon", factor: 3.785411784 }, { id: "ukgal", label: "UK gallon", factor: 4.54609 }, { id: "usfloz", label: "US fluid ounce", factor: 0.0295735295625 },
    { id: "uscup", label: "US cup", factor: 0.2365882365 }, { id: "ft3", label: "Cubic foot", factor: 28.316846592 }, { id: "in3", label: "Cubic inch", factor: 0.016387064 },
  ] },
  { id: "data", label: "Data storage", base: "B", units: [
    { id: "bit", label: "Bit", factor: 1 / 8 }, { id: "B", label: "Byte (B)", factor: 1 },
    { id: "KB", label: "Kilobyte (kB, 1000)", factor: 1e3 }, { id: "MB", label: "Megabyte (MB, 1000²)", factor: 1e6 }, { id: "GB", label: "Gigabyte (GB, 1000³)", factor: 1e9 }, { id: "TB", label: "Terabyte (TB)", factor: 1e12 },
    { id: "KiB", label: "Kibibyte (KiB, 1024)", factor: 1024 }, { id: "MiB", label: "Mebibyte (MiB, 1024²)", factor: 1024 ** 2 }, { id: "GiB", label: "Gibibyte (GiB, 1024³)", factor: 1024 ** 3 }, { id: "TiB", label: "Tebibyte (TiB)", factor: 1024 ** 4 },
    { id: "Mbit", label: "Megabit (Mb)", factor: 1e6 / 8 }, { id: "Gbit", label: "Gigabit (Gb)", factor: 1e9 / 8 },
  ] },
  { id: "time", label: "Time", base: "s", units: [
    { id: "ms", label: "Millisecond", factor: 0.001 }, { id: "s", label: "Second", factor: 1 }, { id: "min", label: "Minute", factor: 60 }, { id: "h", label: "Hour", factor: 3600 },
    { id: "d", label: "Day", factor: 86400 }, { id: "wk", label: "Week", factor: 604800 }, { id: "yr", label: "Year (365.25 days)", factor: 31557600 },
  ] },
  { id: "pressure", label: "Pressure", base: "pa", units: [
    { id: "pa", label: "Pascal (Pa)", factor: 1 }, { id: "kpa", label: "Kilopascal (kPa)", factor: 1000 }, { id: "bar", label: "Bar", factor: 1e5 },
    { id: "atm", label: "Atmosphere (atm)", factor: 101325 }, { id: "psi", label: "PSI (lbf/in²)", factor: 6894.757293168 }, { id: "mmhg", label: "mmHg", factor: 133.322387415 },
  ] },
  { id: "energy", label: "Energy", base: "j", units: [
    { id: "j", label: "Joule (J)", factor: 1 }, { id: "kj", label: "Kilojoule (kJ)", factor: 1000 }, { id: "cal", label: "Calorie (cal)", factor: 4.184 },
    { id: "kcal", label: "Kilocalorie (kcal)", factor: 4184 }, { id: "wh", label: "Watt-hour (Wh)", factor: 3600 }, { id: "kwh", label: "Kilowatt-hour (kWh, unit)", factor: 3.6e6 },
    { id: "btu", label: "BTU", factor: 1055.05585262 }, { id: "ev", label: "Electronvolt (eV)", factor: 1.602176634e-19 },
  ] },
];

export function getQuantity(id: string): Quantity {
  return QUANTITIES.find((q) => q.id === id) ?? QUANTITIES[0];
}

export function convert(value: number, from: Unit, to: Unit): number {
  const base = from.toBase ? from.toBase(value) : value * (from.factor ?? 1);
  return to.fromBase ? to.fromBase(base) : base / (to.factor ?? 1);
}

export function fmtNum(v: number): string {
  if (!Number.isFinite(v)) return "—";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-6) return v.toExponential(6).replace(/\.?0+e/, "e");
  return parseFloat(v.toPrecision(12)).toLocaleString("en-IN", { maximumFractionDigits: 10 });
}
