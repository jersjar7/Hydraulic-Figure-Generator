import { expect, test, type Locator, type Page } from '@playwright/test'
import { createCanvas } from '@napi-rs/canvas'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import JSZip from 'jszip'
import proj4 from 'proj4'
import { File as H5File, FS, ready as h5Ready } from 'h5wasm'

const h5Fixture = (name: string) =>
  join(process.cwd(), 'tests', 'fixtures', 'h5', name)
const shapefileFixture = (name: string) =>
  join(process.cwd(), 'tests', 'fixtures', 'shapefiles', name)

const PROFILE_SUMMARY = [
  'Reach\tStation\tMin',
  'Hood Canal\t1047.09\t52.00',
].join('\n')

const PROFILE_VALUES = [
  'Distance\tValue\tDistance\tValue\tDistance\tValue\tDistance\tValue\tDistance\tValue',
  '1\t0\t58\t0\t57\t0\t56\t0\t60\t0\t59',
  '2\t10\t55\t10\t57\t10\t56\t10\t60\t10\t59',
  '3\t20\t52\t20\t57\t20\t56\t20\t60\t20\t59',
  '4\t30\t55\t30\t57\t30\t56\t30\t60\t30\t59',
  '5\t40\t58\t40\t57\t40\t56\t40\t60\t40\t59',
].join('\n')

const SHUFFLED_GROUND_PROFILE_VALUES = [
  'Distance\tValue\tDistance\tValue\tDistance\tValue\tDistance\tValue',
  '1\t0\t30\t0\t29\t0\t27\t0\t28',
  '2\t10\t30\t10\t25\t10\t27\t10\t28',
  '3\t20\t30\t20\t29\t20\t27\t20\t28',
].join('\n')

const TWO_SECTION_PROFILE_SUMMARY = [
  'Reach\tStation\tMin',
  'Site\t100\t20',
  'Site\t200\t30',
].join('\n')

const TWO_SECTION_PROFILE_VALUES = [
  Array.from({ length: 10 }, () => ['Distance', 'Value']).flat().join('\t'),
  [1, 0, 30, 0, 21, 0, 22, 0, 23, 0, 24, 0, 40, 0, 31, 0, 32, 0, 33, 0, 34].join('\t'),
  [2, 10, 20, 10, 21, 10, 22, 10, 23, 10, 24, 10, 30, 10, 31, 10, 32, 10, 33, 10, 34].join('\t'),
  [3, 20, 30, 20, 21, 20, 22, 20, 23, 20, 24, 20, 40, 20, 31, 20, 32, 20, 33, 20, 34].join('\t'),
].join('\n')

async function continueWithoutProject(
  page: Page,
  workspaceId: string | null = 'fra-wse-difference',
) {
  await page.getByRole('button', { name: 'Continue without a project' }).click()
  if (workspaceId) {
    await page.getByLabel('Workspace', { exact: true }).selectOption(workspaceId)
  }
}

async function openHydraulicProfiles(page: Page) {
  await continueWithoutProject(page, 'hydraulic-profiles-sections')
  await profileStep(page, 'Setup').click()
}

const profileStep = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Figure setup steps' }).getByRole('button', { name, exact: true })

const savedFigures = (page: Page) => page.getByRole('complementary', { name: 'Saved figures', exact: true })
const savedFiguresToggle = (page: Page) => page.getByRole('button', { name: /^Saved figures \(\d+\)/ })
const wordDialog = (page: Page) => page.getByRole('dialog', { name: 'Export saved figures to Word' })

async function openSavedFigures(page: Page) {
  if (await savedFiguresToggle(page).getAttribute('aria-expanded') !== 'true') await savedFiguresToggle(page).click()
}
async function addCurrentFigure(page: Page) {
  await openSavedFigures(page)
  await savedFigures(page).getByRole('button', { name: 'Add current figure', exact: true }).click()
}
async function openSavedFiguresWord(page: Page) {
  await openSavedFigures(page)
  await savedFigures(page).getByRole('button', { name: 'Export saved figures', exact: true }).click()
}

const chartImage = (canvas: Locator) => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL('image/png'))
async function dragChartLegend(page: Page, canvas: Locator) {
  await page.getByLabel('Legend fill', { exact: true }).fill('#ffe28b')
  await page.getByLabel('Fill opacity', { exact: true }).fill('1')
  const legendCenter = () => canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element
    const copy = document.createElement('canvas')
    copy.width = width
    copy.height = height
    const context = copy.getContext('2d', { willReadFrequently: true })!
    context.drawImage(element, 0, 0)
    const pixels = context.getImageData(0, 0, width, height).data
    let left = width
    let right = -1
    let top = height
    let bottom = -1
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index] !== 255 || pixels[index + 1] !== 226 || pixels[index + 2] !== 139) continue
      const pixel = index / 4
      const x = pixel % width
      const y = Math.floor(pixel / width)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    return right >= left ? { x: (left + right) / (2 * width), y: (top + bottom) / (2 * height) } : null
  })
  await expect.poll(legendCenter).not.toBeNull()
  const start = (await legendCenter())!
  const frame = (await canvas.boundingBox())!
  const x = frame.x + start.x * frame.width
  const y = frame.y + start.y * frame.height
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - frame.width * 0.24, y + frame.height * 0.15, { steps: 5 })
  await expect.poll(async () => (await legendCenter())?.x).toBeLessThan(start.x - 0.20)
  await page.mouse.up()
  await expect(page.getByRole('combobox', { name: 'Legend position', exact: true })).toHaveValue('custom')
}

const pngDigest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const chartPngDigest = (dataUrl: string) => pngDigest(Buffer.from(dataUrl.split(',')[1], 'base64'))

async function verifyDirectFigureDownloads(page: Page, preview: string, pngButton: string) {
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: pngButton, exact: true }).click()
  expect(pngDigest(await readFile((await (await png).path())!))).toBe(chartPngDigest(preview))
  const word = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download current figure Word', exact: true }).click()
  const archive = await JSZip.loadAsync(await readFile((await (await word).path())!))
  const images = archive.file(/^word\/media\/.*\.png$/)
  expect(images).toHaveLength(1)
  expect(pngDigest(await images[0].async('nodebuffer'))).toBe(chartPngDigest(preview))
}

async function setFigureTextStyle(page: Page, prefix: string, size: string) {
  await page.getByRole('spinbutton', { name: `${prefix} text size (px)`, exact: true }).fill(size)
  await page.getByRole('combobox', { name: `${prefix} font`, exact: true }).selectOption('Georgia')
  await page.getByRole('combobox', { name: `${prefix} weight`, exact: true }).selectOption('700')
  await page.getByLabel(`${prefix} text color`, { exact: true }).fill('#542a71')
}

async function stubAerialTiles(page: Page) {
  const tile = createCanvas(4, 4)
  const context = tile.getContext('2d')
  context.fillStyle = '#235e34'
  context.fillRect(0, 0, tile.width, tile.height)
  const tileBytes = tile.toBuffer('image/png')
  await page.route('**/World_Imagery/MapServer/tile/**', (route) => route.fulfill({
    contentType: 'image/png', body: tileBytes, headers: { 'access-control-allow-origin': '*' },
  }))
}

async function chooseNoMapFill(page: Page) {
  const ramp = page.locator('.color-ramp-trigger')
  await ramp.click()
  await page.getByRole('option', { name: 'None', exact: true }).click()
  await expect(ramp).toHaveText('None')
}

async function openMapElement(page: Page, element: string) {
  await page.getByRole('tab', { name: 'Elements', exact: true }).click()
  await page.getByRole('tablist', { name: 'Figure elements' }).getByRole('tab', { name: element, exact: true }).click()
}

async function clearMapSelection(canvas: Locator) {
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('Map canvas is unavailable.')
  await canvas.click({ position: { x: bounds.width / 2, y: bounds.height * 0.92 } })
}

async function clickGridOutsideFigure(page: Page, canvas: Locator) {
  const stage = await page.locator('.map-stage').boundingBox()
  const figure = await canvas.boundingBox()
  if (!stage || !figure || figure.x <= stage.x) throw new Error('The grid beside the map is unavailable.')
  await page.mouse.click((stage.x + figure.x) / 2, figure.y + figure.height / 2)
}

async function saveTestProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'Save project', exact: true }).click()
  await page.getByLabel('Project name').fill(name)
  await page.getByRole('button', { name: 'Choose location' }).click()
  await expect(page.getByLabel(`${name}: Saved`)).toBeVisible()
}

async function reopenTestProject(page: Page) {
  await page.reload()
  await page.getByRole('dialog', { name: 'Project setup' }).getByRole('button', { name: 'Open project', exact: true }).click()
}

async function placeChartLabelAndArrow(page: Page, canvas: Locator, text: string) {
  async function clickChart(x: number, y: number) {
    const bounds = await canvas.boundingBox()
    if (!bounds) throw new Error('The chart to annotate is unavailable.')
    await canvas.click({ position: { x: bounds.width * x, y: bounds.height * y } })
  }

  const original = await chartImage(canvas)
  await page.getByRole('button', { name: 'Canvas: Text', exact: true }).click()
  await page.getByLabel('New annotation text').fill(text)
  await clickChart(0.30, 0.20)
  await page.getByRole('button', { name: 'Canvas: Arrow', exact: true }).click()
  await clickChart(0.38, 0.23)
  await clickChart(0.57, 0.40)
  await expect(page.getByRole('tab', { name: /^Placed/ })).toHaveText(/2/)
  const deleteAnnotation = page.getByRole('button', { name: 'Canvas: delete annotation' })
  await expect(deleteAnnotation).toBeVisible()
  const selected = chartPngDigest(await chartImage(canvas))
  await clickGridOutsideFigure(page, canvas)
  await expect(deleteAnnotation).toHaveCount(0)
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(selected)
  await expect(page.getByRole('tab', { name: /^Placed/ })).toHaveText(/2/)
  await expect.poll(() => chartImage(canvas)).not.toBe(original)
  return chartImage(canvas)
}

async function verifyMarkupKeyboardFocus(page: Page, canvas: Locator, x: number, y: number, count: number) {
  const clickMarkup = async () => {
    const bounds = await canvas.boundingBox()
    if (!bounds) throw new Error('The figure to annotate is unavailable.')
    await page.mouse.click(bounds.x + x * bounds.width, bounds.y + y * bounds.height)
  }
  const placed = page.getByRole('tab', { name: /^Placed/ })
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await clickMarkup()
  await expect(page.getByRole('tab', { name: 'Callouts', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: 'Content', exact: true }).click()
  const field = page.getByRole('textbox', { name: 'Text', exact: true })
  await field.press('Home')
  await field.press('Backspace')
  await expect(placed).toHaveText(new RegExp(String(count)))
  await clickMarkup()
  await expect(canvas).toBeFocused()
  await page.keyboard.press('Delete')
  await expect(placed).toHaveText(new RegExp(String(count - 1)))
  await page.keyboard.press('Control+z')
  await expect(placed).toHaveText(new RegExp(String(count)))
}

async function chooseTestProjectFolders(page: Page, projectName: string) {
  await page.addInitScript(({ projectName }) => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: async ({ id }: { id: string }) => {
        const root = await navigator.storage.getDirectory()
        return id.includes('new-project') ? root : root.getDirectoryHandle(projectName)
      },
    })
  }, { projectName })
}

async function uploadComparisonFiles(page: Page, ...fileNames: string[]) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add SMS files', exact: true }).click()
  await (await chooser).setFiles(fileNames.map(h5Fixture))
}

const COMPARISON_H5 = [
  'Existing-Geometry.h5', 'Existing-Datasets.h5', 'Proposed-Geometry.h5', 'Proposed-Datasets.h5',
]

async function confirmSectionComparison(page: Page) {
  await profileStep(page, 'Review').click()
  await page.getByRole('button', { name: 'Confirm comparison & select line' }).click()
}

async function openManualComparisonChart(page: Page) {
  const map = page.getByLabel('Cross-section selection map')
  await page.getByRole('button', { name: 'Draw manual section' }).click()
  await expect(page.getByText('Choose endpoint A · Esc to cancel.')).toBeVisible()
  const box = await map.boundingBox()
  if (!box) throw new Error('The section map is unavailable.')
  await map.click({ position: { x: box.width * 0.32, y: box.height * 0.5 } })
  await expect(page.getByText(/Endpoint A set/)).toBeVisible()
  await map.click({ position: { x: box.width * 0.68, y: box.height * 0.5 } })
  await page.getByRole('button', { name: 'Open comparison chart' }).click()
}

async function addCrossSectionSources(page: Page, summary = PROFILE_SUMMARY, values = PROFILE_VALUES) {
  await profileStep(page, 'Inputs').click()
  await page.getByLabel('SMS Summary Table').fill(summary)
  await page.getByLabel('SMS Profile Values').fill(values)
}

async function openProfileDatasetOptions(page: Page) {
  await profileStep(page, 'Setup').click()
  const options = page.getByText('Dataset options', { exact: true })
  if (!(await page.getByLabel('Condition label').isVisible())) await options.click()
}

async function confirmCrossSectionSources(page: Page) {
  await page.getByRole('button', { name: 'Next · Open figure', exact: true }).click()
}

test('shared figure workspace exposes scalable project and settings navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('.')
  await expect(page.getByRole('dialog', { name: 'Project setup' })).toBeVisible()
  await expect(page.locator('.map-workspace')).toBeVisible()
  await expect(page.locator('.project-editor-surface')).toHaveAttribute('inert', '')
  await page.getByRole('button', { name: 'Continue without a project' }).click()
  await expect(page.getByLabel('Workspace', { exact: true }).locator('option')).toHaveText([
    'Choose a workspace…',
    'Cross-Section Comparison',
    'Hydraulic Profiles & Sections',
    'Plan-View Hydraulic Results',
    'WSE Difference',
  ])
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (0)')

  await expect(
    page.getByRole('heading', { name: 'Hydraulic Figure Generator' }),
  ).toBeVisible()
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue('plan-view-hydraulic-results')
  await expect(page.getByRole('heading', { name: 'Choose a figure' })).toHaveCount(0)
  await page.getByLabel('Workspace', { exact: true }).selectOption('fra-wse-difference')
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'fra-wse-difference',
  )
  await expect(
    page.getByRole('heading', { name: 'Build a WSE Difference figure' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Generate map', exact: true }),
  ).toHaveCount(0)

  await expect(page.getByRole('button', { name: 'Add SMS files', exact: true })).toBeVisible()
  await expect(profileStep(page, 'Review')).toBeDisabled()
  await expect(profileStep(page, 'Export')).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'Figure settings' })).toHaveCount(0)
  await page.getByText('Optional settings', { exact: true }).click()
  await expect(
    page.getByText('Add zipped shapefiles', { exact: false }),
  ).toBeVisible()
  await expect(page.getByText('Dry-depth threshold')).toBeVisible()
})

