import type { FigureElementPanelKey, IngestNotice } from '../../core/types'
import type { FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'
import type { PlanViewResultSettingsSectionKey } from './planViewResultDefinition'

export type PlanViewGuideStep = 'inputs' | 'review' | 'figure' | 'export'

export function planViewWorkspaceHeading(
  mode: FigureProductionMode,
  singleLabel: string,
  singleDescription: string,
  draftCount: number,
  pageCount: number,
) {
  if (mode === 'figure') return { figureLabel: singleLabel, comparisonDescription: singleDescription }
  if (mode === 'set') return {
    figureLabel: 'Batch Figures',
    comparisonDescription: `${draftCount} figure${draftCount === 1 ? '' : 's'} selected`,
  }
  return {
    figureLabel: 'Quick Word Export',
    comparisonDescription: `${pageCount} page${pageCount === 1 ? '' : 's'} assembled`,
  }
}

export type PlanViewWorkspaceUiState = {
  guideStep: PlanViewGuideStep
  modelsNavigationRevision: number
  notices: IngestNotice[]
  busy: boolean
  leftOpen: boolean
  leftCollapsed: boolean
  rightOpen: boolean
  productionMode: FigureProductionMode
  batchPanel: 'scope' | 'review' | 'figure'
  activeSection: PlanViewResultSettingsSectionKey
  activeElement: FigureElementPanelKey
  elementSelected: boolean
}

export type PlanViewWorkspaceUiValue<Value> =
  | Value
  | ((current: Value) => Value)

type FieldAction = {
  [Key in keyof PlanViewWorkspaceUiState]: {
    type: 'field/set'
    field: Key
    value: PlanViewWorkspaceUiValue<PlanViewWorkspaceUiState[Key]>
  }
}[keyof PlanViewWorkspaceUiState]

export type PlanViewWorkspaceUiAction =
  | FieldAction
  | { type: 'project/reset' }
  | { type: 'guide/navigate'; step: PlanViewGuideStep }

export function createPlanViewWorkspaceUiState(): PlanViewWorkspaceUiState {
  return {
    guideStep: 'inputs',
    modelsNavigationRevision: 0,
    notices: [],
    busy: false,
    leftOpen: false,
    leftCollapsed: false,
    rightOpen: false,
    productionMode: 'figure',
    batchPanel: 'scope',
    activeSection: 'frame',
    activeElement: 'title',
    elementSelected: false,
  }
}

export function planViewWorkspaceUiReducer(
  state: PlanViewWorkspaceUiState,
  action: PlanViewWorkspaceUiAction,
): PlanViewWorkspaceUiState {
  if (action.type === 'project/reset') {
    return {
      ...state,
      guideStep: 'inputs',
      notices: [],
      busy: false,
      leftCollapsed: false,
      productionMode: 'figure',
      batchPanel: 'scope',
      activeSection: 'frame',
      elementSelected: false,
    }
  }

  if (action.type === 'guide/navigate') {
    const inputs = action.step === 'inputs'
    return {
      ...state,
      guideStep: action.step,
      modelsNavigationRevision: state.modelsNavigationRevision + (inputs ? 1 : 0),
      productionMode: 'figure',
      leftOpen: inputs,
      leftCollapsed: inputs ? false : state.leftCollapsed,
      rightOpen: !inputs,
      activeSection: action.step === 'export'
        ? 'export'
        : action.step === 'figure' && state.activeSection === 'export'
          ? 'frame'
          : state.activeSection,
    }
  }

  const current = state[action.field]
  const next = typeof action.value === 'function'
    ? (action.value as (value: typeof current) => typeof current)(current)
    : action.value
  if (action.field === 'activeSection') {
    return {
      ...state,
      activeSection: next as PlanViewResultSettingsSectionKey,
      elementSelected: next === 'elements',
      guideStep: next === 'export' ? 'export' : 'figure',
    }
  }
  if (action.field === 'activeElement') {
    return { ...state, activeElement: next as FigureElementPanelKey, elementSelected: true }
  }
  return { ...state, [action.field]: next }
}
