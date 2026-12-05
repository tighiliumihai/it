export const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export function apiRequest(path, body) {
  return fetch(apiUrl + path, {
    credentials: 'include',
    ...(body === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
}
