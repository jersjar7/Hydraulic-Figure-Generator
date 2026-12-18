import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  parsePlanViewResultProject,
  serializePlanViewResultProject,
} from '../src/features/plan-view-results/planViewResultProjectFile'
import { createDefaultPlanViewResultSettings } from '../src/features/plan-view-results/planViewResultSettings'
import { createPlanViewFigureSetDocument } from '../src/features/plan-view-results/planViewFigureSet'
import { createDefaultFigureDocumentSettings } from '../src/core/types'
import { PLAN_VIEW_TOPOGRAPHY_ID } from '../src/core/types'
import { createDefaultAnnotationSettings } from '../src/core/defaults'
import { capturePlanViewParameterStyle } from '../src/features/plan-view-results/planViewParameterStyles'

describe('plan-view result project files', () => {
  it('round-trips settings, scenario selection, and shared overlays', () => {
    const defaults = createDefaultPlanViewResultSettings()
    const state = {
      settings: {
        ...createDefaultPlanViewResultSettings(),
        resultParameter: 'Froude',
        timestep: 's:900',
        ramp: 'froude' as const,
        showResultFill: false,
        legendMax: 2,
        contourPattern: 'dotted' as const,
        meshLinePattern: 'dashed' as const,
        elementStyles: {
          ...defaults.elementStyles,
          diffLegend: { ...defaults.elementStyles.diffLegend, fontSize: 39.25, fontFamily: 'Georgia' as const, fontWeight: 700 as const },
        },
        velocityVectors: {
          ...createDefaultPlanViewResultSettings().velocityVectors,
          visible: true,
          spacing: 55,
          lengthMode: 'scaled' as const,
        },
        elementPositions: {
          ...createDefaultPlanViewResultSettings().elementPositions,
          title: {
            ...createDefaultPlanViewResultSettings().elementPositions.title,
            locked: true,
          },
        },
        centerlineStationing: {
          ...createDefaultPlanViewResultSettings().centerlineStationing,
          labelFontFamily: 'Verdana' as const,
          labelFontWeight: 700 as const,
          overrides: {
            'main:station:1200.000000': {
              framePoint: { x: 0.3, y: 0.7 },
              text: 'Bridge',
              leaderVisible: true,
              leaderColor: '#d92d20',
              leaderWidth: 2,
              leaderDashed: true,
              leaderAttachment: 'top' as const,
            },
          },
        },
      },
      parameterStyles: {
        Froude: capturePlanViewParameterStyle({
          ...createDefaultPlanViewResultSettings(),
          resultParameter: 'Froude',
          ramp: 'froude',
          showResultFill: false,
          legendMax: 2,
        }),
      },
      scenarioSelection: {
        baselineId: 'NA',
        comparisonId: 'PR',
        assessmentId: 'NA',
        runByScenario: { NA: 1 },
        crsOverrides: { NA: 'EPSG:2927' },
      },
      project: { overlays: [] },
      figureSet: createPlanViewFigureSetDocument(),
      figureDocument: {
        ...createDefaultFigureDocumentSettings(),
        startingFigureNumber: 12,
      },
      stationingSource: {
        activeCenterlineId: 'overlay:centerline:1:0',
        centerlines: [{
          centerlineId: 'overlay:centerline:0:0',
          direction: 'b-to-a' as const,
          startStation: 1200,
          strokeRange: { startStation: 1240.25, endStation: 1420.75, width: 5.5 },
        }, {
          centerlineId: 'overlay:centerline:1:0',
          direction: 'a-to-b' as const,
          startStation: 2500,
        }],
      },
      annotations: [{
        id: 'leader-1',
        kind: 'leader' as const,
        points: [{ x: 10, y: 20 }, { x: 14, y: 24 }],
        defaultPoints: [{ x: 10, y: 20 }, { x: 14, y: 24 }],
        text: 'Bridge opening',
        color: '#b42318',
        fillColor: '#ffffff',
        lineWidth: 3,
        fontSize: 20,
        rotation: 0,
        dashed: false,
        background: true,
        visible: false,
        locked: false,
        leaderVisible: true,
      }],
      annotationDefaults: createDefaultAnnotationSettings(),
    }
    assert.deepEqual(
      parsePlanViewResultProject(serializePlanViewResultProject(state)),
      state,
    )
    const batch = {
      ...state,
      mode: 'set' as const,
      figureSet: {
        ...state.figureSet,
        view: { zoom: 1.5, rotation: 25, basemapOpacity: 0.4 },
        scope: { scenarioIds: ['EX'], runIndicesByScenario: { EX: [] }, resultParametersByScenario: { EX: [PLAN_VIEW_TOPOGRAPHY_ID] } },
        items: [{
          id: 'topography',
          recipeId: 'plan-view-scalar-results',
          figureId: 'plan-view-hydraulic-results',
          included: true,
          title: 'Topography',
          caption: 'Existing topography',
          settings: { ...state.settings, resultParameter: PLAN_VIEW_TOPOGRAPHY_ID },
          selection: { kind: 'geometry' as const, scenarioId: 'EX', resultParameter: PLAN_VIEW_TOPOGRAPHY_ID },
          annotations: state.annotations,
        }],
      },
    }
    const reopened = parsePlanViewResultProject(serializePlanViewResultProject(batch))
    assert.equal(reopened.mode, 'set')
    assert.deepEqual(reopened.figureSet?.scope, batch.figureSet.scope)
    assert.deepEqual(reopened.figureSet?.view, batch.figureSet.view)
    assert.deepEqual(reopened.figureSet?.items[0].annotations, state.annotations)
    assert.equal(reopened.figureSet?.items[0].settings.showResultFill, false)
  })

  it('loads version 6 station-label map positions', () => {
    const settings = createDefaultPlanViewResultSettings()
    settings.centerlineStationing.overrides['station:0.000000'] = {
      labelPoint: { x: 10, y: 20 },
      text: 'Legacy station',
    }
    const state = {
      settings,
      parameterStyles: {},
      scenarioSelection: {
        baselineId: 'EX',
        comparisonId: 'PR',
        assessmentId: 'EX',
        runByScenario: {},
      },
      project: { overlays: [] },
    }
    const version6 = {
      ...JSON.parse(serializePlanViewResultProject(state)),
      version: 6,
    }

    assert.deepEqual(
      parsePlanViewResultProject(JSON.stringify(version6))
        .settings.centerlineStationing.overrides['station:0.000000'],
      {
        labelPoint: { x: 10, y: 20 },
        text: 'Legacy station',
      },
    )
  })

  it('migrates version 1 projects to an empty figure set and document defaults', () => {
    const legacy = JSON.stringify({
      version: 1,
      figureId: 'plan-view-hydraulic-results',
      settings: createDefaultPlanViewResultSettings(),
      scenarioSelection: {
        baselineId: 'EX',
        comparisonId: 'PR',
        assessmentId: 'EX',
        runByScenario: {},
      },
      project: { overlays: [] },
    })
    assert.deepEqual(
      parsePlanViewResultProject(legacy).figureSet,
      createPlanViewFigureSetDocument(),
    )
    assert.deepEqual(
      parsePlanViewResultProject(legacy).figureDocument,
      createDefaultFigureDocumentSettings(),
    )
    assert.equal(
      parsePlanViewResultProject(legacy).stationingSource,
      undefined,
    )
  })

  it('migrates version 2 figure sets to document defaults', () => {
    const version2 = JSON.stringify({
      version: 2,
      figureId: 'plan-view-hydraulic-results',
      settings: createDefaultPlanViewResultSettings(),
      scenarioSelection: {
        baselineId: 'EX',
        comparisonId: 'PR',
        assessmentId: 'EX',
        runByScenario: {},
      },
      project: { overlays: [] },
      figureSet: createPlanViewFigureSetDocument(),
    })
    assert.deepEqual(
      parsePlanViewResultProject(version2).figureDocument,
      createDefaultFigureDocumentSettings(),
    )
  })

  it('hydrates legacy scalar selections and current geometry selections', () => {
    const settings = createDefaultPlanViewResultSettings()
    const base = {
      figureId: 'plan-view-hydraulic-results',
      settings,
      scenarioSelection: {
        baselineId: 'EX',
        comparisonId: 'PR',
        assessmentId: 'EX',
        runByScenario: { EX: 0 },
      },
      project: { overlays: [] },
    }
    const scalar = parsePlanViewResultProject(JSON.stringify({
      ...base,
      version: 3,
      figureSet: {
        id: 'set',
        name: 'Legacy',
        items: [{
          id: 'legacy-scalar',
          recipeId: 'plan-view-scalar-results',
          figureId: 'plan-view-hydraulic-results',
          title: 'Depth',
          caption: 'Depth',
          included: true,
          selection: {
            scenarioId: 'EX',
            runIndex: 0,
            resultParameter: 'Water_Depth_ft',
          },
          settings,
        }],
      },
    }))
    assert.equal(scalar.figureSet!.items[0].selection.kind, 'scalar')

    const geometry = parsePlanViewResultProject(JSON.stringify({
      ...base,
      version: 4,
      figureSet: {
        id: 'set',
        name: 'Geometry',
        items: [{
          id: 'geometry',
          recipeId: 'plan-view-scalar-results',
          figureId: 'plan-view-hydraulic-results',
          title: 'Topography',
          caption: 'Topography',
          included: true,
          selection: {
            kind: 'geometry',
            scenarioId: 'EX',
            resultParameter: PLAN_VIEW_TOPOGRAPHY_ID,
          },
          settings: { ...settings, resultParameter: PLAN_VIEW_TOPOGRAPHY_ID },
        }],
      },
    }))
    assert.equal(geometry.figureSet!.items[0].selection.kind, 'geometry')
  })

  it('rejects another figure and unsafe settings', () => {
    assert.throws(
      () => parsePlanViewResultProject(JSON.stringify({ figureId: 'other' })),
      /not a Plan-View/,
    )
    const text = serializePlanViewResultProject({
      settings: {
        ...createDefaultPlanViewResultSettings(),
        zoom: 0,
      },
      parameterStyles: {},
      scenarioSelection: {
        baselineId: 'EX',
        comparisonId: 'PR',
        assessmentId: 'EX',
        runByScenario: {},
      },
      project: { overlays: [] },
    })
    assert.throws(() => parsePlanViewResultProject(text), /invalid values/)
  })
})
