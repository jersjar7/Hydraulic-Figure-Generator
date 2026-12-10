import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react'
import type { WorkspaceDraftModule } from '../figures/workspaceDraftModule'
import { useHydraulicProjectWorkspace } from './useHydraulicProjectWorkspace'

type Options<WorkspaceId extends string, Draft> = {
  module: WorkspaceDraftModule<WorkspaceId, Draft>
  snapshot: Draft
  hydrate(draft: Draft): void
  initialSource?: string
  onRestoreError?(error: Error): void
}

export function useWorkspaceDraftRetention<
  WorkspaceId extends string,
  Draft,
>({
  module,
  snapshot,
  hydrate,
  initialSource,
  onRestoreError,
}: Options<WorkspaceId, Draft>) {
  const { workspaceDrafts } = useHydraulicProjectWorkspace()
  const snapshotRef = useRef(snapshot)
  const hydrateRef = useRef(hydrate)
  const restoreErrorRef = useRef(onRestoreError)
  const setupRevisionRef = useRef(0)
  const mountedDraftGeneration = useRef<number | undefined>(undefined)
  const restoredRef = useRef(false)
  const skipFirstCaptureRef = useRef(false)
  snapshotRef.current = snapshot
  hydrateRef.current = hydrate
  restoreErrorRef.current = onRestoreError

  const capture = useCallback(() => {
    return workspaceDrafts.capture(module, snapshotRef.current)
  }, [module, workspaceDrafts])

  const retain = useCallback(() => {
    // A pending effect from the old canvas must not overwrite a reopened draft.
    if (mountedDraftGeneration.current !== workspaceDrafts.replacementGeneration()) return
    if (initialSource !== undefined &&
      module.serializeDraft(snapshotRef.current) === initialSource &&
      !workspaceDrafts.entries().some((draft) => draft.workspaceId === module.workspaceId)) {
      return
    }
    capture()
  }, [capture, initialSource, module, workspaceDrafts])

  useLayoutEffect(() => {
    const setupRevision = setupRevisionRef.current + 1
    const replacementGeneration = workspaceDrafts.replacementGeneration()
    mountedDraftGeneration.current = replacementGeneration
    setupRevisionRef.current = setupRevision
    try {
      if (!restoredRef.current) {
        const restored = workspaceDrafts.restore(module)
        if (restored) {
          restoredRef.current = true
          skipFirstCaptureRef.current = true
          snapshotRef.current = restored
          hydrateRef.current(restored)
        }
      }
    } catch (caught) {
      workspaceDrafts.remove(module.workspaceId)
      restoreErrorRef.current?.(
        caught instanceof Error ? caught : new Error(String(caught)),
      )
    }

    return () => {
      // Strict Mode immediately replays effects in development. Deferring the
      // capture lets the next setup cancel that simulated unmount while real
      // workspace navigation still records the latest committed snapshot.
      queueMicrotask(() => {
        if (
          setupRevisionRef.current === setupRevision &&
          workspaceDrafts.replacementGeneration() === replacementGeneration
        ) retain()
      })
    }
  }, [retain, module, workspaceDrafts])

  useEffect(() => {
    if (skipFirstCaptureRef.current) {
      skipFirstCaptureRef.current = false
      return
    }
    retain()
  }, [retain, snapshot])

  return { capture }
}
