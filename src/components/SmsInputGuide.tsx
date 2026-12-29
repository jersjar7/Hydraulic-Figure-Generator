export type SmsInputKind = 'model-h5' | 'wse-difference' | 'cross-section-comparison' | 'summary' | 'cross-section-profiles' | 'longitudinal-profile'

const GUIDES: Record<SmsInputKind, {
  source: string
  purpose: string
  steps: string[]
  check: string
}> = {
  'model-h5': {
    source: '2D mesh + SRH-2D solution datasets',
    purpose: 'No Observation coverage is needed for plan maps. Topography and mesh plots can use geometry alone; hydraulic maps also need results.',
    steps: [
      'Open the completed SMS project with its 2D mesh and solution datasets loaded.',
      'Locate the matching geometry and datasets H5 files saved with your SMS project. To save a separate copy, use File > Save As and choose the appropriate HDF5 (.h5) format for each file.',
      'Include the English-unit results for the events you want to present. Add the geometry and datasets files together here; the .sms project file is not an input.',
      'Keep a shared scenario name in both filenames, such as Existing-Geometry.h5 and Existing-Datasets.h5. A hydraulic plan map needs one scenario; a comparison needs two.',
      'For a grain-size shear result saved outside a run folder, include it in the datasets H5 and match the run name, for example EX 100-yr GrainSize shear (psf).',
    ],
    check: 'Geometry and results must describe the same nodes. The figure uses the final stored timestep by default. Enable other timesteps to select earlier results.',
  },
  'wse-difference': {
    source: '2D mesh + SRH-2D solution datasets for two scenarios',
    purpose: 'Use the geometry H5 and its matching datasets H5 from each scenario. An Observation coverage is unnecessary for WSE Difference.',
    steps: [
      'In SMS 13.4.8, open each completed model with the 2D mesh and results loaded.',
      'Find the geometry and datasets H5 files for the scenario. To save separate copies, use File > Save As and choose the appropriate HDF5 (.h5) format for each file.',
      'Use English-unit runs with water-surface elevation and water depth in feet. Keep a shared scenario name in both filenames, such as Existing-Geometry.h5 and Existing-Datasets.h5.',
      'Repeat for the second scenario. The Review step shows the detected runs so you can match the intended event.',
    ],
    check: 'Geometry and results for each scenario must describe the same nodes. In Review, enable other timesteps to choose an earlier saved time shared by water-surface elevation and depth.',
  },
  'cross-section-comparison': {
    source: '2D mesh + SRH-2D solution datasets for two scenarios',
    purpose: 'This workspace samples both meshes along one line drawn or chosen in the app.',
    steps: [
      'In SMS 13.4.8, open each completed scenario with its 2D mesh and solution results.',
      'Find the matching geometry and datasets H5 for each scenario. To save copies, use File > Save As and choose the appropriate HDF5 (.h5) format.',
      'Use English-unit results with water-surface elevation and water depth in feet. Include velocity in feet per second for discharge-weighted averages when available.',
      'Keep a shared scenario name in each file pair, such as Existing-Geometry.h5 and Existing-Datasets.h5. You can add an optional zipped centerline shapefile for stationing assessment lines.',
    ],
    check: 'Choose the runs and timesteps in Review. Draw across both meshes or choose a generated WSE assessment line.',
  },
  summary: {
    source: '1D hydraulic cross sections + hydraulic centerline',
    purpose: 'Summary Table stations and ground Z-min values for naming cross-section figures.',
    steps: [
      'Use the 1D hydraulic cross-section and centerline coverages for the same reach as your observation profiles.',
      'Open the SMS Summary Table and include the reach, station, and ground Z-min (minimum elevation) columns.',
      'Copy the table with its column headings and paste it below, or save the copied table as a tab-delimited .txt file.',
    ],
    check: 'Check the reach and station direction. Lower stations should be downstream. Z-min is a review check; section names are paired by thalweg order.',
  },
  'cross-section-profiles': {
    source: 'Generic > Observation coverage · arcs across the channel',
    purpose: 'Profile Values for ground and WSE curves at each cross section.',
    steps: [
      'In the Map module, create or select an Observation coverage. Draw an observation arc across the channel at each section you need.',
      'Use the Plot Wizard to create an Observation Profile. Select that coverage, the ground elevation and required WSE datasets, and the intended result timestep.',
      'From the plot display options, choose Export and export Text / Data to the clipboard or a file. Paste the numeric Profile Values below or add the .txt file.',
      'Keep each section\'s datasets together in the same order. If the export only shows Distance and Value headings, keep the SMS plot legend handy. Match each column pair to its dataset name and Ground/WSE role in Review.',
    ],
    check: 'Use repeated Distance / Value column pairs. To plot another time, choose Enable other timesteps and add the Profile Values export for that time.',
  },
  'longitudinal-profile': {
    source: 'Generic > Observation coverage · arc along the channel',
    purpose: 'Profile Values for ground and WSE along a continuous channel alignment.',
    steps: [
      'In an Observation coverage, draw or select an arc following the channel alignment. Select it to review the arc direction; Feature Objects > Reverse Arc Direction changes the SMS direction.',
      'Create an Observation Profile in the Plot Wizard. Select the alignment, ground elevation, required WSE datasets, and intended result timestep.',
      'Use the plot display options to Export Text / Data to the clipboard or a file. Paste those Profile Values below or add the .txt file.',
      'Match the series names and Ground/WSE roles in Review. Enter an initial station in feet if needed. Use Reverse horizontal axis under Figure > Layout to change the display order.',
    ],
    check: 'Keep the same alignment and Distance / Value columns for each time. Choose Enable other timesteps to add a separate Profile Values export.',
  },
}

export function SmsInputGuide({ kind, detailsOnly = false }: { kind: SmsInputKind; detailsOnly?: boolean }) {
  const guide = GUIDES[kind]
  return (
    <aside className="sms-input-guide" aria-label="SMS input guidance">
      {!detailsOnly && <>
        <span className="sms-input-guide-label">Source in SMS</span>
        <strong>{guide.source}</strong>
        <p>{guide.purpose}</p>
      </>}
      <details>
        <summary>{detailsOnly ? 'Find these files in SMS' : 'How to prepare this input'}</summary>
        {detailsOnly && <p><strong>{guide.source}</strong> {guide.purpose}</p>}
        <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <p className="sms-input-guide-check">{guide.check}</p>
      </details>
    </aside>
  )
}