test('mobile cross-section setup keeps the map tools reachable after review', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('.')
  await continueWithoutProject(page, 'fra-cross-section-comparison')

  await openSavedFigures(page)
  await expect(savedFigures(page).getByRole('button', { name: 'Add current figure' })).toBeDisabled()
  await savedFigures(page).getByRole('button', { name: 'Hide saved figures' }).click()
  await expect(page.getByRole('button', { name: 'Add SMS files' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open figure settings' })).toHaveCount(0)
  await uploadComparisonFiles(page, ...COMPARISON_H5)
  await confirmSectionComparison(page)
  await page.getByRole('button', { name: 'Open figure settings' }).click()
  await expect(
    page.getByRole('heading', { name: 'Line selection tools' }),
  ).toBeVisible()
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await expect(page.getByRole('slider', { name: 'Aerial opacity', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Layers' }).click()
  await expect(page.getByText('Add zipped shapefiles')).toBeVisible()
})

test('shared chart styling and View controls work across chart workspaces', async ({
  page,
}) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  await stubAerialTiles(page)
  const openView = () => page.getByRole('tab', { name: 'View', exact: true }).click()
  const checkChartZoom = async (label: string) => {
    const canvas = page.getByLabel(label, { exact: true })
    await expect(canvas).toBeVisible()
    await openView()
    const chartWidth = () => canvas.evaluate((element) => element.getBoundingClientRect().width)
    const fittedWidth = await chartWidth()
    const zoom = page.getByRole('slider', { name: 'Preview zoom', exact: true })
    await zoom.fill('2')
    await expect.poll(chartWidth).toBeGreaterThan(fittedWidth * 1.9)
    await expect(page.getByRole('region', { name: 'Chart preview' })).toBeVisible()
    await page.getByRole('button', { name: 'Fit preview' }).click()
    await expect(zoom).toHaveValue('1')
    await page.getByRole('button', { name: 'Portrait', exact: true }).click()
    await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width < element.height)).toBe(true)
    await page.getByRole('button', { name: 'Landscape', exact: true }).click()
  }

  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)

  const workspace = page.getByLabel('Workspace', { exact: true })
  await workspace.selectOption('fra-cross-section-comparison')
  await uploadComparisonFiles(page, ...COMPARISON_H5)
  await confirmSectionComparison(page)
  await expect(page.getByRole('button', { name: 'Draw manual section' })).toBeEnabled()
  await openView()
  await expect(page.getByRole('tabpanel', { name: 'View' }).getByText('Page and map view', { exact: true })).toBeVisible()
  const map = page.getByLabel('Cross-section selection map')
  const image = () => map.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  const withAerial = await image()
  await chooseNoMapFill(page)
  await expect.poll(image).not.toBe(withAerial)
  await page.getByRole('button', { name: 'Reset color ramp to WSE Difference', exact: true }).click()
  await expect.poll(image).toBe(withAerial)
  await page.getByRole('slider', { name: 'Aerial opacity', exact: true }).fill('0')
  await expect.poll(image).not.toBe(withAerial)
  const withoutAerial = await image()
  await page.getByRole('slider', { name: 'Zoom', exact: true }).fill('1.5')
  await expect.poll(image).not.toBe(withoutAerial)
  await page.getByRole('slider', { name: 'Rotation', exact: true }).fill('30')
  await page.getByRole('button', { name: 'Pan right', exact: true }).click()
  await page.getByRole('button', { name: 'Portrait', exact: true }).click()
  await expect.poll(() => map.evaluate((element: HTMLCanvasElement) => element.width < element.height)).toBe(true)
  await expect(page.getByRole('button', { name: 'Zoom in', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset view', exact: true }).click()
  await expect(page.getByRole('slider', { name: 'Rotation', exact: true })).toHaveValue('0')
  await expect(page.getByRole('slider', { name: 'Zoom', exact: true })).toHaveValue('1')
  await page.getByRole('button', { name: 'Landscape', exact: true }).click()
  await openManualComparisonChart(page)
  await checkChartZoom('Generated hydraulic cross-section comparison')
  await page.getByRole('tab', { name: 'Display', exact: true }).click()
  await page.getByLabel('Figure title').fill('Shared XS Style Check')
  await page.getByLabel('Y-axis label').fill('Elevation test')
  await page.getByLabel('Legend position').selectOption('bottom-left')
  await page.getByRole('tab', { name: 'Styles', exact: true }).click()
  await page.getByLabel('Series 1 legend name').fill('Baseline terrain')
  await expect(page.getByLabel('Series 1 legend name')).toHaveValue(
    'Baseline terrain',
  )

  await workspace.selectOption('hydraulic-profiles-sections')
  await addCrossSectionSources(page)
  await confirmCrossSectionSources(page)
  await checkChartZoom('Generated SMS hydraulic profile')
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await page.getByLabel('Figure title').fill('Shared Profile Style Check')
  await page.getByLabel('Legend position').selectOption('bottom-right')
  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  await page.getByLabel('X-axis label').fill('Station test')
  await expect(page.getByLabel('X-axis label')).toHaveValue('Station test')

  expect(consoleErrors).toEqual([])
})

test('Cross-Section Comparison keeps chart markup through project reopen and PNG and Word export', async ({ page }) => {
  const projectName = 'Marked hydraulic comparison'
  await chooseTestProjectFolders(page, projectName)
  await page.route(/^https:/, (route) => route.abort())
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('.')
  await continueWithoutProject(page, 'fra-cross-section-comparison')
  await uploadComparisonFiles(page, ...COMPARISON_H5)
  await confirmSectionComparison(page)
  await openManualComparisonChart(page)
  const chart = page.getByLabel('Generated hydraulic cross-section comparison')
  const originalChart = await chartImage(chart)
  await page.getByRole('tab', { name: 'Display', exact: true }).click()
  await setFigureTextStyle(page, 'Legend', '34.5')
  await page.getByText('Other figure text', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Text to style', exact: true }).selectOption('axisTitles')
  await page.getByRole('spinbutton', { name: 'Text size (px)', exact: true }).fill('36')
  await expect.poll(() => chartImage(chart)).not.toBe(originalChart)
  await dragChartLegend(page, chart)
  const marked = await placeChartLabelAndArrow(page, chart, 'Compare water levels here')
  await verifyMarkupKeyboardFocus(page, chart, 0.30, 0.20, 2)

  await page.getByRole('button', { name: 'Save project', exact: true }).click()
  await page.getByLabel('Project name').fill(projectName)
  await page.getByRole('button', { name: 'Choose location' }).click()
  await expect(page.getByLabel(`${projectName}: Saved`)).toBeVisible()
  await page.reload()
  await page.getByRole('dialog', { name: 'Project setup' }).getByRole('button', { name: 'Open project', exact: true }).click()
  await expect(chart).toBeVisible()
  await expect.poll(async () => await chartImage(chart) === marked).toBe(true)
  await page.getByRole('tab', { name: 'Display', exact: true }).click()
  await expect(page.getByRole('spinbutton', { name: 'Legend text size (px)', exact: true })).toHaveValue('34.5')
  await expect(page.getByRole('combobox', { name: 'Legend position', exact: true })).toHaveValue('custom')

  await profileStep(page, 'Export').click()
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download cross-section PNG', exact: true }).click()
  expect(pngDigest(await readFile((await (await png).path())!))).toBe(chartPngDigest(marked))
  await addCurrentFigure(page)
  await expect.poll(async () => (await savedFigures(page).locator('img').getAttribute('src')) === marked).toBe(true)
  await openSavedFiguresWord(page)
  const word = page.waitForEvent('download')
  await wordDialog(page).getByRole('button', { name: 'Export Word (1)', exact: true }).click()
  const archive = await JSZip.loadAsync(await readFile((await (await word).path())!))
  const images = archive.file(/^word\/media\/.+\.png$/)
  expect(images).toHaveLength(1)
  expect(pngDigest(await images[0].async('nodebuffer'))).toBe(chartPngDigest(marked))

  await wordDialog(page).getByRole('button', { name: 'Close Word export' }).click()
  await savedFigures(page).locator('.saved-figure-thumbnail').click()
  await expect(chart).toBeVisible()
  await expect.poll(async () => await chartImage(chart) === marked).toBe(true)
  await page.getByRole('button', { name: 'Canvas: layers' }).click()
  await expect(page.getByRole('option', { name: /Compare water levels here/ }).first()).toBeVisible()
})

test('figure workspace drafts survive navigation with the Saved figures rail', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)

  await page.getByText('Optional settings', { exact: true }).click()
  await page.getByLabel('Dry-depth threshold').fill('0.27')

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'hydraulic-profiles-sections',
  )
  await addCrossSectionSources(page)
  await openProfileDatasetOptions(page)
  await page.getByLabel('Condition label').fill('Retained profile draft')

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'fra-cross-section-comparison',
  )
  await uploadComparisonFiles(page, ...COMPARISON_H5)
  await confirmSectionComparison(page)
  await page.getByRole('tab', { name: 'Section', exact: true }).click()
  await page.getByLabel('Section name').fill('Retained section draft')
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await page.getByRole('slider', { name: 'Aerial opacity', exact: true }).fill('0.45')

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'plan-view-hydraulic-results',
  )
  await page.getByRole('tab', { name: 'Single Figure', exact: true }).click()
  await page.getByTestId('h5-file-drop').locator('input[type="file"]').setInputFiles([
    h5Fixture('Existing-Geometry.h5'),
    h5Fixture('Existing-Datasets.h5'),
  ])
  await profileStep(page, 'Review').click()
  await page.getByRole('button', { name: 'Confirm source & open figure' }).click()
  await page.getByRole('tab', { name: /view/i }).click()
  await page.getByRole('button', { name: 'Portrait' }).click()

  await openSavedFigures(page)
  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'fra-wse-difference',
  )
  await page.getByText('Optional settings', { exact: true }).click()
  await expect(page.getByLabel('Dry-depth threshold')).toHaveValue('0.27')

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'hydraulic-profiles-sections',
  )
  await openProfileDatasetOptions(page)
  await expect(page.getByLabel('Condition label')).toHaveValue(
    'Retained profile draft',
  )

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'fra-cross-section-comparison',
  )
  await page.getByRole('tab', { name: 'Section', exact: true }).click()
  await expect(page.getByLabel('Section name')).toHaveValue(
    'Retained section draft',
  )
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await expect(page.getByRole('slider', { name: 'Aerial opacity', exact: true })).toHaveValue('0.45')

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'plan-view-hydraulic-results',
  )
  await page.getByRole('tab', { name: /view/i }).click()
  await expect(page.getByRole('button', { name: 'Portrait' })).toHaveClass(
    /active/,
  )
})

test('folder project saves and restores profiles and their saved figures', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type MemoryFile = { name: string; contents: string }
    type MemoryDirectory = {
      name: string
      children: Map<string, MemoryDirectory>
      files: Map<string, MemoryFile>
      getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<MemoryDirectory>
      getFileHandle(name: string, options?: { create?: boolean }): Promise<{
        getFile(): Promise<File>
        createWritable(): Promise<{
          write(contents: string): Promise<void>
          close(): Promise<void>
        }>
      }>
    }
    const makeDirectory = (directoryName: string): MemoryDirectory => {
      const directory: MemoryDirectory = {
        name: directoryName,
        children: new Map(),
        files: new Map(),
        async getDirectoryHandle(name, options) {
          const existing = directory.children.get(name)
          if (existing) return existing
          if (!options?.create) throw new DOMException('Missing directory', 'NotFoundError')
          const child = makeDirectory(name)
          directory.children.set(name, child)
          return child
        },
        async getFileHandle(name, options) {
          let record = directory.files.get(name)
          if (!record && !options?.create) throw new DOMException('Missing file', 'NotFoundError')
          record ??= { name, contents: '' }
          directory.files.set(name, record)
          return {
            getFile: async () => new File([record.contents], record.name, { type: 'text/plain' }),
            createWritable: async () => ({
              write: async (contents: string) => { record.contents = contents },
              close: async () => undefined,
            }),
          }
        },
      }
      return directory
    }
    const root = makeDirectory('Projects')
    ;(window as Window & {
      showDirectoryPicker?: (options: { id: string }) => Promise<MemoryDirectory>
    }).showDirectoryPicker = async ({ id }) => {
      if (id.length > 32) {
        throw new TypeError('Directory picker IDs cannot exceed 32 characters.')
      }
      if (id.includes('new-project')) return root
      const project = [...root.children.values()][0]
      if (!project) throw new DOMException('Missing project', 'NotFoundError')
      return project
    }
  })

  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await expect(page.getByRole('dialog', { name: 'Project setup' })).toBeVisible()
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill('Site 6 FRA')
  await page.getByRole('button', { name: 'Choose location' }).click()
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue('plan-view-hydraulic-results')
  await expect(page.getByRole('heading', { name: 'Choose a figure' })).toHaveCount(0)
  await page.getByLabel('Workspace', { exact: true }).selectOption('fra-wse-difference')

  await page.getByText('Optional settings', { exact: true }).click()
  await page.getByLabel('Dry-depth threshold').fill('0.12')
  await page.getByRole('button', { name: 'Save project' }).click()
  await page.getByLabel('Dry-depth threshold').fill('0.34')
  await page.getByRole('button', { name: 'Open project' }).click()
  await page.getByRole('button', { name: 'Discard changes', exact: true }).click()
  await page.getByRole('button', { name: 'Choose project folder', exact: true }).click()
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'fra-wse-difference',
  )
  await page.getByText('Optional settings', { exact: true }).click()
  await expect(page.getByLabel('Dry-depth threshold')).toHaveValue('0.12')
  await expect(page.getByLabel('Site 6 FRA: Saved')).toBeVisible()

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'hydraulic-profiles-sections',
  )
  await expect(page.getByLabel('Site 6 FRA: Unsaved changes')).toBeVisible()

  await addCrossSectionSources(page)
  await confirmCrossSectionSources(page)
  await expect(page.getByLabel('Site 6 FRA: Unsaved changes')).toBeVisible()
  const savedProfileCanvas = page.getByLabel('Generated SMS hydraulic profile')
  const savedProfileImage = await placeChartLabelAndArrow(page, savedProfileCanvas, 'Saved profile callout')
  expect(await page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  })).toBe(true)

  await page.getByRole('button', { name: 'Save project' }).click()
  await expect(page.getByLabel('Site 6 FRA: Saved')).toBeVisible()

  await addCurrentFigure(page)
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  await openSavedFiguresWord(page)
  await wordDialog(page).getByLabel('Document title').fill('Site 6 Hydraulic Report')
  await wordDialog(page).getByRole('button', { name: 'Close Word export' }).click()
  await page.getByRole('button', { name: 'Save project' }).click()
  await expect(page.getByLabel('Site 6 FRA: Saved')).toBeVisible()
  await openSavedFiguresWord(page)
  await wordDialog(page).getByLabel('Document title').fill('Temporary Report')
  await wordDialog(page).getByRole('button', { name: 'Close Word export' }).click()
  await page.getByRole('button', { name: 'Open project' }).click()
  await page.getByRole('button', { name: 'Discard changes', exact: true }).click()
  await page.getByRole('button', { name: 'Choose project folder', exact: true }).click()
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  await openSavedFiguresWord(page)
  await expect(wordDialog(page).getByLabel('Document title')).toHaveValue('Site 6 Hydraulic Report')
  await wordDialog(page).getByRole('button', { name: 'Close Word export' }).click()
  await expect(page.getByLabel('Site 6 FRA: Saved')).toBeVisible()

  await profileStep(page, 'Inputs').click()
  await expect(page.getByLabel('SMS Summary Table')).toHaveValue(PROFILE_SUMMARY)
  await expect(page.getByLabel('SMS Profile Values')).toHaveValue(PROFILE_VALUES)
  await profileStep(page, 'Figure').click()
  await expect(page.getByLabel('Generated SMS hydraulic profile')).toHaveClass(/is-visible/)
  await expect.poll(async () => await chartImage(savedProfileCanvas) === savedProfileImage).toBe(true)

  const rail = savedFigures(page)
  const chartTitle = page.getByRole('textbox', { name: 'Figure title', exact: true })
  const workingTitle = 'Working profile chart'
  const savedTitle = await chartTitle.inputValue()
  const openSavedProfile = async () => {
    await rail.locator('.saved-figure-thumbnail').click()
    await expect(rail.getByRole('button', { name: 'Update saved figure', exact: true })).toBeEnabled()
  }
  const returnToWorkingProfile = async () => {
    await rail.getByRole('button', { name: 'Return to working figure', exact: true }).click()
    await expect(chartTitle).toHaveValue(workingTitle)
    await expect(savedProfileCanvas).toHaveClass(/is-visible/)
    await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('2')
  }

  await chartTitle.fill(workingTitle)
  await openSavedProfile()
  await expect(chartTitle).toHaveValue(savedTitle)
  await chartTitle.fill('Draft chart title')
  await returnToWorkingProfile()
  await expect(rail.getByText('Figure 1 · Draft')).toBeVisible()
  await page.getByRole('button', { name: 'Save project' }).click()
  await expect(page.getByLabel('Site 6 FRA: Saved')).toBeVisible()
  await page.getByRole('button', { name: 'Open project', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Project folder opened.' })).toBeAttached()
  await expect(rail.getByText('Figure 1 · Draft')).toBeVisible()
  await expect(chartTitle).toHaveValue(workingTitle)
  await openSavedProfile()
  await expect(chartTitle).toHaveValue('Draft chart title')
  await returnToWorkingProfile()

  await page.getByRole('button', { name: 'New project', exact: true }).click()
  await page.getByRole('button', { name: 'Close project window', exact: true }).click()
  await expect(page.getByLabel('Generated SMS hydraulic profile')).toHaveClass(/is-visible/)
  await page.getByLabel('Figure title').fill('Another unsaved title')
  await page.getByRole('button', { name: 'New project', exact: true }).click()
  await page.getByRole('button', { name: 'Discard changes', exact: true }).click()
  await page.getByLabel('Project name').fill('Empty hydraulic project')
  await page.getByRole('button', { name: 'Choose location', exact: true }).click()
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue('plan-view-hydraulic-results')
  await expect(page.getByRole('heading', { name: 'Create a plan-view map' })).toBeVisible()
  await expect(page.getByLabel('Empty hydraulic project: Saved')).toBeVisible()
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (0)')
  await openSavedFigures(page)
  await expect(savedFigures(page).getByRole('button', { name: 'Export saved figures' })).toBeDisabled()
})

