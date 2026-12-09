const tokenKey = 'rideflow.session';
let token = typeof window === 'undefined' ? null : window.sessionStorage.getItem(tokenKey);

export function setAuthToken(nextToken) {
  token = nextToken;
  if (typeof window !== 'undefined') {
    if (nextToken) {
      window.sessionStorage.setItem(tokenKey, nextToken);
    } else {
      window.sessionStorage.removeItem(tokenKey);
    }
  }
}

export function getAuthToken() {
  return token;
}

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const method = options.method || 'GET';
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      method,
      headers,
      body: options.body && !['GET', 'HEAD'].includes(method.toUpperCase()) ? JSON.stringify(options.body) : undefined,
    });
  } catch (cause) {
    throw new Error('RideFlow could not reach its API. Start the app with `npm run dev` and check the MySQL setup.', { cause });
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result.error || (response.status >= 500
      ? "RideFlow's API could not process this request. Start the API with `npm run dev` and check your .env and MySQL setup."
      : 'The request could not be completed.');
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return result;
}
