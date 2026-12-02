export interface CityOption {
  value: string; // canonical spelling — this exact string is what gets stored in the DB
  label: string; // what's shown in the dropdown (same as value here, kept separate in case you want to localize later)
}

export const CITIES: CityOption[] = [
  { value: "Bengaluru", label: "Bengaluru" },
  { value: "Mumbai", label: "Mumbai" },
  { value: "Delhi", label: "Delhi" },
  { value: "Hyderabad", label: "Hyderabad" },
  { value: "Chennai", label: "Chennai" },
  { value: "Pune", label: "Pune" },
  { value: "Kolkata", label: "Kolkata" },
  { value: "Ahmedabad", label: "Ahmedabad" },
  { value: "Noida", label: "Noida" },
  { value: "Gurugram", label: "Gurugram" },
  { value: "Jaipur", label: "Jaipur" },
  { value: "Chandigarh", label: "Chandigarh" },
  { value: "Kochi", label: "Kochi" },
  { value: "Indore", label: "Indore" },
  { value: "Kurnool", label: "Kurnool" },
];

export const CITY_VALUES: string[] = CITIES.map((c) => c.value);

export function isValidCity(value: string): boolean {
  return CITY_VALUES.includes(value);
}

// Returns the canonical city from the list if the input matches one
// (case-insensitive), otherwise returns a cleaned-up version of the
// input: trimmed, extra spaces collapsed, and title-cased.
export function normalizeCity(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  const match = CITIES.find(
    (c) => c.value.toLowerCase() === cleaned.toLowerCase()
  );
  if (match) return match.value;

  return cleaned
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}