import { useMemo, useState } from 'react'
import '../../App.css'
import { FigureWorkspaceScaffold } from '../../components/editor/FigureWorkspaceScaffold'
import type { HydraulicProfileView } from '../../core/types'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { useWorkspaceDraftRetention } from '../project-workspace/useWorkspaceDraftRetention'
import { ChartViewPanel } from '../chart-tools/ChartViewPanel'
import { HydraulicProfileCanvas } from './HydraulicProfileCanvas'
import type { HydraulicProfileSettingsSectionKey } from './hydraulicProfileDefinition'
import { hydraulicProfileFigure } from './hydraulicProfileFigure'
import { HydraulicProfileInputPanel } from './HydraulicProfileInputPanel'
import { ProfileTimestepControls } from './ProfileTimestepControls'
import { activeProfileTime, profileInputsForTime } from './profileTimesteps'
import { LongitudinalComparisonColumns, LongitudinalComparisonCurveSelect } from './LongitudinalComparisonControls'
import { HydraulicProfileSettingsPanel } from './HydraulicProfileSettingsPanel'
import { HydraulicProfileSourceControls } from './HydraulicProfileSourceControls'
import { hydraulicProfileSectionTitle } from './hydraulicProfileAnnotationKey'
import { HydraulicProfileStationExport } from './HydraulicProfileStationExport'
import { HYDRAULIC_PROFILE_WORKSPACE_SETTINGS } from './hydraulicProfileSettingsSections'
import { hydraulicProfileWorkspaceDraft } from './hydraulicProfileWorkspaceDraft'
import { createHydraulicProfileOutputController } from './hydraulicProfileOutputController'
import { ReportFigureExportActions } from '../project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../project-workspace/useReportFigureSave'
import { useHydraulicProfileAnalysis } from './useHydraulicProfileAnalysis'
import { useHydraulicProfileGeneration } from './useHydraulicProfileGeneration'
import { useHydraulicProfileCanvasEditor } from './useHydraulicProfileCanvasEditor'
import { useHydraulicProfilesWorkspaceUi } from './useHydraulicProfilesWorkspaceUi'
import { HydraulicProfileGuideNavigation, type ProfileGuideStep } from './HydraulicProfileGuideNavigation'
import { checkHydraulicProfileInputs } from './hydraulicProfileInputStatus'
import { parseHydraulicProfileProject } from './hydraulicProfileProjectFile'
import { hydraulicProfileCondition } from './hydraulicProfilePresets'

