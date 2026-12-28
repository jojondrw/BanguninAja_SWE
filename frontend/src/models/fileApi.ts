import { getAccessToken } from '../controllers/sessionStore'
import { API_BASE_URL, ApiError, refreshSession } from '../shared/apiClient'

// Unggahan dan isi berkas tidak berupa JSON, jadi dikirim lewat fetch langsung
// dengan header Authorization dan satu kali coba ulang setelah token disegarkan.
async function authorizedFetch(path: string, init: RequestInit): Promise<Response> {
  const send = () => {
    const accessToken = getAccessToken()
    return fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
  }
  const response = await send()
  if (response.status === 401 && (await refreshSession())) {
    return send()
  }
  return response
}

async function successful(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await authorizedFetch(path, init)
  if (response.ok) {
    return response
  }
  const envelope = (await response.json().catch(() => ({}))) as { error?: { code: string; message: string } }
  throw new ApiError(
    envelope.error?.code ?? 'network_error',
    envelope.error?.message ?? 'Tidak bisa menghubungi server',
    response.status,
  )
}

export async function sendForm<T>(path: string, method: 'POST' | 'PUT', body: FormData): Promise<T> {
  const response = await successful(path, { method, body })
  return ((await response.json()) as { data: T }).data
}

export interface DownloadedFile {
  blob: Blob
  fileName: string
}

const FILE_NAME_PATTERN = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i

export async function downloadFile(path: string, fallbackName: string): Promise<DownloadedFile> {
  const response = await successful(path)
  const match = response.headers.get('Content-Disposition')?.match(FILE_NAME_PATTERN)
  return { blob: await response.blob(), fileName: match ? decodeURIComponent(match[1]) : fallbackName }
}

export async function readFile(path: string): Promise<Blob> {
  return (await successful(path)).blob()
}
