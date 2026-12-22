// Сервертэй ярих ганц цэг. Туршилтын хувилбарт window.DEMO үед demo.js орлоно.
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || 'Холболт амжилтгүй. Интернетээ шалгаад дахин оролдоно уу.');
    this.status = status;
    this.errors = body?.errors;
  }
}

const demo = window.DEMO ? import('./demo.js') : null;

export async function api(method, path, body) {
  if (demo) return (await demo).handle(method, path, body);
  const file = body instanceof Blob;
  let response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body ? { 'content-type': file ? body.type : 'application/json' } : {},
      body: file ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

export const imageUrl = (id) => (window.DEMO ? window.DEMO_IMAGES?.[id] ?? '' : `/api/images/${id}`);
