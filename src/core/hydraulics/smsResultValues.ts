import type { RunSelection } from '../types'
import type { H5File } from './h5Runtime'
import { finalTimestep, finalVectorTimestep } from './smsH5Reader'
import { resultFrameIndex } from './resultTimesteps'

export class SmsResultValues {
  private readonly cache = new Map<string, Float32Array | { vx: Float32Array; vy: Float32Array }>()

  clear() {
    this.cache.clear()
  }

  private read<T extends Float32Array | { vx: Float32Array; vy: Float32Array }>(
    selection: RunSelection, parameter: string, read: (file: H5File, frame: number) => T,
  ): T {
    const frame = resultFrameIndex(selection.run.params[parameter], selection.timestep)
    const key = JSON.stringify([selection.key, selection.index, parameter, frame])
    const cached = this.cache.get(key)
    if (cached) return cached as T
    const file = selection.condition.datasetFile as H5File | undefined
    if (!file) throw new Error('The selected datasets file is unavailable.')
    const values = read(file, frame)
    if (this.cache.size >= 32) this.cache.delete(this.cache.keys().next().value!)
    this.cache.set(key, values)
    return values
  }

  scalar(selection: RunSelection, parameter: string) {
    return this.read(selection, parameter, (file, frame) =>
      finalTimestep(file, selection.run.name, parameter, selection.run.params[parameter].standalone?.path, frame))
  }

  vector(selection: RunSelection, parameter: string) {
    return this.read(selection, parameter, (file, frame) => finalVectorTimestep(file, selection.run.name, parameter, frame))
  }
}
