import { createDefaultHydraulicProfileSettings } from './hydraulicProfileSettings'
import type { HydraulicProfileProjectState } from './hydraulicProfileProjectFile'

export function createInitialHydraulicProfileDocument(): HydraulicProfileProjectState {
  return {
    conditionLabel: '',
    summaryText: '',
    profileText: '',
    longitudinalProfileText: '',
    view: 'cross-sections',
    datasetConfiguration: null,
    longitudinalDatasetConfiguration: null,
    selectedSectionId: '',
    crossSectionCulverts: [],
    longitudinalCulverts: [],
    settings: createDefaultHydraulicProfileSettings(),
  }
}
