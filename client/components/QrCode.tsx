import { useEffect, useState } from 'react'
import { useLang } from '../lib/lang.tsx'

/** Draws the text as a QR code. The library is loaded only when one is shown. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const { t } = useLang()
  const [code, setCode] = useState<{ size: number; path: string } | 'failed' | null>(null)
  useEffect(() => {
    let current = true
    import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'M')
      qr.addData(text)
      qr.make()
      const size = qr.getModuleCount()
      let path = ''
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`
      if (current) setCode({ size, path })
    }).catch(() => { if (current) setCode('failed') })
    return () => { current = false }
  }, [text])
  if (code === 'failed') return <p className="quiet">{t('The QR code could not be drawn. Share the link instead.', 'Kode QR tidak dapat dibuat. Bagikan tautannya saja.')}</p>
  return (
    <div className="qr">
      {code && (
        <svg role="img" aria-label={label} viewBox={`-2 -2 ${code.size + 4} ${code.size + 4}`} width="148" height="148" shapeRendering="crispEdges">
          <path d={code.path} fill="currentColor" />
        </svg>
      )}
    </div>
  )
}
