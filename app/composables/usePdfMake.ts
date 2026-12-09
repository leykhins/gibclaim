let pdfMakePromise: Promise<any> | null = null

/** Loads pdfmake and its Roboto fonts on first use, so the bundle only downloads when a PDF is made. */
export function loadPdfMake(): Promise<any> {
  pdfMakePromise ||= Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts')
  ]).then(([pdfMakeModule, fontsModule]) => {
    const pdfMake = (pdfMakeModule as any).default || pdfMakeModule
    const fonts = (fontsModule as any).default || fontsModule
    pdfMake.vfs = fonts.pdfMake?.vfs || fonts.vfs || fonts
    return pdfMake
  })
  return pdfMakePromise
}
