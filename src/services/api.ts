// FreeTube Central API Service with Android APK & Web Fallback Support

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    // When running in standard web browser (AI Studio preview, local dev, or hosted domain)
    if (origin && origin.startsWith('http') && !origin.includes('localhost:5173') && !origin.includes('file:')) {
      return '';
    }
  }
  // When running inside standalone Android APK WebView (file:///android_asset/...)
  // Use cloud backend proxy or configured server
  try {
    const customBackend = localStorage.getItem('freetube_custom_backend');
    if (customBackend && customBackend.startsWith('http')) {
      return customBackend.replace(/\/+$/, '');
    }
  } catch {}

  return 'https://ais-dev-g74bhphlghoaspnvgovh3n-884423516099.asia-east1.run.app';
}

export function getApiUrl(endpoint: string): string {
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    return endpoint;
  }
  const base = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${base}${cleanEndpoint}`;
}

export async function apiFetch(endpoint: string, options?: RequestInit): Promise<Response> {
  const url = getApiUrl(endpoint);
  try {
    const response = await fetch(url, options);
    return response;
  } catch (err) {
    console.warn(`[FreeTube API] Request to ${url} failed, attempting direct fallback:`, err);
    throw err;
  }
}
