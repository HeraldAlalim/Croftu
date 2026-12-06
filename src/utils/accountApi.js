// Empty base URL = same origin (the production proxy and the Vite dev proxy both serve /api).
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

async function sendRequest(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };

  let response;
  try {
    // The session lives in an HttpOnly, SameSite=Strict cookie set by the API.
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, credentials: 'include' });
  } catch (error) {
    throw new Error('The account service is unavailable. Please try again later.', { cause: error });
  }

  let result = null;
  if (response.status !== 204) {
    const contentType = response.headers.get('content-type') || '';
    try {
      result = await response.json();
    } catch {
      result = null;
    }
    if (response.ok && result === null && !contentType.includes('application/json')) {
      throw new Error('The account service is unavailable. Please try again later.');
    }
  }
  if (!response.ok) {
    const detail = Array.isArray(result?.detail)
      ? result.detail.map((item) => item.msg).join(' ')
      : result?.detail;
    throw new Error(detail || `Account service request failed (${response.status}).`);
  }
  return result;
}

export function accountRequest(path, options = {}) {
  return sendRequest(path, options);
}

export function publicAccountRequest(path, options = {}) {
  return sendRequest(path, options);
}