test('SMS profile paste maps, renders, and assembles one fitted station cross section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'hydraulic-profiles-sections',
  )
  await expect(page.getByTestId('generate-hydraulic-profile')).toHaveCount(0)
  await expect(profileStep(page, 'Figure')).toBeDisabled()
  await addCrossSectionSources(page)
  await expect(page.getByText('5 Distance / Value pairs read')).toBeVisible()
  await openProfileDatasetOptions(page)
  await expect(page.getByLabel('Profile station')).toHaveValue(
    'profile-section-1',
  )
  await expect(page.getByLabel('Dataset 5 type')).toBeVisible()
  await page.getByLabel('Dataset 1 legend name').fill('Proposed Ground')
  await page.getByLabel('Dataset 1 type').selectOption('ground')
  for (const [index, name] of ['2-year', '100-year', '500-year', 'Future 100-year'].entries()) {
    await page.getByLabel(`Dataset ${index + 2} legend name`).fill(name)
    await page.getByLabel(`Dataset ${index + 2} type`).selectOption('wse')
  }
  await page.getByLabel('Station-order ground').selectOption('0')
  await expect(page.getByLabel('Profile station')).toContainText('10+47')
  await page.getByLabel('Condition label').fill('')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await confirmCrossSectionSources(page)
  await expect(page.getByLabel('WSE extent')).toHaveValue('clip')

  const canvas = page.getByLabel('Generated SMS hydraulic profile')
  await expect(canvas).toHaveClass(/is-visible/)
  const initialProfileImage = await canvas.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await page.getByLabel('Figure title').fill('Live hydraulic cross section')
  await expect.poll(() => canvas.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )).not.toBe(initialProfileImage)
  await expect(page.getByRole('navigation', { name: 'Generated cross sections' })).toHaveCount(0)
  const fit = await canvas.evaluate((element) => {
    const chart = element.getBoundingClientRect()
    const frame = element.parentElement!.getBoundingClientRect()
    return {
      fits: chart.width <= frame.width && chart.height <= frame.height,
      ratio: chart.width / chart.height,
      centerDeltaX: Math.abs(
        chart.left + chart.width / 2 - (frame.left + frame.width / 2),
      ),
      centerDeltaY: Math.abs(
        chart.top + chart.height / 2 - (frame.top + frame.height / 2),
      ),
    }
  })
  expect(fit.fits).toBe(true)
  expect(Math.abs(fit.ratio - 1500 / 900)).toBeLessThan(0.02)
  expect(fit.centerDeltaX).toBeLessThan(2)
  expect(fit.centerDeltaY).toBeLessThan(2)
  await expect.poll(() => canvas.evaluate((element) => {
    const chart = element as HTMLCanvasElement
    const context = chart.getContext('2d')
    if (!context) return 0
    const pixels = context.getImageData(0, 0, chart.width, chart.height).data
    let colored = 0
    for (let index = 0; index < pixels.length; index += 128) {
      if (
        Math.max(pixels[index], pixels[index + 1], pixels[index + 2]) -
        Math.min(pixels[index], pixels[index + 1], pixels[index + 2]) > 20
      ) colored += 1
    }
    return colored
  })).toBeGreaterThan(100)

  const markedImage = await placeChartLabelAndArrow(page, canvas, 'Water depth at the crossing')
  await page.getByRole('tab', { name: 'Export', exact: true }).click()
  await addCurrentFigure(page)
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PNG' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/Hydraulic_Profile_10_47\.png/)
  expect(pngDigest(await readFile((await download.path())!))).toBe(chartPngDigest(markedImage))

  await openProfileDatasetOptions(page)
  await page.getByLabel('Condition label').fill('Later workspace edit')

  await expect.poll(async () => (await savedFigures(page).locator('img').getAttribute('src')) === markedImage).toBe(true)
  await savedFigures(page).getByRole('button', { name: /^Options for / }).click()
  await expect(savedFigures(page).getByLabel('Word caption')).toHaveValue('Hydraulic cross section at Station 10+47.')
  await savedFigures(page).getByLabel('Word caption').fill('Reviewed profile caption.')
  await openSavedFiguresWord(page)
  const wordPromise = page.waitForEvent('download')
  await wordDialog(page).getByRole('button', { name: 'Export Word (1)' }).click()
  expect((await wordPromise).suggestedFilename()).toBe('Hydraulic_Figure_Report.docx')
  await wordDialog(page).getByRole('button', { name: 'Close Word export' }).click()
  await savedFigures(page).getByRole('button', { name: /^Open Live hydraulic cross section/ }).click()
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'hydraulic-profiles-sections',
  )
  await openProfileDatasetOptions(page)
  await expect(page.getByLabel('Condition label')).toHaveValue('')
  await expect(page.getByLabel('Profile station')).toHaveValue(
    'profile-section-1',
  )
  await profileStep(page, 'Figure').click()
  await expect.poll(async () => await chartImage(canvas) === markedImage).toBe(true)
  await page.getByLabel('Figure title').fill('Updated Hydraulic Cross Section')
  const rail = savedFigures(page)
  await rail.getByRole('button', { name: 'Return to working figure' }).click()
  await expect(rail.getByText('Figure 1 · Draft')).toBeVisible()
  await rail.getByRole('button', { name: /^Open Live hydraulic cross section/ }).click()
  await expect(page.getByLabel('Figure title')).toHaveValue('Updated Hydraulic Cross Section')
  await expect(page.getByRole('button', { name: 'Update saved figure', exact: true })).toHaveCount(1)
  await rail.getByRole('button', { name: 'Update saved figure' }).click()
  await expect(rail.getByRole('button', { name: /^Open Updated Hydraulic Cross Section/ })).toBeVisible()
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  await rail.getByRole('button', { name: /^Options for / }).click()
  await expect(rail.getByLabel('Word caption')).toHaveValue('Reviewed profile caption.')
  await rail.getByRole('button', { name: 'Copy saved markup' }).click()
  await rail.getByRole('button', { name: 'Paste markup (2)' }).click()
  await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('4')
  await page.getByRole('button', { name: 'Canvas: undo' }).click()
  await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('2')
  await expect(page.getByRole('button', { name: 'Add current figure', exact: true })).toHaveCount(0)
  await rail.getByRole('button', { name: 'Save as new figure', exact: true }).click()
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (2)')
  await expect(rail.getByRole('button', { name: /^Open Updated Hydraulic Cross Section/ })).toHaveCount(2)
  await page.getByLabel('Figure title').fill('Unfinished alternative')
  await rail.getByRole('button', { name: /^Open Updated Hydraulic Cross Section/ }).first().click()
  await expect(page.getByLabel('Figure title')).toHaveValue('Updated Hydraulic Cross Section')
  await expect(rail.getByText('Figure 2 · Draft')).toBeVisible()
  await rail.getByRole('button', { name: /^Open Updated Hydraulic Cross Section/ }).last().click()
  await expect(page.getByLabel('Figure title')).toHaveValue('Unfinished alternative')
  await rail.getByRole('button', { name: /^Options for / }).last().click()
  await rail.getByLabel('Saved figure title').fill('Alternative section')
  await rail.getByRole('button', { name: 'Move up' }).click()
  await expect(rail.locator('.saved-figure-thumbnail').first()).toHaveAccessibleName('Open Alternative section')
})

