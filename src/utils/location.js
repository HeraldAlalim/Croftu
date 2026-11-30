export const ZIP_LOCATION_MAP = {
  '1000': 'Manila CPO, Manila',
  '1001': 'Quiapo, Manila',
  '1002': 'Intramuros, Manila',
  '1003': 'Santa Cruz, Manila',
  '1004': 'Malate, Manila',
  '1005': 'San Miguel, Manila',
  '1006': 'Binondo, Manila',
  '1007': 'Paco, Manila',
  '1008': 'Sampaloc, Manila',
  '1009': 'Santa Ana, Manila',
  '1014': 'Ermita, Manila',
  '1100': 'Quezon City Central',
  '1101': 'Diliman, Quezon City',
  '1105': 'Bungad, Quezon City',
  '1200': 'Makati Central, Makati',
  '1226': 'Poblacion, Makati',
  '1550': 'Mandaluyong City',
  '1600': 'Pasig City',
  '1630': 'Bonifacio Global City, Taguig',
  '1700': 'Parañaque City',
  '1800': 'Marikina City',
  '4000': 'San Pablo, Laguna',
  '6000': 'Cebu City',
  '8000': 'Davao City',
};

export function getLocationByZip(zipCode) {
  if (!zipCode) return 'Location not provided';
  const cleanZip = String(zipCode).trim();
  if (ZIP_LOCATION_MAP[cleanZip]) {
    return ZIP_LOCATION_MAP[cleanZip];
  }
  return `District ${cleanZip}, Metro Manila`;
}

const ZIPCODE_STORAGE_KEY = 'minimal_site_user_zipcode';

export function getStoredZipCode() {
  try {
    return localStorage.getItem(ZIPCODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredZipCode(zip) {
  try {
    const cleanZip = String(zip || '').replace(/\D/g, '');
    localStorage.setItem(ZIPCODE_STORAGE_KEY, cleanZip);
    window.dispatchEvent(new CustomEvent('zipcode_changed', { detail: cleanZip }));
  } catch (err) {
    console.error('Failed to save zipcode', err);
  }
}
