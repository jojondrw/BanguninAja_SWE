const URL_RELEASE_DELAY_MS = 1_000

// Unduhan dipicu lewat tautan sementara ke object URL karena berkasnya datang
// dari fetch yang membawa header Authorization. Nama berkas dikembalikan supaya
// tampilan bisa memberi tahu berkas mana yang sudah diunduh.
export function saveFile(file: { blob: Blob; fileName: string }): string {
  const url = URL.createObjectURL(file.blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), URL_RELEASE_DELAY_MS)
  return file.fileName
}