export function HydraulicProfilesWorkspace() {
  const { reportAssembly, hydraulicProfiles, projectCommands } = useHydraulicProjectWorkspace()
  const {
    snapshot: {
      conditionLabel,
      longitudinalConditionLabel,
      profileConditions,
      summaryText,
      profileText,
      longitudinalProfileText,
      longitudinalComparison,
      view,
      datasetConfiguration,
      longitudinalDatasetConfiguration,
      reviewedSources,
      selectedSectionId,
      crossSectionCulverts,
      longitudinalCulverts,
      settings,
    },
    setConditionLabel,
    selectPreset,
    setProfileText,
    setLongitudinalProfileText,
    setView,
    setDatasetConfiguration,
    setLongitudinalDatasetConfiguration,
    markFigureReady,
    setSelectedSectionId,
    setCrossSectionCulverts,
    setLongitudinalCulverts,
    setSettings,
    reset: resetDocument,
  } = hydraulicProfiles
  useWorkspaceDraftRetention({
    module: hydraulicProfileWorkspaceDraft,
    snapshot: hydraulicProfiles.snapshot,
    hydrate: hydraulicProfiles.hydrate,
  })
  const ui = useHydraulicProfilesWorkspaceUi()
  const {
    runtimeNotices,
    rightOpen,
    activeSection,
    setRightOpen,
    setActiveSection,
    appendNotices,
    resetForProject,
  } = ui
  const revision = hydraulicProfiles.hydrationRevision
  const [navigation, setNavigation] = useState<{ revision: number; step: ProfileGuideStep | null }>({ revision, step: null })
  const requestedStep = navigation.revision === revision ? navigation.step : null
  const setRequestedStep = (step: ProfileGuideStep | null) => setNavigation({ revision, step })
  const [previewZoom, setPreviewZoom] = useState(1)
  const longitudinal = view === 'longitudinal'
  const activeLabel = longitudinal ? longitudinalConditionLabel ?? (longitudinalProfileText ? conditionLabel : '') : conditionLabel
  const configuration = longitudinal ? (longitudinalDatasetConfiguration === undefined
    ? datasetConfiguration : longitudinalDatasetConfiguration) : datasetConfiguration
  const condition = profileConditions?.[view] ?? ((longitudinal && longitudinalComparison?.primaryCondition)
    || hydraulicProfileCondition(activeLabel, configuration))
  const comparison = longitudinalComparison?.enabled === false ? undefined : longitudinalComparison
  const activeComparison = comparison?.primaryCondition === null ? { ...comparison, primaryCondition: condition } : comparison
  const analysis = useHydraulicProfileAnalysis({
    longitudinalConditionLabel: longitudinalConditionLabel ?? conditionLabel,
    summaryText,
    ...profileInputsForTime(settings.profileTimesteps, { profileText, longitudinalProfileText, longitudinalComparison: activeComparison }),
    datasetConfiguration,
    longitudinalDatasetConfiguration,
    selectedSectionId,
    longitudinalCulverts,
    longitudinalInitialStation: settings.longitudinalStationing.initialStation, sectionStationOverrides: settings.sectionStationOverrides,
  })
  const { parsedSummary, dataset, selectedSection, longitudinalCandidate } = analysis
  const source = checkHydraulicProfileInputs(view, analysis)
  const figureReady = Boolean(reviewedSources?.[view] && !source.figureIssue)
  const desiredStep = requestedStep ?? (figureReady ? 'figure' : 'inputs')
  const step = (desiredStep === 'figure' || desiredStep === 'export') && !figureReady ? 'inputs' : desiredStep
  const figureOpen = step === 'figure' || step === 'export'
  const changeConfiguration = view === 'longitudinal' ? setLongitudinalDatasetConfiguration : setDatasetConfiguration
  const generation = useHydraulicProfileGeneration({
    conditionLabel,
    dataset,
    selectedSectionId,
    setSelectedSectionId,
    crossSectionCulverts,
    longitudinalCandidate,
  })
  const { scenes, scene, longitudinalScene } = figureOpen
    ? generation : { scenes: [], scene: null, longitudinalScene: null }
  const currentCrossSectionCulvert = scene?.culvert ?? null
  const { canvasRef, markup } = useHydraulicProfileCanvasEditor({
    document: hydraulicProfiles, scene, longitudinalScene,
    active: figureOpen && activeSection === 'annotations',
    onShowCallouts: () => { setActiveSection('annotations'); setRightOpen(true) },
    onShowLayout: () => { setRequestedStep('figure'); setActiveSection('layout'); setRightOpen(true) },
  })
  const notices = useMemo(
    () => [...analysis.notices, ...runtimeNotices],
    [analysis.notices, runtimeNotices],
  )
  const output = createHydraulicProfileOutputController({
    snapshot: hydraulicProfiles.snapshot,
    settings,
    scene,
    longitudinalScene,
    scenes,
    addFigure: reportAssembly.addFigure,
    appendNotices,
  })
  const reportActions = useReportFigureSave({
    workspaceId: hydraulicProfileFigure.id,
    canExport: view === 'longitudinal' ? Boolean(longitudinalScene) : Boolean(scene),
    createFigure: output.createExportFigure,
    validateUpdate: (target) => {
      if (target.workspaceDraft && parseHydraulicProfileProject(target.workspaceDraft.source).view !== view) {
        throw new Error('This is a different profile type. Use Save as new figure to keep both.')
      }
    },
    onSuccess: (text) => appendNotices([{ level: 'success', text }]),
  })

  const reset = () => {
    projectCommands.confirmWorkspaceReset(() => {
      resetDocument()
      resetForProject()
      setRequestedStep(null)
      setPreviewZoom(1)
    })
  }

  const changeView = (nextView: HydraulicProfileView) => {
    if (view === nextView) return
    setRequestedStep(null)
    setActiveSection('layout')
    setView(nextView)
    setSettings((current) => ({
      ...current,
      title: current.title === 'Hydraulic Cross Section' || current.title === 'Longitudinal Hydraulic Profile'
        ? nextView === 'longitudinal' ? 'Longitudinal Hydraulic Profile' : 'Hydraulic Cross Section'
        : current.title,
      xAxisLabel: current.xAxisLabel === 'Distance (feet)' || current.xAxisLabel === 'Station (feet)'
        ? nextView === 'longitudinal' ? 'Station (feet)' : 'Distance (feet)'
        : current.xAxisLabel,
    }))
  }
  const updateCrossSectionCulvert = (culvert: typeof currentCrossSectionCulvert) => {
    if (!selectedSection) return
    setCrossSectionCulverts((current) => culvert
      ? [...current.filter(({ sectionId }) => sectionId !== selectedSection.id), culvert]
      : current.filter(({ sectionId }) => sectionId !== selectedSection.id))
  }
  const navigate = (next: ProfileGuideStep) => {
    if ((next === 'figure' || next === 'export') && !figureReady) return
    if (next === 'inputs' && step === 'setup' && !configuration) selectPreset(view, condition)
    setRequestedStep(next)
    if (next === 'export') setActiveSection('export')
    if (next === 'figure') setActiveSection('layout')
    setRightOpen(next === 'export')
  }
  const openFigure = () => {
    if (source.figureIssue) return
    markFigureReady(view)
    setRequestedStep('figure')
    setActiveSection(!configuration || (selectedSection && selectedSection.station == null) ? 'lines' : 'layout')
  }
  return (
    <FigureWorkspaceScaffold<HydraulicProfileSettingsSectionKey>
      savedFigures={{ actions: reportActions, onPasteMarkup: figureOpen ? markup.addAnnotations : undefined }}
      figureLabel={hydraulicProfileFigure.label}
      comparisonDescription={[
        longitudinal && activeComparison ? 'Existing vs Proposed' : activeLabel.trim(),
        longitudinal ? 'Longitudinal profile' : selectedSection ? hydraulicProfileSectionTitle(selectedSection) : 'SMS Profile Values',
      ].filter(Boolean).join(' | ')}
      inputsCollapsed={false}
      leftPanelOpen={false}
      rightPanelOpen={rightOpen}
      busy={false}
      notices={notices}
      settingsSections={HYDRAULIC_PROFILE_WORKSPACE_SETTINGS}
      activeSettingsSection={activeSection}
      canvasTools={markup.toolbar}
      onCanvasBackgroundClick={figureOpen ? markup.clearSelection : undefined}
      showSettingsPanel={figureOpen}
      onOpenLeftPanel={() => navigate('inputs')}
      onOpenRightPanel={() => setRightOpen(true)}
      onCloseMobilePanels={() => setRightOpen(false)}
      onCloseSettingsPanel={() => setRightOpen(false)}
      onSettingsSectionChange={(section) => {
        setRequestedStep(section === 'export' ? 'export' : 'figure')
        setActiveSection(section)
      }}
      projectPanel={null}
      workflowContent={<HydraulicProfileGuideNavigation
        view={view} step={step} figureReady={figureReady}
        onStep={navigate} onView={changeView} onDownload={step === 'figure' ? output.download : undefined}
        timestepControl={<ProfileTimestepControls key={`${view}:${condition}`} view={view} condition={condition} settings={settings} setSettings={setSettings} comparison={longitudinal && Boolean(activeComparison)} />} />}
      mapContent={figureOpen
        ? <HydraulicProfileCanvas scene={scene} longitudinalScene={longitudinalScene} view={view} scenes={scenes} selectedSectionId={scene?.section.id ?? selectedSectionId} orientation={settings.orientation} settings={settings} chartMarkup={hydraulicProfiles.snapshot.chartMarkup} previewZoom={previewZoom} canvasRef={canvasRef} onStationSelect={setSelectedSectionId} {...markup.canvas} />
        : (
        <HydraulicProfileInputPanel
          key={`${view}-${step}`}
          view={view}
          step={step}
          condition={condition} conditionLabel={activeLabel} configuration={configuration}
          summaryText={summaryText}
          profileText={profileText}
          longitudinalProfileText={longitudinalProfileText}
          longitudinalComparison={activeComparison ?? longitudinalComparison}
          comparisonReview={analysis.comparisonReview}
          longitudinalSeries={analysis.parsedLongitudinal.value}
          dataset={dataset}
          summaryRows={parsedSummary.value}
          selectedSectionId={selectedSectionId}
          onPresetChange={(id) => selectPreset(view, id)}
          onConditionLabelChange={(label) => setConditionLabel(view, label)}
          onSummaryTextChange={hydraulicProfiles.setSummaryText}
          onProfileTextChange={setProfileText}
          onLongitudinalProfileTextChange={setLongitudinalProfileText}
          onLongitudinalComparisonChange={hydraulicProfiles.setLongitudinalComparison}
          onComparisonCurveSetChange={hydraulicProfiles.setComparisonCurveSet}
          onSelectedSectionChange={setSelectedSectionId}
          onDatasetConfigurationChange={changeConfiguration}
          onReset={reset}
          issue={source.figureIssue}
          timestep={activeProfileTime(settings.profileTimesteps?.[view])?.label}
          inputIssues={source.inputIssues}
          initialStation={settings.longitudinalStationing.initialStation}
          onInitialStationChange={(initialStation) => setSettings((current) => ({
            ...current, longitudinalStationing: { ...current.longitudinalStationing, initialStation },
          }))}
          onNext={step === 'setup' ? () => navigate('inputs') : openFigure}
        />
      )}
      settingsContent={activeSection === 'annotations' ? markup.panel : activeSection === 'view' ? (
        <ChartViewPanel orientation={settings.orientation} zoom={previewZoom}
          onOrientationChange={(orientation) => setSettings((current) => ({ ...current, orientation }))}
          onZoomChange={setPreviewZoom} />
      ) : (
        <HydraulicProfileSettingsPanel
          section={activeSection}
          settings={settings}
          profileSection={selectedSection}
          canDownload={view === 'longitudinal' ? Boolean(longitudinalScene) : Boolean(scene)}
          view={view}
          longitudinalScene={longitudinalScene ?? longitudinalCandidate}
          crossSectionCulvert={currentCrossSectionCulvert}
          longitudinalCulverts={longitudinalCulverts}
          onSettingsChange={setSettings}
          sourceControls={<HydraulicProfileSourceControls configuration={longitudinal ? analysis.longitudinalConfiguration : dataset.configuration}
            dataset={longitudinal ? undefined : dataset} section={selectedSection} summaryRows={parsedSummary.value}
            stationOverride={selectedSection ? settings.sectionStationOverrides?.[selectedSection.id] : undefined}
            onConfigurationChange={changeConfiguration} onStationChange={(station) => selectedSection && hydraulicProfiles.setSectionStation(selectedSection.id, station)} />}
          comparisonCurves={longitudinal && activeComparison && analysis.comparisonReview && <>
            <LongitudinalComparisonCurveSelect setup={activeComparison} review={analysis.comparisonReview} onChange={hydraulicProfiles.setComparisonCurveSet} />
            <LongitudinalComparisonColumns setup={activeComparison} review={analysis.comparisonReview} onChange={hydraulicProfiles.setLongitudinalComparison} />
          </>}
          onCrossSectionCulvertChange={updateCrossSectionCulvert}
          onLongitudinalCulvertsChange={setLongitudinalCulverts}
          exportActions={<ReportFigureExportActions actions={reportActions} />}
          stationExport={view === 'cross-sections' && !reportActions.target && scenes.length > 1 &&
            <HydraulicProfileStationExport scenes={scenes} onAddAll={output.addAllToExport} onDownload={output.downloadStationWord} />}
          onDownload={output.download}
        />
      )}
    />
  )
}
