const LONGEST = 900, MOST = 500 * 1024

/**
 * Makes a photo small enough to keep. Drawing it again also drops everything else in the file,
 * such as the place where a phone took it. Throws when the file is not a picture.
 */
export async function shrinkPicture(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, LONGEST / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const g = canvas.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  for (const quality of [0.8, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', quality))
    if (blob && blob.size <= MOST) return blob
  }
  throw new Error('The picture stays too large')
}