test('SMS Summary and Profile Values text files feed the profile parser', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)

  await expect(page.getByRole('heading', { name: 'Set up cross sections' })).toBeVisible()
  await expect(page.getByLabel('SMS Summary Table')).toHaveCount(0)
  const preset = page.getByRole('combobox', { name: 'Dataset preset', exact: true })
  await page.getByRole('button', { name: 'Existing Conditions', exact: true }).click()
  await expect(preset).toHaveValue('existing')
  await expect(preset.getByRole('option', { name: /2080/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Proposed Conditions', exact: true }).click()
  await expect(preset).toHaveValue('proposed')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const profilePicker = page.waitForEvent('filechooser')
  await page.getByLabel(/Add Profile Values \.txt/).click()
  await (await profilePicker).setFiles({
    name: 'ProfileValues.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(PROFILE_VALUES),
  })
  await expect(page.getByLabel('SMS Profile Values')).toHaveValue(PROFILE_VALUES)
  await expect(page.getByRole('button', { name: 'Next · Open figure', exact: true })).toBeEnabled()
  await expect(profileStep(page, 'Review')).toHaveCount(0)
  await expect(profileStep(page, 'Export')).toBeDisabled()
  await expect(page.getByLabel('SMS Summary Table')).toBeVisible()
  const summaryPicker = page.waitForEvent('filechooser')
  await page.getByLabel(/Add Summary Table \.txt/).click()
  await (await summaryPicker).setFiles({
    name: 'SummaryTable.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(PROFILE_SUMMARY),
  })
  await expect(page.getByLabel('SMS Summary Table')).toHaveValue(PROFILE_SUMMARY)
  await expect(page.getByText('5 Distance / Value pairs read')).toBeVisible()
  await confirmCrossSectionSources(page)
  await expect(page.getByLabel('Generated SMS hydraulic profile')).toHaveClass(/is-visible/)
})

test('longitudinal SMS values render with culvert and grid controls', async ({ page }) => {
  const projectName = 'Longitudinal station markers'
  await chooseTestProjectFolders(page, projectName)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)
  await addCrossSectionSources(page)
  await confirmCrossSectionSources(page)
  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  await page.getByLabel('Y minimum', { exact: true }).fill('71')
  await page.getByLabel('Y maximum', { exact: true }).fill('74')

  await page.getByRole('tab', { name: 'Longitudinal profile', exact: true }).click()
  await profileStep(page, 'Setup').click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByLabel('SMS Summary Table').fill(PROFILE_SUMMARY.replace('1047.09', '20'))
  await page.getByLabel('Longitudinal SMS Profile Values').fill(PROFILE_VALUES)
  await confirmCrossSectionSources(page)

  const canvas = page.getByLabel('Generated SMS hydraulic profile')
  await expect(canvas).toHaveClass(/is-visible/)
  await expect.poll(() => canvas.evaluate((element) => {
    const chart = element as HTMLCanvasElement
    const pixels = chart.getContext('2d')?.getImageData(0, 0, chart.width, chart.height).data
    if (!pixels) return 0
    let nonWhite = 0
    for (let index = 0; index < pixels.length; index += 128) {
      if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) nonWhite += 1
    }
    return nonWhite
  })).toBeGreaterThan(100)

  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await page.getByLabel('Series 1 legend name').fill('Report ground profile')
  await expect(page.getByLabel('Series 1 legend name')).toHaveValue('Report ground profile')
  await expect(canvas).toBeVisible()

  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  const yMinimum = page.getByLabel('Y minimum', { exact: true })
  const yMaximum = page.getByLabel('Y maximum', { exact: true })
  await expect(yMinimum).toHaveValue('')
  await expect(yMaximum).toHaveValue('')
  const fullReach = await chartImage(canvas)
  await yMinimum.fill('71')
  await yMaximum.fill('74')
  await expect.poll(() => chartImage(canvas)).not.toBe(fullReach)
  await page.getByRole('button', { name: 'Auto-fit elevation' }).click()
  await expect(yMinimum).toHaveValue('')
  await expect(yMaximum).toHaveValue('')
  await expect.poll(() => chartImage(canvas)).toBe(fullReach)
  await page.getByLabel('Horizontal grid spacing').fill('20')
  await page.getByLabel('Vertical grid spacing').fill('1')
  await expect(page.getByLabel('Horizontal grid spacing')).toHaveValue('20')
  await expect(page.getByLabel('Vertical grid spacing')).toHaveValue('1')
  const beforeStationing = await canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  await page.getByLabel('Initial station (ft)').fill('900')
  await expect(page.getByLabel('Initial station (ft)')).toHaveValue('900')
  await expect(page.getByLabel('Station-label placement')).toHaveValue('auto')
  await expect(page.getByLabel('Prevent station-label overlap')).toBeChecked()
  await expect(page.getByLabel('Stagger labels left/right')).toBeChecked()
  await expect.poll(() => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
    .not.toBe(beforeStationing)

  const beforeDrag = await canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  const canvasBox = await canvas.boundingBox()
  if (!canvasBox) throw new Error('Longitudinal canvas bounds are unavailable.')
  const labelCenter = {
    x: canvasBox.x + (760 / 1500) * canvasBox.width,
    y: canvasBox.y + (155 / 900) * canvasBox.height,
  }
  await page.mouse.move(labelCenter.x, labelCenter.y)
  await page.mouse.down()
  await page.mouse.move(labelCenter.x + 70, labelCenter.y + 45, { steps: 3 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Reset moved labels' })).toBeVisible()
  await expect.poll(() => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
    .not.toBe(beforeDrag)

  await page.getByRole('tab', { name: 'Structures', exact: true }).click()
  await page.getByRole('button', { name: 'Add box culvert' }).click()
  await expect(page.getByLabel('Selected culvert')).not.toHaveValue('')
  await expect(page.getByLabel('Legend name')).toHaveValue('Box Culvert 1')
  const lowerStation = page.getByLabel('Lower station (ft)')
  const upperStation = page.getByLabel('Upper station (ft)')
  expect(Number(await lowerStation.inputValue())).toBeGreaterThan(900)
  await upperStation.fill('940')
  await lowerStation.fill('920')
  await expect(lowerStation).toHaveValue('920')
  await expect(upperStation).toHaveValue('940')
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  const beforeReverse = await canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  await page.getByText('Reverse horizontal axis', { exact: true }).click()
  await expect(page.getByLabel('Reverse horizontal axis')).toBeChecked()
  await expect.poll(() => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
    .not.toBe(beforeReverse)
  await page.getByText('Reverse horizontal axis', { exact: true }).click()
  await expect(page.getByLabel('Reverse horizontal axis')).not.toBeChecked()
  await expect.poll(() => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
    .toBe(beforeReverse)
  const legendSize = page.getByLabel('Legend text size (px)', { exact: true })
  await legendSize.fill('38.5')
  await page.getByRole('combobox', { name: 'Legend font', exact: true }).selectOption('Georgia')
  await page.getByText('Other figure text', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Text to style', exact: true }).selectOption('station')
  await page.getByLabel('Text size (px)', { exact: true }).fill('30')
  await expect.poll(() => chartImage(canvas)).not.toBe(beforeReverse)
  await page.getByRole('button', { name: 'Reset legend text', exact: true }).click()
  await expect(legendSize).toHaveValue('16')
  await expect(page.getByLabel('Text size (px)', { exact: true })).toHaveValue('30')
  const earthFill = page.getByRole('combobox', { name: 'Earth-fill ground', exact: true })
  const waterBottom = page.getByRole('combobox', { name: 'Shading ground', exact: true })
  const waterTop = page.getByRole('combobox', { name: 'Shading WSE', exact: true })
  await expect(earthFill.getByRole('option', { name: 'Automatic (Report ground profile)', exact: true })).toHaveCount(1)
  const automaticFill = chartPngDigest(await chartImage(canvas))
  await earthFill.selectOption('1')
  await waterBottom.selectOption('0')
  await waterTop.selectOption('3')
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(automaticFill)
  await dragChartLegend(page, canvas)
  await page.getByRole('tab', { name: 'Structures', exact: true }).click()
  await expect(lowerStation).toHaveValue('920')
  await expect(upperStation).toHaveValue('940')
  const marked = await placeChartLabelAndArrow(page, canvas, 'Longitudinal profile callout')
  await page.getByRole('tab', { name: 'Export', exact: true }).click()
  const png = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click()
  const download = await png
  expect(download.suggestedFilename()).toBe('Hydraulic_Longitudinal_Profile.png')
  expect(pngDigest(await readFile((await download.path())!))).toBe(chartPngDigest(marked))
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  const legendPosition = page.getByRole('combobox', { name: 'Legend position', exact: true })
  await legendPosition.selectOption('top-right')
  await expect(legendPosition).toHaveValue('top-right')
  await expect.poll(() => chartImage(canvas)).not.toBe(marked)

  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  const markerLabel = 'Cross-section lines and labels'
  const markerToggle = page.getByLabel(markerLabel, { exact: true })
  const clickMarkerToggle = () => page.getByText(markerLabel, { exact: true }).click()
  const withMarkers = await chartImage(canvas)
  await expect(markerToggle).toBeChecked()
  await clickMarkerToggle()
  await expect(page.getByLabel('Station-label placement')).toBeDisabled()
  await expect.poll(() => chartImage(canvas)).not.toBe(withMarkers)
  const withoutMarkers = await chartImage(canvas)
  await clickMarkerToggle()
  await expect.poll(() => chartImage(canvas)).toBe(withMarkers)
  await clickMarkerToggle()
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await expect(earthFill).toHaveValue('1')
  await expect(waterBottom).toHaveValue('0')
  await expect(waterTop).toHaveValue('3')
  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  await expect(markerToggle).not.toBeChecked()
  await expect.poll(() => chartImage(canvas)).toBe(withoutMarkers)
  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, withoutMarkers, 'Download PNG')
})

test('one profile generation exposes every detected station and batch export', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)

  await addCrossSectionSources(page, TWO_SECTION_PROFILE_SUMMARY, TWO_SECTION_PROFILE_VALUES)
  await confirmCrossSectionSources(page)
  await expect(page.getByRole('tab', { name: '1+00' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('1 of 2')).toBeVisible()
  const canvas = page.getByLabel('Generated SMS hydraulic profile')
  const firstStation = await placeChartLabelAndArrow(page, canvas, 'Callout for the first station')

  await page.getByRole('tab', { name: '2+00' }).click()
  await expect(page.getByRole('tab', { name: '2+00' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('2 of 2')).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Placed/ })).toHaveText(/0/)
  await expect(page.getByTestId('generate-hydraulic-profile')).toHaveCount(0)
  await page.getByRole('tab', { name: '1+00' }).click()
  await expect.poll(async () => await chartImage(canvas) === firstStation).toBe(true)

  await page.getByRole('tab', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Add all 2 stations to Saved figures' })).toBeVisible()
  await openSavedFigures(page)
  await expect(savedFigures(page).getByRole('button', { name: 'Add current figure', exact: true })).toBeEnabled()
})

test('longitudinal comparison combines separate SMS files and keeps the edited figure after reopen', async ({ page }) => {
  const projectName = 'Existing and Proposed longitudinal profiles'
  await chooseTestProjectFolders(page, projectName)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)
  await page.getByRole('tab', { name: 'Longitudinal profile', exact: true }).click()
  await profileStep(page, 'Setup').click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByTestId('comparison-profile-text-file-drop')).toHaveCount(0)
  const proposed = PROFILE_VALUES.replace(/^.+/, [
    'Value: Proposed Ground', 'Value: 2-year', 'Value: PR 100YR', 'Value: 500-year', 'Value: 2080 100-year',
  ].map((heading) => `Distance\t${heading}`).join('\t'))
  await page.getByTestId('longitudinal-profile-text-file-drop').locator('input').setInputFiles({
    name: 'Proposed Profile.txt', mimeType: 'text/plain', buffer: Buffer.from(proposed),
  })
  await confirmCrossSectionSources(page)

  const canvas = page.getByLabel('Generated SMS hydraulic profile')
  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  await page.getByLabel('Initial station (ft)').fill('1000')
  await page.getByLabel('X minimum', { exact: true }).fill('1000')
  await page.getByLabel('X maximum', { exact: true }).fill('1040')
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  const title = page.getByRole('textbox', { name: 'Figure title', exact: true })
  await title.fill('SR3 Fish Passage')
  await dragChartLegend(page, canvas)
  const single = await placeChartLabelAndArrow(page, canvas, 'SR3 crossing')

  await profileStep(page, 'Inputs').click()
  const compareToggle = page.getByText('Compare with Existing Conditions', { exact: true })
  await compareToggle.click()
  await expect(page.getByLabel('Proposed SMS Profile Values', { exact: true })).toHaveValue(proposed)
  const next = page.getByRole('button', { name: 'Next · Open figure', exact: true })
  await expect(next).toBeEnabled()
  const existing = [
    'Distance\tValue\tDistance\tValue\tDistance\tValue\tDistance\tValue',
    '0\t53\t0\t54\t0\t56.125\t0\t57',
    '22\t55\t22\t57\t17.5\t58\t22\t59',
    '40\t58\t40\t59\t40\t62\t40\t63',
  ].join('\n')
  const transfer = await page.evaluateHandle((content) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([content], 'Existing Profile.txt', { type: 'text/plain' }))
    return dataTransfer
  }, existing)
  await page.getByTestId('comparison-profile-text-file-drop').dispatchEvent('drop', { dataTransfer: transfer })
  await expect(page.getByLabel('Existing SMS Profile Values', { exact: true })).toHaveValue(existing)
  await expect(page.getByRole('combobox', { name: 'Proposed ground', exact: true })).toHaveCount(0)
  await expect(profileStep(page, 'Review')).toHaveCount(0)
  await compareToggle.click()
  await expect(page.getByTestId('comparison-profile-text-file-drop')).toHaveCount(0)
  await compareToggle.click()
  await expect(page.getByLabel('Existing SMS Profile Values', { exact: true })).toHaveValue(existing)
  await openProfileDatasetOptions(page)
  await page.getByRole('button', { name: 'Add dataset', exact: true }).click()
  await expect(page.getByLabel('Dataset 6 legend name', { exact: true })).toHaveValue('Dataset 6')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const existingCurves = page.getByRole('combobox', { name: 'Existing curves to add', exact: true })
  await expect(existingCurves).toHaveValue('all')
  await next.click()

  const lines = page.getByRole('tab', { name: 'Lines', exact: true })
  await lines.click()
  const legendNames = page.getByRole('textbox', { name: /Series \d+ legend name/ })
  await expect(legendNames).toHaveCount(9)
  await existingCurves.selectOption('ground')
  await expect(legendNames).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'Hide Existing Ground', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hide Proposed 500-year', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hide Existing 100-year WSE', exact: true })).toHaveCount(0)
  await existingCurves.selectOption('all')

  await expect.poll(async () => await chartImage(canvas) === single).toBe(false)
  for (const seriesLabel of ['Existing Ground', 'Existing 100-year WSE', 'Proposed Ground', 'Proposed 100-year WSE']) {
    await expect(page.getByRole('button', { name: `Hide ${seriesLabel}`, exact: true })).toBeVisible()
  }
  await expect(legendNames).toHaveCount(9)
  await page.getByLabel('Existing 100-year WSE color', { exact: true }).fill('#4f397b')
  await page.getByRole('button', { name: 'Move Existing 100-year WSE up', exact: true }).click()
  await page.getByLabel('Existing 500-year color', { exact: true }).fill('#59347b')
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await expect(title).toHaveValue('SR3 Fish Passage')
  const subtitle = page.getByRole('textbox', { name: 'Figure subtitle', exact: true })
  await expect(subtitle).toHaveValue('Existing vs Proposed')
  const automaticSubtitle = chartPngDigest(await chartImage(canvas))
  await subtitle.clear()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(automaticSubtitle)
  await page.getByRole('button', { name: 'Reset subtitle', exact: true }).click()
  await expect(subtitle).toHaveValue('Existing vs Proposed')
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(automaticSubtitle)
  await subtitle.fill('Existing and Proposed Channel Profiles')
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(automaticSubtitle)
  await expect(page.getByRole('combobox', { name: 'Legend position', exact: true })).toHaveValue('custom')
  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  await expect(page.getByLabel('X minimum', { exact: true })).toHaveValue('1000')
  await expect(page.getByLabel('X maximum', { exact: true })).toHaveValue('1040')
  await expect(page.getByRole('button', { name: 'Canvas: layers', exact: true })).toHaveText(/Layers\s*2/)
  const combined = await chartImage(canvas)
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect.poll(async () => await chartImage(canvas) === combined).toBe(true)
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await expect(subtitle).toHaveValue('Existing and Proposed Channel Profiles')
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await expect(page.getByLabel('Existing 100-year WSE color', { exact: true })).toHaveValue('#4f397b')
  await expect(page.getByLabel('Existing 500-year color', { exact: true })).toHaveValue('#59347b')
  await expect(existingCurves).toHaveValue('all')
  await expect(legendNames).toHaveCount(9)
  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, combined, 'Download PNG')
  await openProfileDatasetOptions(page)
  await page.getByRole('combobox', { name: 'Remove dataset', exact: true }).selectOption('5')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await compareToggle.click()
  await next.click()
  await expect.poll(async () => await chartImage(canvas) === single).toBe(true)
})

