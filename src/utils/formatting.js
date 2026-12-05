import { API_BASE_URL } from './accountApi';

export function formatCurrency(value) {
  const numericValue = Number.parseFloat(String(value).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(numericValue) ? `₱${numericValue.toFixed(2)}` : '₱0.00';
}

export function mediaUrl(source) {
  if (!source) return '';
  if (/^(data:|blob:|https?:|\/\/)/i.test(source)) return source;
  if (API_BASE_URL && (source.startsWith('/uploads/') || source.startsWith('/api/'))) {
    return `${API_BASE_URL.replace(/\/+$/, '')}${source}`;
  }
  return `${import.meta.env.BASE_URL}${source.replace(/^\//, '')}`;
}
