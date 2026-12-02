import type { WseDifferenceRenderDocument } from '../../core/mapRenderer'
import type { IngestNotice } from '../../core/types'
import { downloadWseDifferencePng } from './exportWseDifference'

type Options = {
  createDocument(): WseDifferenceRenderDocument | null
  setBusy(busy: boolean): void
  appendNotices(notices: IngestNotice[]): void
}

export function createWseMapExportAction({
  createDocument,
  setBusy,
  appendNotices,
}: Options) {
  return async function downloadMap() {
    const document = createDocument()
    if (!document) return
    setBusy(true)
    try {
      await downloadWseDifferencePng({ document })
    } catch (error) {
      appendNotices([
        {
          level: 'error',
          text: `Map export failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }
}