test('station thumbnails retain distinct structures and cropped chart exports after reopen', async ({ page }) => {
  const projectName = 'Station chart crop'
  await chooseTestProjectFolders(page, projectName)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)
  await addCrossSectionSources(page, TWO_SECTION_PROFILE_SUMMARY, TWO_SECTION_PROFILE_VALUES)
  await confirmCrossSectionSources(page)

  const canvas = page.getByLabel('Generated SMS hydraulic profile')
  await page.getByRole('tab', { name: '2+00', exact: true }).click()
  await expect(page.getByText('Station 2+00 · Proposed Conditions', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Structures', exact: true }).click()
  await page.getByLabel('Culvert at selected station').selectOption('box')
  const stroke = page.getByLabel('Culvert stroke width')
  await stroke.clear()
  await stroke.pressSequentially('12.375')
  await page.getByLabel('Color', { exact: true }).fill('#ff00ff')
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  const subtitle = page.getByRole('textbox', { name: 'Figure subtitle', exact: true })
  await expect(subtitle).toHaveValue('Station 2+00')
  await subtitle.fill('Station 2+00 · Downstream Tie-in')
  await page.getByLabel('Ground fill opacity (%)', { exact: true }).fill('82.125')
  await page.getByLabel('Water fill opacity (%)', { exact: true }).fill('100')
  const beforeTextStyle = await chartImage(canvas)
  const legendSize = page.getByLabel('Legend text size (px)', { exact: true })
  await legendSize.clear()
  await legendSize.pressSequentially('36.5')
  const legendWeight = page.getByRole('combobox', { name: 'Legend weight', exact: true })
  await legendWeight.selectOption('700')
  await page.getByLabel('Legend text color', { exact: true }).fill('#604118')
  await page.getByText('Other figure text', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Font', exact: true }).selectOption('Georgia')
  await page.getByLabel('Text size (px)', { exact: true }).fill('50')
  await expect.poll(() => chartImage(canvas)).not.toBe(beforeTextStyle)
  await page.getByRole('tab', { name: 'Axes', exact: true }).click()
  await page.getByLabel('X minimum', { exact: true }).fill('8.0125')
  await page.getByLabel('X maximum', { exact: true }).fill('14')
  await page.getByLabel('Y minimum', { exact: true }).fill('32')
  await page.getByLabel('Y maximum', { exact: true }).fill('36')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => {
    const pixels = element.getContext('2d')!.getImageData(0, 0, element.width, element.height).data
    let inside = 0
    let outside = 0
    for (let y = 0; y < element.height; y += 1) for (let x = 0; x < element.width; x += 1) {
      const index = (y * element.width + x) * 4
      if (pixels[index] < 245 || pixels[index + 1] > 12 || pixels[index + 2] < 245) continue
      if (x >= 120 && x < 1420 && y >= 135 && y < 780) inside += 1
      else outside += 1
    }
    return { hasCulvert: inside > 30, outside }
  })).toEqual({ hasCulvert: true, outside: 0 })
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await dragChartLegend(page, canvas)
  const preview = await placeChartLabelAndArrow(page, canvas, 'Second station only')
  await verifyMarkupKeyboardFocus(page, canvas, 0.30, 0.20, 2)
  await page.getByRole('tab', { name: '1+00', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^Placed/ })).toHaveText(/0/)
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await expect(subtitle).toHaveValue('Station 1+00')
  await expect(page.getByRole('combobox', { name: 'Legend position', exact: true })).toHaveValue('top-right')
  await page.getByRole('tab', { name: 'Structures', exact: true }).click()
  await expect(page.getByLabel('Culvert at selected station')).toHaveValue('')
  await page.getByRole('tab', { name: '2+00', exact: true }).click()
  await expect(stroke).toHaveValue('12.375')
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect(page.getByRole('tab', { name: '2+00', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect.poll(() => chartImage(canvas)).toBe(preview)
  await page.getByRole('tab', { name: 'Layout', exact: true }).click()
  await expect(subtitle).toHaveValue('Station 2+00 · Downstream Tie-in')
  await expect(page.getByLabel('Ground fill opacity (%)', { exact: true })).toHaveValue('82.125')
  await expect(page.getByLabel('Water fill opacity (%)', { exact: true })).toHaveValue('100')
  await expect(legendSize).toHaveValue('36.5')
  await expect(legendWeight).toHaveValue('700')
  await expect(page.getByRole('combobox', { name: 'Legend position', exact: true })).toHaveValue('custom')
  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, preview, 'Download PNG')
  await page.getByText('Choose stations for Word (2 of 2)', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Station 1+00', exact: true }).uncheck()
  const selectedWord = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download selected stations Word (1)' }).click()
  const stationReport = await JSZip.loadAsync(await readFile((await (await selectedWord).path())!))
  const stationImages = stationReport.file(/^word\/media\/.*\.png$/)
  expect(stationImages).toHaveLength(1)
  expect(pngDigest(await stationImages[0].async('nodebuffer'))).toBe(chartPngDigest(preview))
})

test('shapefile callout keyboard editing and map layout survive velocity and scenario changes and reopen', async ({ page }) => {
  const projectName = 'Shared map callouts'
  await chooseTestProjectFolders(page, projectName)
  await page.route(/^https:/, (route) => route.abort())
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page, 'plan-view-hydraulic-results')
  await expect(page.getByRole('tab', { name: 'Single Figure', exact: true })).toHaveAttribute('aria-selected', 'true')
  await h5Ready
  const sources = await Promise.all(COMPARISON_H5.map(async (name) => {
    const source = await readFile(h5Fixture(name))
    if (name.includes('Geometry')) return [name, source.toString('base64')] as const
    const condition = name.split('-')[0]
    const path = `/${name}`
    FS.writeFile(path, source)
    const h5 = new H5File(path, 'a')
    const run = h5.get(`Datasets/${condition} 100YR`)
    run.create_group('Velocity_Mag_ft_p_s')
    h5.get(`Datasets/${condition} 100YR/Velocity_Mag_ft_p_s`).create_dataset({
      name: 'Values', data: new Float32Array([1, 2, 3, condition === 'Proposed' ? 6 : 4]), shape: [1, 4], dtype: '<f4',
    })
    const datasets = h5.get('Datasets')
    datasets.create_group(`${condition} 500YR`)
    h5.get(`Datasets/${condition} 500YR`).create_group('Velocity_Mag_ft_p_s')
    h5.get(`Datasets/${condition} 500YR/Velocity_Mag_ft_p_s`).create_dataset({
      name: 'Values', data: new Float32Array([1, 2, 3, 8]), shape: [1, 4], dtype: '<f4',
    })
    h5.close()
    const bytes = FS.readFile(path)
    FS.unlink(path)
    return [name, Buffer.from(bytes).toString('base64')] as const
  }))
  const overlayName = 'Synthetic-Centerline.zip'
  const files = [...sources, [overlayName, (await readFile(shapefileFixture(overlayName))).toString('base64')] as const]
  const transfer = await page.evaluateHandle((entries) => {
    const data = new DataTransfer()
    for (const [name, bytes] of entries) data.items.add(new File([Uint8Array.fromBase64(bytes)], name))
    return data
  }, files)
  const setup = page.getByRole('region', { name: 'Plan-View setup' })
  await setup.dispatchEvent('dragover', { dataTransfer: transfer })
  await setup.dispatchEvent('drop', { dataTransfer: transfer })
  await page.getByLabel('Map content', { exact: true }).selectOption({ label: 'Topography' })
  await page.getByRole('button', { name: 'Generate figure', exact: true }).click()
  const canvas = page.getByLabel('Generated plan-view hydraulic result figure')
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await page.locator('label.range-field').filter({ hasText: 'Aerial opacity' }).locator('input').fill('0')
  await page.locator('label.range-field').filter({ hasText: 'Zoom' }).locator('input').fill('1.25')
  await page.getByRole('tab', { name: /^Layers/ }).click()
  await page.getByLabel(/callout label field/).selectOption('NAME')
  await page.getByRole('button', { name: /Add callouts to Synthetic-Centerline/ }).click()
  const placed = page.getByRole('tab', { name: /^Placed/ })
  await expect(placed).toHaveText(/1/)
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Map canvas is unavailable')
  const leader = { x: box.width * (0.5 - 32 / 1650), y: box.height * (0.5 - 17 / 1275) }
  await canvas.click({ position: leader })
  const text = page.getByRole('textbox', { name: 'Text', exact: true })
  await expect(text).toHaveValue('Centerline')
  await text.press('Home')
  await text.press('Delete')
  await expect(text).toHaveValue('enterline')
  await expect(placed).toHaveText(/1/)
  await canvas.click({ position: leader })
  await page.keyboard.press('Delete')
  await expect(placed).toHaveText(/0/)
  await page.getByRole('button', { name: 'Canvas: undo', exact: true }).click()
  await expect(placed).toHaveText(/1/)
  const countCallout = () => canvas.evaluate((element: HTMLCanvasElement) => {
    const { data } = element.getContext('2d')!.getImageData(0, 0, element.width, element.height)
    const indices: number[] = []
    for (let index = 0; index < data.length; index += 4) {
      if (data[index] === 180 && data[index + 1] === 35 && data[index + 2] === 24) indices.push(index)
    }
    return indices
  })
  await canvas.click({ position: { x: box.width * 0.15, y: box.height * 0.12 } })
  const anchorPixels = await countCallout()
  expect(anchorPixels.length).toBeGreaterThan(20)
  await profileStep(page, 'Inputs').click()
  await page.getByLabel('Map content', { exact: true }).selectOption({ label: 'Velocity (ft/s)' })
  await profileStep(page, 'Figure').click()
  await expect.poll(countCallout).toEqual(anchorPixels)
  await profileStep(page, 'Inputs').click()
  await page.getByRole('combobox', { name: 'Existing run', exact: true }).selectOption({ label: 'Existing 500YR' })
  await profileStep(page, 'Figure').click()
  await expect.poll(countCallout).toEqual(anchorPixels)
  await profileStep(page, 'Inputs').click()
  await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption({ label: 'Proposed' })
  await profileStep(page, 'Figure').click()
  await expect.poll(countCallout).toEqual(anchorPixels)
  const preview = await chartImage(canvas)
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect.poll(() => chartImage(canvas)).toBe(preview)
  await expect(page.getByLabel(`${projectName}: Saved`)).toBeVisible()
  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, preview, 'Download map PNG')
  await addCurrentFigure(page)
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  const rail = savedFigures(page)
  await rail.getByRole('button', { name: /^Options for / }).click()
  await rail.getByRole('button', { name: 'Copy saved markup' }).click()
  await rail.locator('.saved-figure-thumbnail').click()
  await expect.poll(countCallout).toEqual(anchorPixels)
  await rail.getByRole('button', { name: 'Paste markup (1)' }).click()
  await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('2')
  await page.getByRole('button', { name: 'Canvas: undo' }).click()
  await expect.poll(countCallout).toEqual(anchorPixels)
  await page.getByLabel('Workspace', { exact: true }).selectOption('hydraulic-profiles-sections')
  await addCrossSectionSources(page)
  await confirmCrossSectionSources(page)
  await profileStep(page, 'Export').click()
  await addCurrentFigure(page)
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  await expect(savedFigures(page).locator('img')).toHaveCount(1)
  await openSavedFiguresWord(page)
  const word = wordDialog(page)
  const combine = word.getByRole('checkbox', { name: 'Combine workspaces in one report' })
  await expect(combine).not.toBeChecked()
  await expect(word.getByRole('checkbox', { name: /Hydraulic Cross Section/ })).toBeVisible()
  await expect(word.getByRole('checkbox', { name: /Proposed.*Velocity/ })).toHaveCount(0)
  await combine.check()
  await expect(word.getByRole('checkbox', { name: /Proposed.*Velocity/ })).toBeVisible()
  await word.getByRole('checkbox', { name: /Hydraulic Cross Section/ }).uncheck()
  const combined = page.waitForEvent('download')
  await word.getByRole('button', { name: 'Export Word (1)', exact: true }).click()
  const report = await JSZip.loadAsync(await readFile((await (await combined).path())!))
  const images = report.file(/^word\/media\/.*\.png$/)
  expect(images).toHaveLength(1)
  expect(pngDigest(await images[0].async('nodebuffer'))).toBe(chartPngDigest(preview))
})

test('profile inputs allow a doubtful ground match and the station-order curve can be changed on the canvas', async ({ page }) => {
  const projectName = 'Cross sections with uncertain ground'
  await chooseTestProjectFolders(page, projectName)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await openHydraulicProfiles(page)
  await page.getByRole('button', { name: 'Existing Conditions', exact: true }).click()
  const next = page.getByRole('button', { name: 'Next · Open figure', exact: true })
  await addCrossSectionSources(page, 'Reach\tStation\tMin\nSite\t100\t25', SHUFFLED_GROUND_PROFILE_VALUES)

  const profileCanvas = page.getByLabel('Generated SMS hydraulic profile')
  await expect(profileCanvas).toHaveCount(0)

  await expect(next).toBeEnabled()
  await next.click()
  await expect(profileCanvas).toHaveClass(/is-visible/)
  const lines = page.getByRole('tab', { name: 'Lines', exact: true })
  await lines.click()
  const stationCurve = page.getByRole('combobox', { name: 'Station-order curve', exact: true })
  await expect(stationCurve.getByRole('option', { name: 'Automatic (Dataset 1)', exact: true })).toHaveCount(1)
  await stationCurve.selectOption('1')
  await expect(profileCanvas).toHaveClass(/is-visible/)
  await expect(page.getByLabel('Series 1 legend name', { exact: true })).toHaveValue('Existing Ground')
  await expect(page.getByLabel('Series 2 legend name', { exact: true })).toHaveValue('2-year')
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect(profileCanvas).toHaveClass(/is-visible/)
  await lines.click()
  await expect(stationCurve).toHaveValue('1')
})

test('profile inputs open a partial set on the canvas and keep a station assigned there after reopen', async ({ page }) => {
  const projectName = 'Four curves and six stations'
  await chooseTestProjectFolders(page, projectName)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page, 'hydraulic-profiles-sections')
  await expect(profileStep(page, 'Inputs')).toHaveAttribute('aria-current', 'step')
  const summary = ['Reach\tStation\tMin', ...[100, 200, 300, 400, 500, 600].map((station) => `Site\t${station}\t25`)].join('\n')
  await addCrossSectionSources(page, summary, SHUFFLED_GROUND_PROFILE_VALUES)
  await expect(page.getByText('6 Summary Table stations read')).toBeVisible()
  await expect(page.getByText('Ready to preview the curves together.')).toBeVisible()
  await confirmCrossSectionSources(page)
  const canvas = page.getByLabel('Generated SMS hydraulic profile')
  await expect(canvas).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Series \d+ legend name/ })).toHaveCount(4)
  const station = page.getByRole('combobox', { name: 'Station for this section' })
  await expect(station).toHaveValue('auto')
  await expect(station.getByRole('option', { name: 'Automatic (section number)' })).toHaveCount(1)
  await page.getByText('Dataset roles and grouping', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Dataset 2 role', exact: true }).selectOption('ground')
  await placeChartLabelAndArrow(page, canvas, 'Profile curve checked on the canvas')
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await station.selectOption('300')
  await expect(canvas).toBeVisible()
  await expect(page.getByRole('button', { name: 'Canvas: layers', exact: true })).toHaveText(/Layers\s*2/)
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect(canvas).toBeVisible()
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await expect(station).toHaveValue('300')
  await expect(page.getByRole('button', { name: 'Canvas: layers', exact: true })).toHaveText(/Layers\s*2/)
})

test('profile values with repeated curve labels guide the expected Summary Table row count before the table is loaded', async ({ page }) => {
  await page.goto('.')
  await continueWithoutProject(page, 'hydraulic-profiles-sections')
  const profileValues = page.getByLabel('SMS Profile Values', { exact: true })
  const summaryTable = page.getByLabel('SMS Summary Table', { exact: true })
  await expect(summaryTable).toHaveAccessibleDescription(/Reach, Station, and Z-min.*one station row per cross-section arc/)
  await profileValues.fill([
    'Distance\tValue (Ground)\tDistance\tValue (WSE)\tDistance\tValue (Ground)\tDistance\tValue (WSE)',
    '0\t26\t0\t29\t0\t36\t0\t39',
    '10\t25\t10\t29\t10\t35\t10\t39',
    '20\t26\t20\t29\t20\t36\t20\t39',
  ].join('\n'))
  await expect(page.getByText('4 Distance / Value pairs read')).toBeVisible()
  await expect(page.getByText('2 cross sections recognized')).toBeVisible()
  await expect(summaryTable).toHaveAccessibleDescription(/label all 2 cross sections.*paste 2 station rows/)
  await summaryTable.fill(TWO_SECTION_PROFILE_SUMMARY.split('\n').slice(0, 2).join('\n'))
  await expect(summaryTable).toHaveAccessibleDescription(/paste 2 station rows/)
  await summaryTable.fill(TWO_SECTION_PROFILE_SUMMARY)
  await expect(summaryTable).toHaveAccessibleDescription(/station row count matches the 2 cross sections/)
  await confirmCrossSectionSources(page)
  await expect(page.getByRole('tab', { name: '1+00' })).toBeVisible()
  await expect(page.getByRole('tab', { name: '2+00' })).toBeVisible()
  await profileStep(page, 'Inputs').click()
  await profileValues.fill((await profileValues.inputValue()).replace(/Value \((?:Ground|WSE)\)/g, 'Value'))
  await expect(page.getByText('Ready to preview the curves together.')).toBeVisible()
  await expect(summaryTable).toHaveAccessibleDescription(/If the export covers all 2 listed stations, set Curves per section to 2/)
})

test('profile generation uses explicit SMS names in column order without a review screen', async ({ page }) => {
  await page.goto('.')
  await openHydraulicProfiles(page)
  const names = ['Proposed Ground', '2-year', '100-year', '2080 100-year', '500-year']
  const values = [names.flatMap((name) => ['Distance', `Value (${name})`]).join('\t'), ...PROFILE_VALUES.split('\n').slice(1)].join('\n')
  await addCrossSectionSources(page, PROFILE_SUMMARY, values)
  await confirmCrossSectionSources(page)
  await expect(profileStep(page, 'Review')).toHaveCount(0)
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await expect(page.getByLabel('Series 4 legend name', { exact: true })).toHaveValue('2080 100-year')
})

