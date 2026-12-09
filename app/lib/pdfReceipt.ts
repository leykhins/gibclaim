// Turns a PDF receipt into JPEG data URLs, one per page, so pdfmake can embed it
// (pdfmake embeds images but not PDFs). Runs in the browser only.

/** Pages rendered per receipt; anything past this is reported as `skipped`. */
export const PDF_RECEIPT_MAX_PAGES = 4

/** Rendered width in pixels: sharp when zoomed in, without bloating the export. */
const TARGET_WIDTH = 1000
const JPEG_QUALITY = 0.7

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null

/** Loads pdfjs and its worker (bundled with the app, not from a CDN) on first use. */
function loadPdfjs() {
  pdfjsPromise ||= Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    return pdfjs
  })
  return pdfjsPromise
}

export async function pdfToImages(data: ArrayBuffer): Promise<{ pages: string[]; skipped: number }> {
  const pdfjs = await loadPdfjs()
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise
  try {
    const count = Math.min(pdf.numPages, PDF_RECEIPT_MAX_PAGES)
    const pages: string[] = []
    for (let n = 1; n <= count; n++) {
      const page = await pdf.getPage(n)
      const scale = TARGET_WIDTH / page.getViewport({ scale: 1 }).width
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Could not get canvas context')
      // JPEG has no transparency, so paint the page white first
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: context, viewport }).promise
      pages.push(canvas.toDataURL('image/jpeg', JPEG_QUALITY))
      page.cleanup()
    }
    return { pages, skipped: pdf.numPages - count }
  } finally {
    await pdf.destroy()
  }
}
