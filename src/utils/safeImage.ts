// Pictures (logo, QR code, signature, item photos) are always small images made by
// this app and kept INSIDE the data as "data:image/..." text. A restored backup or a
// synced record could in theory hold something else (for example a web address that
// tells another server when the invoice is opened), so only these picture types are shown.
const SAFE_IMAGE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i

export function safeImage(src: string | null | undefined): string | undefined {
  return src && SAFE_IMAGE.test(src) ? src : undefined
}
