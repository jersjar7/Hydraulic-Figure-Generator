import type { Dispatch, SetStateAction } from 'react'
import { ControlSection } from '../../components/ControlSection'
import { ColorRampSelect } from '../../components/settings/ColorRampSelect'
import { MapViewSettingsPanel } from '../../components/settings/MapViewSettingsPanel'
import { DEFAULT_COLOR_RAMP_BY_USE } from '../../core/colorRamps'
import type { FigureSettings } from '../../core/types'

export function CrossSectionMapViewPanel({
  settings,
  setSettings,
}: {
  settings: FigureSettings
  setSettings: Dispatch<SetStateAction<FigureSettings>>
}) {
  return <>
    <MapViewSettingsPanel
      settings={settings}
      onSettingsChange={(key, value) => setSettings((current) => ({ ...current, [key]: value }))}
      onResetView={() => setSettings((current) => ({ ...current, zoom: 1, panX: 0, panY: 0, rotation: 0 }))}
    />
    <ControlSection>
      <ColorRampSelect
        value={settings.differenceRamp}
        defaultRamp={DEFAULT_COLOR_RAMP_BY_USE.wseDifference}
        noFill={{
          selected: !settings.showResultFill,
          onSelect: () => setSettings((current) => ({ ...current, showResultFill: false })),
        }}
        onChange={(differenceRamp) => setSettings((current) => ({ ...current, differenceRamp, showResultFill: true }))}
      />
    </ControlSection>
  </>
}
