export interface CityGeo {
  name: string;
  country: string;
  lat: number;
  lng: number;
}

export const MOROCCO_CITIES: CityGeo[] = [
  { name: 'Casablanca', country: 'Maroc', lat: 33.5731, lng: -7.5898 },
  { name: 'Rabat', country: 'Maroc', lat: 34.0209, lng: -6.8416 },
  { name: 'Marrakech', country: 'Maroc', lat: 31.6295, lng: -7.9811 },
  { name: 'Tanger', country: 'Maroc', lat: 35.7595, lng: -5.834 },
  { name: 'Agadir', country: 'Maroc', lat: 30.4278, lng: -9.5981 },
  { name: 'Fès', country: 'Maroc', lat: 34.0181, lng: -5.0078 },
  { name: 'Meknès', country: 'Maroc', lat: 33.8935, lng: -5.5473 },
  { name: 'Oujda', country: 'Maroc', lat: 34.6814, lng: -1.9086 },
  { name: 'Tétouan', country: 'Maroc', lat: 35.5785, lng: -5.3684 },
  { name: 'Kénitra', country: 'Maroc', lat: 34.261, lng: -6.5802 },
  { name: 'Essaouira', country: 'Maroc', lat: 31.5085, lng: -9.7595 },
  { name: 'El Jadida', country: 'Maroc', lat: 33.2316, lng: -8.5007 },
  { name: 'Nador', country: 'Maroc', lat: 35.1681, lng: -2.9335 },
  { name: 'Mohammédia', country: 'Maroc', lat: 33.6861, lng: -7.3829 },
  { name: 'Dakhla', country: 'Maroc', lat: 23.6848, lng: -15.957 },
  { name: 'Ouarzazate', country: 'Maroc', lat: 30.9335, lng: -6.937 },
];

export const INTERNATIONAL_CITIES: CityGeo[] = [
  { name: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522 },
  { name: 'Lyon', country: 'France', lat: 45.764, lng: 4.8357 },
  { name: 'Marseille', country: 'France', lat: 43.2965, lng: 5.3698 },
  { name: 'Dubaï', country: 'Émirats Arabes Unis', lat: 25.2048, lng: 55.2708 },
  { name: 'Doha', country: 'Qatar', lat: 25.2854, lng: 51.531 },
  { name: 'Montréal', country: 'Canada', lat: 45.5017, lng: -73.5673 },
  { name: 'Madrid', country: 'Espagne', lat: 40.4168, lng: -3.7038 },
  { name: 'Bruxelles', country: 'Belgique', lat: 50.8503, lng: 4.3517 },
];

export const ALL_LOCATIONS: CityGeo[] = [...MOROCCO_CITIES, ...INTERNATIONAL_CITIES];

export const SUPPORTED_COUNTRIES = [
  'Maroc',
  'France',
  'Émirats Arabes Unis',
  'Qatar',
  'Canada',
  'Espagne',
  'Belgique',
  'Autre',
];

export const HOSPITALITY_SECTORS = [
  'Cuisine',
  'Salle & Service',
  'Bar & Café',
  'Management',
  'Réception & Hôtellerie',
  'Pâtisserie & Boulangerie',
];

export const ESTABLISHMENT_TYPES = [
  'Restaurant',
  'Café',
  'Boulangerie / Pâtisserie',
  'Hôtel & Resort',
  'Bar / Brasserie',
  'Traiteur / Événementiel',
];

export function resolveCityCoordinates(cityName: string, countryName?: string): { lat: number; lng: number } {
  const normalized = cityName.trim().toLowerCase();
  const match = ALL_LOCATIONS.find((c) => c.name.toLowerCase() === normalized);
  if (match) {
    return { lat: match.lat, lng: match.lng };
  }
  if (countryName && countryName !== 'Maroc') {
    const byCountry = ALL_LOCATIONS.find((c) => c.country.toLowerCase() === countryName.toLowerCase());
    if (byCountry) return { lat: byCountry.lat, lng: byCountry.lng };
  }
  // Centre par défaut : Casablanca, Maroc
  return { lat: 33.5731, lng: -7.5898 };
}

export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