test('synthetic SMS files upload and render a nonblank figure', async ({
  page,
}) => {
  const projectName = 'Marked WSE source'
  await chooseTestProjectFolders(page, projectName)
  await stubAerialTiles(page)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)

  await uploadComparisonFiles(page, 'Proposed-Datasets.h5')
  await expect(page.getByText('Add the matching geometry H5.')).toBeVisible()
  await expect(profileStep(page, 'Review')).toBeDisabled()
  await uploadComparisonFiles(page, 'Proposed-Geometry.h5', 'Existing-Datasets.h5', 'Existing-Geometry.h5')
  await expect(page.getByLabel('EX scenario name')).toBeVisible()
  await expect(page.getByLabel('PR scenario name')).toBeVisible()
  await page.getByRole('button', { name: 'Review comparison', exact: true }).click()
  await expect(page.getByLabel('Baseline scenario')).toHaveValue('EX')
  await expect(page.getByLabel('Comparison scenario')).toHaveValue('PR')
  await expect(page.getByLabel('Comparison scenario').locator('option[value="EX"]')).toHaveAttribute('disabled', '')
  await expect(profileStep(page, 'Figure')).toBeDisabled()
  const swap = page.getByRole('button', { name: 'Swap Baseline and Comparison' })
  await swap.click()
  await expect(page.getByLabel('Baseline scenario')).toHaveValue('PR')
  await expect(page.getByLabel('Comparison scenario')).toHaveValue('EX')
  await swap.click()
  await page.getByRole('button', { name: 'Confirm comparison & open figure' }).click()
  const canvas = page.getByLabel('Generated WSE difference figure')
  await expect(canvas).toHaveClass(/is-visible/)

  await page.getByRole('tab', { name: 'Layers', exact: true }).click()
  const wseCenterlineArchive = await readFile(
    shapefileFixture('Synthetic-Centerline.zip'),
  )
  await page
    .getByTestId('overlay-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([
      {
        name: 'Synthetic-Centerline.zip',
        mimeType: 'application/zip',
        buffer: wseCenterlineArchive,
      },
      {
        name: 'Synthetic-Tributary.zip',
        mimeType: 'application/zip',
        buffer: wseCenterlineArchive,
      },
    ])
  await page.getByRole('tab', { name: 'Stationing', exact: true }).click()
  const stationingSources = page.getByRole('group', {
    name: 'Centerlines on figure',
  })
  const centerlines = await stationingSources.getByRole('checkbox').all()
  expect(centerlines).toHaveLength(2)
  for (const centerline of centerlines) await centerline.check()
  await expect(page.getByLabel('Edit stationing for')).toBeEnabled()

  await page.getByRole('tab', { name: 'View', exact: true }).click()
  const beforeOpacityChange = await canvas.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )
  await page
    .locator('label.range-field')
    .filter({ hasText: 'Aerial opacity' })
    .locator('input')
    .fill('0.35')
  await expect(canvas).toHaveClass(/is-visible/)
  await expect.poll(() => canvas.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )).not.toBe(beforeOpacityChange)
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const map = element as HTMLCanvasElement
        const context = map.getContext('2d')
        if (!context || map.width === 0 || map.height === 0) return 0
        const pixels = context.getImageData(
          0,
          0,
          map.width,
          map.height,
        ).data
        let colored = 0
        for (let index = 0; index < pixels.length; index += 128) {
          const red = pixels[index]
          const green = pixels[index + 1]
          const blue = pixels[index + 2]
          if (
            Math.max(red, green, blue) -
              Math.min(red, green, blue) >
            20
          ) {
            colored += 1
          }
        }
        return colored
      }),
    )
    .toBeGreaterThan(100)

  await page.getByRole('tab', { name: 'Stationing', exact: true }).click()
  await page.getByText('Show on figure', { exact: true }).click()
  const stationLabel = page.getByRole('combobox', { name: /^Station label/ })
  await stationLabel.selectOption({ index: 1 })
  await expect(page.getByText('Show leader', { exact: true })).toBeVisible()
  await clickGridOutsideFigure(page, canvas)
  await expect(stationLabel).toHaveValue('')

  await page.getByRole('tab', { name: 'Callouts', exact: true }).click()
  await page.getByRole('button', { name: 'Leader callout', exact: true }).click()
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  if (!box) return
  const anchor = {
    x: box.x + box.width * 0.42,
    y: box.y + box.height * 0.55,
  }
  const label = {
    x: box.x + box.width * 0.62,
    y: box.y + box.height * 0.38,
  }
  await page.mouse.click(anchor.x, anchor.y)
  await page.mouse.click(label.x, label.y)
  await expect(page.getByText('Leader 1', { exact: true })).toBeVisible()
  const selectedCallout = page.getByRole('button', { name: 'Canvas: delete annotation' })
  await expect(selectedCallout).toBeVisible()
  await clickGridOutsideFigure(page, canvas)
  await expect(selectedCallout).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('1')

  await page.mouse.move(label.x, label.y)
  await page.mouse.down()
  await page.mouse.move(label.x + 45, label.y + 30, { steps: 3 })
  await page.mouse.up()
  await expect(
    page.getByRole('button', { name: 'Undo move leader annotation' }),
  ).toBeEnabled()

  await page.getByRole('tab', { name: 'Style', exact: true }).click()
  const leaderToggle = page.getByRole('checkbox', { name: 'Leader line' })
  await expect(leaderToggle).toBeChecked()
  await page.getByText('Leader line', { exact: true }).click()
  await expect(leaderToggle).not.toBeChecked()

  await page.getByRole('tab', { name: 'Position', exact: true }).click()
  const lockToggle = page.getByRole('checkbox', { name: 'Lock position' })
  const resetPosition = page.getByRole('button', { name: 'Reset position' })
  await page.getByText('Lock position', { exact: true }).click()
  await expect(resetPosition).toBeDisabled()
  await page.getByText('Lock position', { exact: true }).click()
  await expect(lockToggle).not.toBeChecked()
  await resetPosition.click()
  await verifyMarkupKeyboardFocus(page, canvas, 0.62, 0.38, 1)
  await clickGridOutsideFigure(page, canvas)
  await expect(page.getByText('Processing figure', { exact: true })).toHaveCount(0)
  const unstyled = await chartImage(canvas)
  await openMapElement(page, 'Difference legend')
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(chartPngDigest(unstyled))
  await clickGridOutsideFigure(page, canvas)
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(chartPngDigest(unstyled))
  await expect(page.getByRole('tab', { name: 'Elements', exact: true })).toHaveAttribute('aria-selected', 'true')
  await canvas.focus()
  await page.keyboard.press('Delete')
  await expect(page.getByRole('checkbox', { name: 'Show on figure', exact: true })).toBeChecked()
  await setFigureTextStyle(page, 'Legend', '41.5')
  await openMapElement(page, 'Title')
  await setFigureTextStyle(page, 'Title', '38')
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await expect.poll(() => chartImage(canvas)).not.toBe(unstyled)
  const styled = await chartImage(canvas)
  const aerialPixel = () => canvas.evaluate((element: HTMLCanvasElement) =>
    [...element.getContext('2d')!.getImageData(5, 5, 1, 1).data],
  )
  const background = await aerialPixel()
  expect(background).not.toEqual([220, 228, 236, 255])
  const openSymbology = () => page.getByRole('tab', { name: 'Symbology', exact: true }).click()
  await openSymbology()
  await chooseNoMapFill(page)
  await expect(page.getByLabel('Class boundary outlines')).toBeChecked()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(chartPngDigest(styled))
  const unfilled = await chartImage(canvas)
  expect(await aerialPixel()).toEqual(background)
  await page.getByRole('tab', { name: 'Elements', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Difference legend', exact: true })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Wet/dry key', exact: true })).toHaveCount(0)
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect(canvas).toBeVisible()
  await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('1')
  await expect(page.getByLabel(`${projectName}: Saved`)).toBeVisible()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(chartPngDigest(unfilled))
  await openSymbology()
  await expect(page.locator('.color-ramp-trigger')).toHaveText('None')
  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, unfilled, 'Download map PNG')
  await openSymbology()
  await page.getByRole('button', { name: 'Reset color ramp to WSE Difference', exact: true }).click()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(chartPngDigest(styled))
  await openMapElement(page, 'Difference legend')
  await expect(page.getByRole('combobox', { name: 'Legend font', exact: true })).toHaveValue('Georgia')

  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, styled, 'Download map PNG')
  await addCurrentFigure(page)
  await expect(savedFiguresToggle(page)).toHaveText('Saved figures (1)')
  await savedFigures(page).locator('.saved-figure-thumbnail').click()
  await expect(canvas).toBeVisible()
  await profileStep(page, 'Export').click()
  await expect(savedFigures(page)
    .getByRole('button', { name: 'Update saved figure' })).toBeEnabled()
})

test('loaded scenarios carry into the cross-section map-to-chart workflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)

  await page
    .getByTestId('h5-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([
      h5Fixture('Existing-Geometry.h5'),
      h5Fixture('Existing-Datasets.h5'),
      h5Fixture('Proposed-Geometry.h5'),
      h5Fixture('Proposed-Datasets.h5'),
    ])

  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'fra-cross-section-comparison',
  )
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'fra-cross-section-comparison',
  )
  await expect(
    page.getByRole('button', { name: 'Generate cross section', exact: true }),
  ).toHaveCount(0)
  await expect(page.getByLabel('EX scenario name')).toBeVisible()
  await expect(page.getByLabel('PR scenario name')).toBeVisible()

  await expect(profileStep(page, 'Select line')).toBeDisabled()
  await confirmSectionComparison(page)
  await expect(profileStep(page, 'Figure')).toBeDisabled()
  await expect(profileStep(page, 'Export')).toBeDisabled()
  const selectionMap = page.getByLabel('Cross-section selection map')
  await expect(selectionMap).toHaveClass(/is-visible/)
  const mapFit = await selectionMap.evaluate((element) => {
    const canvas = element.getBoundingClientRect()
    const frame = element.parentElement!.getBoundingClientRect()
    return {
      ratio: canvas.width / canvas.height,
      fits:
        canvas.width <= frame.width &&
        canvas.height <= frame.height,
      centerDeltaX: Math.abs(
        canvas.left + canvas.width / 2 - (frame.left + frame.width / 2),
      ),
      centerDeltaY: Math.abs(
        canvas.top + canvas.height / 2 - (frame.top + frame.height / 2),
      ),
    }
  })
  expect(mapFit.fits).toBe(true)
  expect(Math.abs(mapFit.ratio - 1650 / 1275)).toBeLessThan(0.02)
  expect(mapFit.centerDeltaX).toBeLessThan(2)
  expect(mapFit.centerDeltaY).toBeLessThan(2)

  await page.getByRole('tab', { name: 'Section', exact: true }).click()
  await page.getByRole('button', { name: 'Draw manual section' }).click()
  await expect(page.getByText('Choose endpoint A · Esc to cancel.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', { name: 'Draw manual section' }),
  ).toBeVisible()
  await expect(
    page.getByText('Choose endpoint A · Esc to cancel.'),
  ).not.toBeVisible()

  await page.getByRole('button', { name: 'Draw manual section' }).click()
  const box = await selectionMap.boundingBox()
  expect(box).not.toBeNull()
  await selectionMap.click({
    position: { x: box!.width * 0.32, y: box!.height * 0.5 },
  })
  await expect(page.getByText(/Endpoint A set/)).toBeVisible()
  await selectionMap.click({
    position: { x: box!.width * 0.68, y: box!.height * 0.5 },
  })
  await expect(page.getByTestId('selected-section-card')).toBeVisible()
  await page.getByRole('button', { name: 'Draw manual section' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('selected-section-card')).toBeVisible()
  await page.mouse.move(
    box!.x + box!.width * 0.68,
    box!.y + box!.height * 0.5,
  )
  await page.mouse.down()
  await expect(selectionMap).toHaveAttribute(
    'data-cross-section-endpoint-dragging',
    'true',
  )
  await page.mouse.move(
    box!.x + box!.width * 0.78,
    box!.y + box!.height * 0.62,
    { steps: 4 },
  )
  await page.mouse.up()
  await expect(selectionMap).not.toHaveAttribute(
    'data-cross-section-endpoint-dragging',
  )
  await expect(
    page.getByRole('button', { name: 'Reverse A/B' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Flip look arrow' }),
  ).toHaveCount(0)

  await page.getByRole('button', { name: 'Open comparison chart' }).click()
  const chart = page.getByLabel(
    'Generated hydraulic cross-section comparison',
  )
  await expect(chart).toHaveClass(/is-visible/)
  const beforeTitleChange = await chart.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )
  await page.getByRole('tab', { name: 'Display', exact: true }).click()
  await page.getByLabel('Figure title').fill('Live section comparison')
  await expect.poll(() => chart.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )).not.toBe(beforeTitleChange)
  const chartFit = await chart.evaluate((element) => {
    const canvas = element.getBoundingClientRect()
    const frame = element.parentElement!.getBoundingClientRect()
    return {
      ratio: canvas.width / canvas.height,
      fits:
        canvas.width <= frame.width &&
        canvas.height <= frame.height,
      centerDeltaX: Math.abs(
        canvas.left + canvas.width / 2 - (frame.left + frame.width / 2),
      ),
      centerDeltaY: Math.abs(
        canvas.top + canvas.height / 2 - (frame.top + frame.height / 2),
      ),
    }
  })
  expect(chartFit.fits).toBe(true)
  expect(Math.abs(chartFit.ratio - 1500 / 900)).toBeLessThan(0.02)
  expect(chartFit.centerDeltaX).toBeLessThan(2)
  expect(chartFit.centerDeltaY).toBeLessThan(2)
  await expect
    .poll(() =>
      chart.evaluate((element) => {
        const canvas = element as HTMLCanvasElement
        const context = canvas.getContext('2d')
        if (!context || canvas.width === 0 || canvas.height === 0) return 0
        const pixels = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        ).data
        let dark = 0
        for (let index = 0; index < pixels.length; index += 128) {
          if (pixels[index] + pixels[index + 1] + pixels[index + 2] < 450) {
            dark += 1
          }
        }
        return dark
      }),
    )
    .toBeGreaterThan(100)

  await profileStep(page, 'Select line').click()
  await page.getByRole('tab', { name: 'Section', exact: true }).click()
  await page
    .getByRole('button', { name: 'Remove selected section' })
    .click()
  await expect(page.getByTestId('selected-section-card')).not.toBeVisible()
  await expect(profileStep(page, 'Figure')).toBeDisabled()
  await expect(profileStep(page, 'Export')).toBeDisabled()
})

