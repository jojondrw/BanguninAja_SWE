import { request } from '../shared/apiClient'
import { readFile, sendForm } from './fileApi'
import type { SitePhoto, SitePhotoUpload } from './sitePhoto'

function photosPath(projectId: string): string {
  return `/projects/${projectId}/site-photos`
}

export const sitePhotoApi = {
  list: (projectId: string) => request<SitePhoto[]>(photosPath(projectId)),

  upload: (projectId: string, upload: SitePhotoUpload): Promise<SitePhoto> => {
    const form = new FormData()
    form.append('file', upload.file)
    form.append('caption', upload.caption.trim())
    if (upload.takenOn) {
      form.append('takenOn', upload.takenOn)
    }
    return sendForm<SitePhoto>(photosPath(projectId), 'POST', form)
  },

  file: (projectId: string, photoId: string) => readFile(`${photosPath(projectId)}/${photoId}/file`),

  remove: (projectId: string, photoId: string) =>
    request<void>(`${photosPath(projectId)}/${photoId}`, { method: 'DELETE' }),
}
