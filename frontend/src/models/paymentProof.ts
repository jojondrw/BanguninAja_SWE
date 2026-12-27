// Bukti bayar (nota, kuitansi, atau bukti transfer). Batas dan format sama
// dengan validasi backend/internal/billing/payment_proof.go.
export const PAYMENT_PROOF_MAX_BYTES = 5 * 1024 * 1024
export const PDF_TYPE = 'application/pdf'
export const PAYMENT_PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', PDF_TYPE]

export interface PaymentProof {
  fileName: string
  contentType: string
  uploadedAt: string
}

export function paymentProofProblem(file: File): string | null {
  if (!PAYMENT_PROOF_TYPES.includes(file.type)) {
    return 'Bukti bayar harus berformat JPG, PNG, WebP, atau PDF.'
  }
  return file.size > PAYMENT_PROOF_MAX_BYTES ? 'Ukuran bukti bayar paling besar 5 MB.' : null
}