test('Plan-View opens the file chooser from a quiet narrow canvas and reveals inputs after upload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('.')
  await continueWithoutProject(page, 'plan-view-hydraulic-results')
  await page.getByRole('tab', { name: 'Single Figure', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Create a plan-view map' })).toBeVisible()
  const steps = page.getByRole('navigation', { name: 'Figure setup steps' })
  await expect(steps.getByRole('button', { name: 'Review', exact: true })).toBeDisabled()
  await expect(steps.getByRole('button', { name: 'Export', exact: true })).toBeDisabled()
  await expect(page.locator('.left-sidebar, .right-sidebar')).toHaveCount(0)
  const picker = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add SMS files', exact: true }).press('Enter')
  await (await picker).setFiles([h5Fixture('Existing-Geometry.h5')])
  await expect(page.getByRole('tab', { name: 'Models', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByTestId('h5-file-drop')).toBeVisible()
  await page.getByRole('tab', { name: 'Layers', exact: true }).click()
  await page.getByRole('button', { name: 'Close project workflow' }).click()
  await steps.getByRole('button', { name: 'Inputs', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Models', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByTestId('h5-file-drop')).toBeVisible()
  await page.getByRole('button', { name: 'Close project workflow' }).click()
  const bounds = await steps.boundingBox()
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390)
})

test('Plan-View restores local SMS copies and reconnects only the missing input', async ({ page }) => {
  const projectName = 'Saved Plan-View maps'
  const geometryName = 'Existing-Geometry.h5'
  const datasetsName = 'Existing-Datasets.h5'
  await page.addInitScript(({ projectName }) => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: async ({ id }: { id: string }) => {
        const root = await navigator.storage.getDirectory()
        return id.includes('new-project') ? root : root.getDirectoryHandle(projectName)
      },
    })
  }, { projectName })
  await page.route(/^https:/, (route) => route.abort())
  await page.setViewportSize({ width: 1440, height: 920 })
  await page.goto('.')
  await continueWithoutProject(page, null)
  await uploadComparisonFiles(page, datasetsName, geometryName)
  await page.getByRole('tab', { name: 'Batch Figures', exact: true }).click()

  const preview = page.getByRole('combobox', { name: 'Preview figure' })
  const canvas = page.getByLabel('Generated plan-view hydraulic result figure')
  const reconnect = page.getByRole('region', { name: 'SMS files needed' })
  const depth = { label: 'Existing - Existing 100YR - Water Depth' }
  const title = page.getByRole('textbox', { name: 'Figure title' })
  const openTitle = async () => {
    await page.getByRole('tab', { name: 'Elements', exact: true }).click()
    await page.getByRole('tablist', { name: 'Figure elements' })
      .getByRole('tab', { name: 'Title', exact: true }).click()
  }
  const reopen = async () => {
    await page.reload()
    await page.getByRole('dialog', { name: 'Project setup' })
      .getByRole('button', { name: 'Open project', exact: true }).click()
  }

  await preview.selectOption(depth)
  await page.getByRole('button', { name: 'Canvas: Text', exact: true }).click()
  await page.getByLabel('New annotation text').fill('Saved batch callout')
  const canvasBounds = await canvas.boundingBox()
  if (!canvasBounds) throw new Error('The map preview is unavailable.')
  await canvas.click({ position: { x: canvasBounds.width * 0.3, y: canvasBounds.height * 0.3 } })
  await expect(page.getByRole('tab', { name: /^Placed/ })).toContainText('1')
  await openTitle()
  await title.fill('Saved depth map')
  const openSymbology = () => page.getByRole('tab', { name: 'Symbology', exact: true }).click()
  const ramp = page.locator('.color-ramp-trigger')
  await openSymbology()
  await ramp.click()
  await page.getByRole('option', { name: 'None', exact: true }).click()
  await expect(ramp).toHaveText('None')
  await page.getByRole('button', { name: 'Save project', exact: true }).click()
  await page.getByLabel('Project name').fill(projectName)
  await page.getByRole('button', { name: 'Choose location' }).click()
  await expect(page.getByLabel(`${projectName}: Saved`)).toBeVisible()

  await reopen()
  await expect(preview.locator('option')).toHaveCount(5)
  await expect(canvas).toHaveClass(/is-visible/)
  await expect(reconnect).toHaveCount(0)
  await expect(page.getByLabel(`${projectName}: Saved`)).toBeVisible()
  await preview.selectOption(depth)
  await openTitle()
  await expect(title).toHaveValue('Saved depth map')
  await openSymbology()
  await expect(ramp).toHaveText('None')
  await preview.selectOption({ label: 'Existing - Topography' })
  await openSymbology()
  await expect(ramp).toHaveText('Topography')
  await preview.selectOption(depth)
  await openSymbology()
  await expect(ramp).toHaveText('None')

  await page.evaluate(async (projectName) => {
    const root = await navigator.storage.getDirectory()
    const project = await root.getDirectoryHandle(projectName)
    const workspaces = await project.getDirectoryHandle('workspaces')
    const document = await workspaces.getFileHandle('workspace-session.hfg.json')
    const session = JSON.parse(await (await document.getFile()).text())
    const planView = session.drafts.find(({ workspaceId }) => workspaceId === 'plan-view-hydraulic-results')
    if (JSON.parse(planView.source).mode !== 'set') throw new Error('The project did not save the batch workspace mode.')
    const inputs = await project.getDirectoryHandle('inputs')
    const sms = await inputs.getDirectoryHandle('sms')
    await sms.removeEntry(`${session.hydraulicInputs[0].datasetCopyId}.h5`)
  }, projectName)

  await reopen()
  await expect(canvas).toHaveClass(/is-visible/)
  await expect(preview.locator('option')).toHaveCount(3)
  const reconnectButton = reconnect.getByRole('button', { name: 'Reconnect SMS files', exact: true })
  await expect(reconnectButton).toBeVisible()
  await reconnect.getByText('SMS files needed', { exact: true }).click()
  await expect(reconnect.getByText(datasetsName, { exact: true })).toBeVisible()
  await expect(reconnect.getByText(geometryName, { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Generate batch figures', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cancel generation', exact: true })).toHaveCount(0)
  const chooser = page.waitForEvent('filechooser')
  await reconnectButton.click()
  await (await chooser).setFiles(h5Fixture(datasetsName))
  await expect(preview.locator('option')).toHaveCount(5)
  await expect(reconnect).toHaveCount(0)
  await preview.selectOption(depth)
  await openTitle()
  await expect(title).toHaveValue('Saved depth map')
  await expect(page.getByLabel(`${projectName}: Unsaved changes`)).toBeVisible()
  await page.getByRole('button', { name: 'Save project', exact: true }).click()
  await expect(page.getByText('Project folder saved.', { exact: true })).toBeAttached()
  await expect(page.getByLabel(`${projectName}: Saved`)).toBeVisible()

  await reopen()
  await expect(preview.locator('option')).toHaveCount(5)
  await expect(reconnect).toHaveCount(0)
  await page.evaluate(async (projectName) => {
    const root = await navigator.storage.getDirectory()
    const project = await root.getDirectoryHandle(projectName)
    const inputs = await project.getDirectoryHandle('inputs')
    await inputs.removeEntry('sms', { recursive: true })
  }, projectName)
  await reopen()
  await expect(reconnectButton).toBeVisible()
  await expect(reconnect.getByText(geometryName, { exact: true })).toBeVisible()
  await expect(reconnect.getByText(datasetsName, { exact: true })).toBeVisible()
})

test('one SMS scenario renders a fitted plan-view scalar result map', async ({
  page,
}) => {
  const projectName = 'Plan-View figure text'
  await chooseTestProjectFolders(page, projectName)
  await page.route(/^https:/, (route) => route.abort())
  await page.setViewportSize({ width: 1920, height: 912 })
  await page.goto('.')
  await continueWithoutProject(page)
  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'plan-view-hydraulic-results',
  )
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'plan-view-hydraulic-results',
  )
  await page.getByRole('tab', { name: 'Single Figure', exact: true }).click()
  await expect(page.getByTestId('generate-plan-view')).toHaveCount(0)
  await page
    .getByTestId('h5-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([
      h5Fixture('Existing-Geometry.h5'),
      h5Fixture('Existing-Datasets.h5'),
    ])

  await expect(page.getByLabel('EX scenario name')).toBeVisible()
  await expect(page.getByText('Scenario', { exact: true })).toBeVisible()
  await expect(page.getByText('Comparison', { exact: true })).not.toBeVisible()
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue(
    'plan-view-hydraulic-results',
  )
  const steps = page.getByRole('navigation', { name: 'Figure setup steps' })
  await expect(steps.getByRole('button', { name: 'Figure', exact: true })).toBeDisabled()
  await expect(steps.getByRole('button', { name: 'Export', exact: true })).toBeDisabled()
  await profileStep(page, 'Review').click()
  await expect(page.getByText('Final stored timestep', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Confirm source & open figure' }).click()
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await page
    .locator('label.range-field')
    .filter({ hasText: 'Aerial opacity' })
    .locator('input')
    .fill('0')
  const canvas = page.getByLabel(
    'Generated plan-view hydraulic result figure',
  )
  await expect(canvas).toHaveClass(/is-visible/)
  const fit = await canvas.evaluate((element) => {
    const map = element.getBoundingClientRect()
    const frame = element.parentElement!.getBoundingClientRect()
    return {
      fits: map.width <= frame.width && map.height <= frame.height,
      ratio: map.width / map.height,
      centerDeltaX: Math.abs(
        map.left + map.width / 2 - (frame.left + frame.width / 2),
      ),
      centerDeltaY: Math.abs(
        map.top + map.height / 2 - (frame.top + frame.height / 2),
      ),
    }
  })
  expect(fit.fits).toBe(true)
  expect(Math.abs(fit.ratio - 1650 / 1275)).toBeLessThan(0.02)
  expect(fit.centerDeltaX).toBeLessThan(2)
  expect(fit.centerDeltaY).toBeLessThan(2)
  const expectViewportFit = async () => {
    await expect.poll(() => canvas.evaluate((element) => {
      const map = element.getBoundingClientRect()
      const frame = element.parentElement!.getBoundingClientRect()
      return (
          map.left >= frame.left + 15 &&
          map.top >= frame.top + 15 &&
          map.right <= frame.right - 15 &&
          map.bottom <= frame.bottom - 15 &&
          map.right <= window.innerWidth &&
          map.bottom <= window.innerHeight
      )
    })).toBe(true)
    const settled = await canvas.evaluate((element) => {
      const map = element.getBoundingClientRect()
      const frame = element.parentElement!.getBoundingClientRect()
      return {
        ratio: map.width / map.height,
        centerDeltaX: Math.abs(
          map.left + map.width / 2 - (frame.left + frame.width / 2),
        ),
        centerDeltaY: Math.abs(
          map.top + map.height / 2 - (frame.top + frame.height / 2),
        ),
      }
    })
    expect(Math.abs(settled.ratio - 1650 / 1275)).toBeLessThan(0.02)
    expect(settled.centerDeltaX).toBeLessThan(2)
    expect(settled.centerDeltaY).toBeLessThan(2)
  }
  await expectViewportFit()
  await expect(
    page.getByRole('button', { name: 'Collapse project workflow' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Collapse project workflow' }).click()
  await expectViewportFit()
  await page.getByRole('button', { name: 'Expand project workflow' }).click()
  await expectViewportFit()
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const map = element as HTMLCanvasElement
        const context = map.getContext('2d')
        if (!context || map.width === 0 || map.height === 0) return 0
        const pixels = context.getImageData(0, 0, map.width, map.height).data
        let colored = 0
        for (let index = 0; index < pixels.length; index += 128) {
          if (
            Math.max(pixels[index], pixels[index + 1], pixels[index + 2]) -
              Math.min(pixels[index], pixels[index + 1], pixels[index + 2]) >
            20
          ) colored += 1
        }
        return colored
      }),
    )
    .toBeGreaterThan(100)

  await page.getByRole('tab', { name: 'Callouts', exact: true }).click()
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await page.getByLabel('New annotation text').fill('Review crossing')
  await canvas.click({ position: { x: 540, y: 360 } })
  await expect(page.getByRole('tab', { name: /Placed/ })).toContainText('1')
  await expect(page.getByText('Review crossing', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Position', exact: true }).click()
  await expect(page.getByText('Visible', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bring forward' })).toBeDisabled()
  await clearMapSelection(canvas)
  const unstyled = await chartImage(canvas)
  await openMapElement(page, 'Result legend')
  await setFigureTextStyle(page, 'Legend', '39.25')
  await openMapElement(page, 'Title')
  await setFigureTextStyle(page, 'Title', '44')
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await expect.poll(() => chartImage(canvas)).not.toBe(unstyled)
  const styled = await chartImage(canvas)
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect(canvas).toBeVisible()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(chartPngDigest(styled))
  await openMapElement(page, 'Result legend')
  await expect(page.getByRole('spinbutton', { name: 'Legend text size (px)', exact: true })).toHaveValue('39.25')
  await steps.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Export', exact: true })).toHaveAttribute('aria-selected', 'true')
  await verifyDirectFigureDownloads(page, styled, 'Download map PNG')
  await steps.getByRole('button', { name: 'Figure', exact: true }).click()
  await page.getByRole('tab', { name: 'Symbology', exact: true }).click()
  await page.locator('.color-ramp-trigger').click()
  await page.getByRole('option', { name: 'None', exact: true }).click()
  await expect(page.getByLabel('Scalar isolines')).toBeChecked()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(chartPngDigest(styled))
  const unfilled = await chartImage(canvas)
  await page.getByRole('tab', { name: 'Elements', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Result legend', exact: true })).toHaveCount(0)
  await steps.getByRole('button', { name: 'Export', exact: true }).click()
  await verifyDirectFigureDownloads(page, unfilled, 'Download map PNG')
  await steps.getByRole('button', { name: 'Figure', exact: true }).click()
  await page.getByRole('tab', { name: 'Callouts', exact: true }).click()
  await expect(page.getByRole('tab', { name: /Placed/ })).toContainText('1')
  await steps.getByRole('button', { name: 'Inputs', exact: true }).click()
  await expect(page.getByLabel('EX scenario name')).toBeVisible()
  await page.getByLabel('Map content').selectOption('__topography__')
  await expect(steps.getByRole('button', { name: 'Figure', exact: true })).toBeEnabled()
  await expect(steps.getByRole('button', { name: 'Export', exact: true })).toBeEnabled()
})

test('Plan-View loads a zipped centerline and renders station ticks', async ({
  page,
}) => {
  await page.route(/^https:/, (route) => route.abort())
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)
  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'plan-view-hydraulic-results',
  )
  await page.getByRole('tab', { name: 'Single Figure', exact: true }).click()
  await page
    .getByTestId('h5-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([
      h5Fixture('Existing-Geometry.h5'),
      h5Fixture('Existing-Datasets.h5'),
    ])

  await page.getByRole('tab', { name: 'Layers', exact: true }).click()
  const centerlineArchive = await readFile(
    shapefileFixture('Synthetic-Centerline.zip'),
  )
  await page
    .getByTestId('overlay-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([
      {
        name: 'Synthetic-Centerline.zip',
        mimeType: 'application/zip',
        buffer: centerlineArchive,
      },
      {
        name: 'Synthetic-Tributary.zip',
        mimeType: 'application/zip',
        buffer: centerlineArchive,
      },
    ])
  await expect(page.getByText('Synthetic-Centerline', { exact: true }).first())
    .toBeVisible()
  await page.getByText('Show shapefile overlays', { exact: true }).click()

  await page.getByRole('navigation', { name: 'Figure setup steps' }).getByRole('button', { name: 'Review', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm source & open figure' }).click()
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await page.getByRole('slider', { name: 'Aerial opacity', exact: true }).fill('0')
  await page.getByRole('tab', { name: 'Stationing', exact: true }).click()
  const stationingSources = page.getByRole('group', {
    name: 'Centerlines on figure',
  })
  const centerlines = await stationingSources.getByRole('checkbox').all()
  expect(centerlines).toHaveLength(2)
  for (const centerline of centerlines) await centerline.check()
  await expect(page.getByLabel('Edit stationing for')).toBeEnabled()
  const settingsPanel = page.locator('.right-sidebar')
  await settingsPanel.getByText('Show on figure', { exact: true }).click()
  await settingsPanel.locator('input[type="color"]').first().fill('#ff00ff')
  await settingsPanel.getByRole('button', { name: '25 / 100' }).click()
  const canvas = page.getByLabel(
    'Generated plan-view hydraulic result figure',
  )
  await expect(canvas).toHaveClass(/is-visible/)
  await page.getByRole('tab', { name: 'Elements', exact: true }).click()
  let titlePoint = { x: 0, y: 0 }
  await expect.poll(async () => {
    const canvasBox = await canvas.boundingBox()
    const canvasSize = await canvas.evaluate((element) => ({
      height: (element as HTMLCanvasElement).height,
    }))
    expect(canvasBox).toBeTruthy()
    titlePoint = {
      x: canvasBox!.x + canvasBox!.width / 2,
      y: canvasBox!.y + (35 * canvasBox!.height) / canvasSize.height,
    }
    await page.mouse.move(titlePoint.x - 2, titlePoint.y)
    await page.mouse.move(titlePoint.x, titlePoint.y)
    return canvas.getAttribute('data-element-hover')
  }).toBe('title')
  await page.mouse.down()
  await expect(canvas).toHaveAttribute('data-element-dragging', 'true')
  await page.mouse.move(titlePoint.x + 55, titlePoint.y + 30)
  await page.mouse.up()
  const offset = settingsPanel.getByText(/Offset .* px/)
  await expect(offset).not.toContainText('0, 0 px')

  await settingsPanel.getByText('Lock position', { exact: true }).click()
  const lockedOffset = await offset.textContent()
  await expect(
    settingsPanel.getByRole('button', { name: 'Move Title right' }),
  ).toBeDisabled()
  await expect(offset).toHaveText(lockedOffset ?? '')

  const selectedTitle = chartPngDigest(await chartImage(canvas))
  await clickGridOutsideFigure(page, canvas)
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(selectedTitle)
  await expect(page.getByRole('tab', { name: 'Elements', exact: true })).toHaveAttribute('aria-selected', 'true')
  await canvas.focus()
  await page.keyboard.press('Delete')
  await expect(settingsPanel.getByRole('checkbox', { name: 'Show on figure', exact: true })).toBeChecked()

  await page.getByRole('tab', { name: 'Stationing', exact: true }).click()
  const stationLabel = settingsPanel.getByRole('combobox', {
    name: /^Station label/,
  })
  const firstStationId = await stationLabel.locator('option').nth(1).getAttribute('value')
  expect(firstStationId).toBeTruthy()
  const unselectedMap = chartPngDigest(await chartImage(canvas))
  await stationLabel.selectOption(firstStationId!)
  await expect(settingsPanel.getByText('Show leader', { exact: true }))
    .toBeVisible()
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).not.toBe(unselectedMap)
  await clickGridOutsideFigure(page, canvas)
  await expect(stationLabel).toHaveValue('')
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(unselectedMap)
  await stationLabel.selectOption(firstStationId!)
  await settingsPanel.getByRole('button', { name: 'Move label right' }).click()
  await expect(settingsPanel.getByRole('button', { name: 'Reset position' }))
    .toBeVisible()
  await expect.poll(() => canvas.evaluate((element) => {
    const map = element as HTMLCanvasElement
    const context = map.getContext('2d')
    if (!context) return 0
    const pixels = context.getImageData(0, 0, map.width, map.height).data
    let magenta = 0
    for (let index = 0; index < pixels.length; index += 4) {
      if (
        pixels[index] > 220 &&
        pixels[index + 1] < 45 &&
        pixels[index + 2] > 220
      ) magenta += 1
    }
    return magenta
  })).toBeGreaterThan(20)
})

test('Plan-View station range changes the middle stroke and survives reopen and export', async ({ page }) => {
  const projectName = 'Station range stroke'
  await chooseTestProjectFolders(page, projectName)
  await page.route(/^https:/, (route) => route.abort())
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page, 'plan-view-hydraulic-results')
  await page.getByRole('tab', { name: 'Single Figure', exact: true }).click()
  await h5Ready
  // Reproject only this fixture so the station-range exercise uses a real feet-based mesh.
  const projectedPath = '/StationRange-Geometry.h5'
  FS.writeFile(projectedPath, await readFile(h5Fixture('Existing-Geometry.h5')))
  const geometry = new H5File(projectedPath, 'a')
  const mesh = '2DMeshModule/Existing Synthetic Mesh'
  const nodes = geometry.get(`${mesh}/Nodes/NodeLocs`)
  const coords = new Float64Array(nodes.value as Float64Array)
  const projection = '+proj=utm +zone=10 +datum=WGS84 +units=us-ft +no_defs'
  for (let index = 0; index < coords.length; index += 3) {
    const [x, y] = proj4('WGS84', projection, [coords[index], coords[index + 1]])
    coords[index] = x
    coords[index + 1] = y
  }
  nodes.write_slice([[null, null], [null, null]], coords)
  const coordinates = geometry.get(`${mesh}/Coordinates`)
  coordinates.delete_attribute('WKT')
  coordinates.create_attribute('WKT', projection)
  geometry.close()
  const projected = Buffer.from(FS.readFile(projectedPath))
  FS.unlink(projectedPath)
  await page.getByTestId('h5-file-drop').locator('input').setInputFiles([
    { name: 'Existing-Geometry.h5', mimeType: 'application/x-hdf5', buffer: projected },
    { name: 'Existing-Datasets.h5', mimeType: 'application/x-hdf5', buffer: await readFile(h5Fixture('Existing-Datasets.h5')) },
  ])
  const layers = page.getByRole('tab', { name: /^Layers/ })
  await layers.click()
  await page.getByTestId('overlay-file-drop').locator('input').setInputFiles(shapefileFixture('Synthetic-Centerline.zip'))
  await page.getByLabel('Synthetic-Centerline color', { exact: true }).fill('#ff00ff')
  await page.getByLabel('Synthetic-Centerline line width', { exact: true }).fill('2')
  if (!await page.getByLabel('Show shapefile overlays', { exact: true }).isChecked()) {
    await page.getByText('Show shapefile overlays', { exact: true }).click()
  }
  await profileStep(page, 'Review').click()
  await page.getByRole('button', { name: 'Confirm source & open figure' }).click()
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await page.getByRole('slider', { name: 'Aerial opacity', exact: true }).fill('0')
  await page.getByRole('tab', { name: 'Stationing', exact: true }).click()
  await page.getByLabel('Starting station', { exact: false }).fill('1000')
  const canvas = page.getByLabel('Generated plan-view hydraulic result figure')
  const colorsByColumn = () => canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element
    const copy = document.createElement('canvas')
    copy.width = width
    copy.height = height
    const context = copy.getContext('2d', { willReadFrequently: true })!
    context.drawImage(element, 0, 0)
    const pixels = context.getImageData(0, 0, width, height).data
    const columns = new Array<number>(width).fill(0)
    for (let offset = 0; offset < pixels.length; offset += 4) {
      if (pixels[offset] > 240 && pixels[offset + 1] < 18 && pixels[offset + 2] > 240) {
        columns[(offset / 4) % width] += 1
      }
    }
    return columns
  })
  await expect.poll(async () => (await colorsByColumn()).findIndex((count) => count > 0)).toBeGreaterThan(0)
  const before = await colorsByColumn()
  const left = before.findIndex((count) => count > 0)
  const right = before.findLastIndex((count) => count > 0)
  const sectionTotal = (counts: number[], start: number, end: number) => counts
    .slice(Math.round(left + (right - left) * start), Math.round(left + (right - left) * end))
    .reduce((sum, count) => sum + count, 0)
  await layers.click()
  const details = page.getByLabel('Station range override for Synthetic-Centerline', { exact: true })
  await details.click()
  await page.getByLabel('From station', { exact: true }).fill('10+55')
  await page.getByLabel('To station', { exact: true }).fill('10+20.5')
  await page.getByLabel('Range width (px)', { exact: true }).fill('8')
  await page.getByRole('button', { name: 'Apply range', exact: true }).click()
  await expect.poll(async () => sectionTotal(await colorsByColumn(), 0.35, 0.55))
    .toBeGreaterThan(sectionTotal(before, 0.35, 0.55) * 2)
  const after = await colorsByColumn()
  expect(sectionTotal(after, 0.07, 0.17)).toBe(sectionTotal(before, 0.07, 0.17))
  expect(sectionTotal(after, 0.82, 0.92)).toBe(sectionTotal(before, 0.82, 0.92))
  const preview = await chartImage(canvas)
  await saveTestProject(page, projectName)
  await reopenTestProject(page)
  await expect.poll(async () => chartPngDigest(await chartImage(canvas))).toBe(chartPngDigest(preview))
  await profileStep(page, 'Export').click()
  await verifyDirectFigureDownloads(page, preview, 'Download map PNG')
  await layers.click()
  await details.click()
  await expect(page.getByLabel('From station', { exact: true })).toHaveValue('10+20.5')
  await page.getByRole('button', { name: 'Clear range', exact: true }).click()
  await expect.poll(async () => sectionTotal(await colorsByColumn(), 0.35, 0.55))
    .toBe(sectionTotal(before, 0.35, 0.55))
})

