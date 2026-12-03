const MAX_DATA_URL_CHARS = 35_000
const TARGET_SIZE_PX = 200

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Không thể đọc file ảnh này, vui lòng thử ảnh JPG/PNG/WebP khác.'))
    }
    img.src = url
  })
}

export async function compressPortraitFile(
  file: File,
  maxDataUrlLength = MAX_DATA_URL_CHARS,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn đúng file hình ảnh (JPG, PNG, WebP).')
  }

  const img = await loadImageElement(file)
  const canvas = document.createElement('canvas')
  canvas.width = TARGET_SIZE_PX
  canvas.height = TARGET_SIZE_PX
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.')
  }

  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const sx = (img.naturalWidth - side) / 2
  const sy = (img.naturalHeight - side) / 2
  ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX)

  const attempts: Array<{ mime: string; quality: number }> = [
    { mime: 'image/webp', quality: 0.8 },
    { mime: 'image/webp', quality: 0.65 },
    { mime: 'image/webp', quality: 0.5 },
    { mime: 'image/webp', quality: 0.35 },
    { mime: 'image/jpeg', quality: 0.7 },
    { mime: 'image/jpeg', quality: 0.5 },
    { mime: 'image/jpeg', quality: 0.35 },
  ]

  for (const { mime, quality } of attempts) {
    const dataUrl = canvas.toDataURL(mime, quality)
    if (dataUrl.startsWith(`data:${mime}`) && dataUrl.length <= maxDataUrlLength) {
      return dataUrl
    }
  }

  throw new Error('Ảnh quá nặng sau khi nén, vui lòng chọn ảnh đơn giản hơn hoặc dán link ảnh.')
}
