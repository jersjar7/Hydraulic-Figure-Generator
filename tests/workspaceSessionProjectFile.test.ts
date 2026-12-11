import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { workspaceSessionFolderAdapter } from '../src/features/project-lifecycle/workspaceSessionFolderAdapter'
import {
  parseWorkspaceSessionProject,
  serializeWorkspaceSessionProject,
  type WorkspaceSessionProjectState,
} from '../src/features/project-lifecycle/workspaceSessionProjectFile'

const session: WorkspaceSessionProjectState = {
  drafts: [{
    workspaceId: 'wse-difference',
    schemaVersion: 14,
    source: '{"title":"Edited WSE"}',
  }],
  reportFigureEditTargets: { 'wse-difference': 'figure-7' },
  hydraulicInputs: [{
    scenarioKey: 'EX',
    scenarioLabel: 'Existing',
    geometryFileName: 'EX-Geo.h5',
    datasetFileName: 'EX-Datasets.h5',
  }],
}

describe('workspace session project files', () => {
  it('ignores draft property order while tracking ordered edits and reconnected copies', () => {
    const fingerprint = (source: string, smsFiles = new Map<string, File>()) =>
      workspaceSessionFolderAdapter.fingerprint({
        project: { ...session, drafts: [{ ...session.drafts[0], source }] },
        smsFiles,
      })
    const saved = '{"annotations":[{"points":[1,2],"id":"label"}]}'
    assert.equal(fingerprint(saved), fingerprint('{"annotations":[{"id":"label","points":[1,2]}]}'))
    assert.notEqual(fingerprint(saved), fingerprint('{"annotations":[{"id":"label","points":[2,1]}]}'))
    assert.notEqual(fingerprint(saved), fingerprint(saved, new Map([['reattached', new File(['copy'], 'test.h5')]])))
  })

  it('round-trips drafts, edit relationships, and local input references', () => {
    assert.deepEqual(
      parseWorkspaceSessionProject(serializeWorkspaceSessionProject(session)),
      session,
    )
    const editing = {
      ...session,
      savedFigureDrafts: { 'figure-6': { ...session.drafts[0], source: '{"title":"Pending figure edits"}' } },
      reportSourceEdit: {
        workspaceId: 'wse-difference',
        figureId: 'figure-7',
        previousDraft: { ...session.drafts[0], source: '{"title":"Working WSE"}' },
      },
    }
    assert.deepEqual(parseWorkspaceSessionProject(serializeWorkspaceSessionProject(editing)), editing)
  })

  it('rejects duplicate drafts and malformed input references', () => {
    const duplicate = JSON.parse(serializeWorkspaceSessionProject(session))
    duplicate.drafts.push(duplicate.drafts[0])
    assert.throws(
      () => parseWorkspaceSessionProject(JSON.stringify(duplicate)),
      /unique workspace IDs/,
    )

    const malformed = JSON.parse(serializeWorkspaceSessionProject(session))
    malformed.hydraulicInputs[0].geometryFileName = 42
    assert.throws(
      () => parseWorkspaceSessionProject(JSON.stringify(malformed)),
      /hydraulic input reference is malformed/,
    )
  })
})
