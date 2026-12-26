const read = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result as string)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

const longest = 1200
const small = 60 * 1024

// Pages cannot load pictures from the web, so the picture goes inside the
// HTML. Large photos are resized first to leave room under the page limit.
export async function imageTag(file: File) {
  const alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/[&<>"]/g, '')
  try {
    const bitmap = file.type === 'image/svg+xml' ? null : await createImageBitmap(file)
    // Redrawing would freeze an animation, and would not make a small file smaller.
    if (!bitmap || file.type === 'image/gif' || (file.size <= small && Math.max(bitmap.width, bitmap.height) <= longest)) {
      return tag(await read(file), alt, bitmap)
    }
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const encode = (type: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, .82))
    // A browser that cannot write WebP returns a PNG, which is far larger.
    let blob = await encode('image/webp')
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg')
    return tag(await read(blob!), alt, canvas)
  } catch {
    throw new Error('This picture could not be read. Try a JPEG, PNG or WebP file.')
  }
}

function tag(source: string, alt: string, size: { width: number; height: number } | null) {
  const box = size ? ` width="${size.width}" height="${size.height}"` : ''
  return `<img src="${source}" alt="${alt}"${box} style="max-width:100%;height:auto">`
}
