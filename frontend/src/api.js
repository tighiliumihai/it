export const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export function apiRequest(path, body) {
  const options = { credentials: 'include' }

  if (body !== undefined)
  {
    options.method = 'POST'
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }

  return fetch(apiUrl + path, options)
}
