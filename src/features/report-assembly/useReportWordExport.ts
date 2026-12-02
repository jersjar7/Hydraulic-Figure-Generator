import { useEffect, useRef, useState } from 'react'
import { flattenReportFigures } from '../../application/report-assembly/reportAssembly'
import type { ReportAssemblyDocument } from '../../core/types'
import { exportReportAssembly } from './exportReportAssembly'

export function useReportWordExport() {
  const pending = useRef<AbortController | null>(null)
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null)
  const [status, setStatus] = useState('')
  useEffect(() => () => { pending.current?.abort() }, [])

  const start = async (document: ReportAssemblyDocument) => {
    const total = flattenReportFigures(document).length
    if (!total || pending.current) return
    const request = new AbortController()
    pending.current = request
    setStatus('')
    setProgress({ completed: 0, total })
    try {
      const result = await exportReportAssembly(document, (completed, total) => {
        if (!request.signal.aborted) setProgress({ completed, total })
      }, request.signal)
      setStatus(`Exported ${result.pageCount} ${result.pageCount === 1 ? 'figure' : 'figures'} to Word.`)
    } catch (error) {
      if (!request.signal.aborted) {
        setStatus(`Word export failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    } finally {
      if (pending.current === request) {
        pending.current = null
        if (!request.signal.aborted) setProgress(null)
      }
    }
  }
  const cancel = () => {
    pending.current?.abort()
    pending.current = null
    setProgress(null)
    setStatus('Word export canceled.')
  }
  return { progress, status, start, cancel }
}