test('Plan-View renders topography, mesh, and combined geometry outputs', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)
  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'plan-view-hydraulic-results',
  )
  await page.getByRole('tab', { name: 'Single Figure', exact: true }).click()
  await page
    .getByTestId('h5-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([h5Fixture('Existing-Geometry.h5')])

  const mapContent = page.getByLabel('Map content')
  await expect(mapContent).toContainText('Topography')
  await expect(mapContent).toContainText('Mesh Elements')
  await expect(mapContent).toContainText('Topography + Mesh Elements')
  await expect(page.getByRole('button', { name: 'Reconnect SMS files', exact: true })).toHaveCount(0)

  for (const value of [
    '__topography__',
    '__mesh_elements__',
    '__topography_mesh_elements__',
  ]) {
    await mapContent.selectOption(value)
    await expect(
      page.getByLabel('Generated plan-view hydraulic result figure'),
    ).toHaveClass(/is-visible/)
  }
})

test('Plan-View builds, collects, and quickly exports batch figures', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('.')
  await continueWithoutProject(page)
  await page.getByLabel('Workspace', { exact: true }).selectOption(
    'plan-view-hydraulic-results',
  )
  await page
    .getByTestId('h5-file-drop')
    .locator('input[type="file"]')
    .setInputFiles([
      h5Fixture('Existing-Geometry.h5'),
      h5Fixture('Existing-Datasets.h5'),
    ])
  await page.getByRole('tab', { name: 'Batch Figures', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Batch Figures', exact: true })).toHaveAttribute('aria-selected', 'true')
  const liveCanvas = page.getByLabel('Generated plan-view hydraulic result figure')
  await expect(liveCanvas).toHaveClass(/is-visible/)
  const previewPicker = page.getByRole('combobox', { name: 'Preview figure', exact: true })
  await expect(previewPicker.locator('option')).toHaveCount(5)
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await page
    .locator('label.range-field')
    .filter({ hasText: 'Aerial opacity' })
    .locator('input')
    .fill('0')
  const zoom = page.locator('label.range-field').filter({ hasText: 'Zoom' }).locator('input')
  await zoom.fill('1.5')
  await previewPicker.selectOption({ index: 1 })
  await expect(zoom).toHaveValue('1.5')
  await expect(page.getByRole('button', { name: 'Zoom in', exact: true })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Elements', exact: true }).click()
  await page.getByRole('tablist', { name: 'Figure elements' }).getByRole('tab', { name: 'Title' }).click()
  const title = page.getByRole('textbox', { name: 'Figure title' })
  await title.fill('Result:  map')
  await title.press('Home')
  for (let index = 0; index < 8; index += 1) await title.press('ArrowRight')
  await page.getByRole('button', { name: 'Insert parameter in figure title' }).click()
  await expect(title).toHaveValue('Result: {parameter} map')
  await expect(title).toBeFocused()
  await page.getByRole('button', { name: 'Canvas: Text', exact: true }).click()
  await page.getByLabel('New annotation text').fill('Batch review callout')
  const previewBounds = await liveCanvas.boundingBox()
  if (!previewBounds) throw new Error('Batch preview canvas is unavailable')
  await liveCanvas.click({ position: { x: previewBounds.width * 0.3, y: previewBounds.height * 0.35 } })
  await expect(page.getByRole('tab', { name: /Placed/ })).toContainText('1')
  const selectedCallout = page.getByRole('button', { name: 'Canvas: delete annotation' })
  await expect(selectedCallout).toBeVisible()
  await clickGridOutsideFigure(page, liveCanvas)
  await expect(selectedCallout).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Canvas: layers' })).toContainText('1')
  await previewPicker.selectOption({ index: 2 })
  await page.getByRole('tab', { name: 'Callouts', exact: true }).click()
  await expect(page.getByRole('tab', { name: /Placed/ })).toContainText('1')
  await previewPicker.selectOption({ index: 1 })
  await page.getByRole('tab', { name: 'Callouts', exact: true }).click()
  await expect(page.getByRole('tab', { name: /Placed/ })).toContainText('1')
  await page.getByRole('tab', { name: 'Batch', exact: true }).click()

  const figureSetPanel = page.locator('.right-sidebar')
  await expect(figureSetPanel.getByText('5 figures selected')).toBeVisible()
  await page.getByRole('checkbox', { name: /Water Surface Elevation/ }).check()
  await page.getByRole('checkbox', {
    name: 'Topography geometry output',
    exact: true,
  }).check()
  await expect(figureSetPanel.getByText('5 figures selected')).toBeVisible()
  await page.getByTestId('generate-figure-set').click()

  await expect(page.locator('.figure-set-status.ready')).toHaveCount(5, {
    timeout: 15_000,
  })
  await expect(page.getByText('5 ready · 5 included · 5 total')).toBeVisible()
  const mapThumbnails = page.getByRole('navigation', { name: 'Map thumbnails' })
  await expect(mapThumbnails.locator('img')).toHaveCount(5)
  await mapThumbnails.getByRole('button', { name: 'Collapse map thumbnails' }).click()
  await expect(mapThumbnails.locator('img')).toHaveCount(0)
  await mapThumbnails.getByRole('button', { name: 'Expand map thumbnails' }).click()
  await expect(mapThumbnails.locator('img')).toHaveCount(5)

  const batchFooter = page.locator('.batch-action-footer')
  await expect(batchFooter.getByRole('button', {
    name: 'Add included to Saved figures (5)',
  })).toBeVisible()
  await expect(batchFooter.getByRole('button', {
    name: 'Quick Word Export',
  })).toBeVisible()
  await batchFooter.getByRole('button', {
    name: 'Add included to Saved figures (5)',
  }).click()
  await expect(page.getByRole('button', {
    name: 'Saved figures (5)',
    exact: true,
  })).toBeVisible({ timeout: 15_000 })

  await page.getByRole('button', { name: 'Quick Word Export' }).click()
  await expect(page.getByText('5 pages · one figure per page')).toBeVisible()
  await page.getByRole('spinbutton', { name: 'Start number' }).fill('10')
  await expect(page.getByText(/^Figure 10\./)).toBeVisible()
  await page.getByRole('textbox', { name: 'Caption', exact: true }).fill(
    'Existing-condition water depth.',
  )
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-figure-document').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.docx$/)
  const downloadPath = await download.path()
  if (!downloadPath) throw new Error('Word download did not produce a local file.')
  const bytes = await readFile(downloadPath)
  expect(bytes.subarray(0, 2).toString()).toBe('PK')

  await page.getByRole('tab', { name: 'Batch Figures', exact: true }).click()
  await page.getByRole('tab', { name: 'Previews', exact: true }).click()
  await page.getByRole('button', { name: /Open figure 1:/ }).click()
  await expect(page.getByRole('tab', { name: 'Batch Figures', exact: true })).toHaveAttribute('aria-selected', 'true')
  const reopenedCanvas = page.getByLabel(
    'Generated plan-view hydraulic result figure',
  )
  await expect(reopenedCanvas).toHaveClass(/is-visible/)
  await expect.poll(() => reopenedCanvas.evaluate((node) => (
    (node as HTMLCanvasElement).width
  ))).toBeGreaterThan(300)
  await expect.poll(() => reopenedCanvas.evaluate((node) => {
    const canvas = node as HTMLCanvasElement
    const context = canvas.getContext('2d')
    if (!context || canvas.width <= 0 || canvas.height <= 0) return false
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    const stride = Math.max(4, Math.floor(pixels.length / 2000 / 4) * 4)
    for (let index = 3; index < pixels.length; index += stride) {
      if (pixels[index] > 0) return true
    }
    return false
  })).toBe(true)
})
