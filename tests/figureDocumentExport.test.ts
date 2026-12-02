import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import JSZip from 'jszip'
import { exportFigureDocument } from '../src/application/documents/exportFigureDocument'
import type { WordDocumentRequest } from '../src/application/ports/wordDocument'
import { createDefaultFigureDocumentSettings } from '../src/core/types'
import { docxWordDocumentPort } from '../src/infrastructure/documents/docxWordDocumentPort'

const onePixelPng = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
))

describe('figure document export', () => {
  it('renders pages sequentially, numbers them, and downloads one document', async () => {
    const calls: string[] = []
    let written: WordDocumentRequest | undefined
    let downloaded: { fileName: string; contents: ArrayBuffer } | undefined
    const settings = {
      ...createDefaultFigureDocumentSettings(),
      startingFigureNumber: 7,
    }

    const result = await exportFigureDocument({
      items: [
        { id: 'a', title: 'Depth', caption: 'Depth result' },
        { id: 'b', title: 'Velocity', caption: 'Velocity result' },
      ],
      settings,
      fileName: 'set.docx',
      render: async (item) => {
        calls.push(item.id)
        return { data: onePixelPng, widthPx: 1, heightPx: 1 }
      },
      writer: {
        create: async (request) => {
          written = request
          return new Uint8Array([80, 75]).buffer
        },
      },
      files: {
        downloadBinary: (download) => { downloaded = download },
      },
    })

    assert.deepEqual(calls, ['a', 'b'])
    assert.equal(result.pageCount, 2)
    assert.deepEqual(written?.pages.map((page) => page.figureNumber), [7, 8])
    assert.equal(downloaded?.fileName, 'set.docx')
    assert.deepEqual(
      new Uint8Array(downloaded?.contents ?? new ArrayBuffer()),
      new Uint8Array([80, 75]),
    )
  })

  it('creates valid Word packages with Letter dimensions in both orientations', async () => {
    const pageSizes = [
      { orientation: 'portrait', width: 12240, height: 15840 },
      { orientation: 'landscape', width: 15840, height: 12240 },
    ] as const
    for (const { orientation, width, height } of pageSizes) {
      const contents = await docxWordDocumentPort.create({
        settings: { ...createDefaultFigureDocumentSettings(), orientation },
        pages: [{
          figureNumber: 1,
          title: 'Water depth',
          caption: 'Modeled water depth.',
          image: { data: onePixelPng, widthPx: 1, heightPx: 1 },
        }],
      })

      const archive = await JSZip.loadAsync(contents)
      const document = await archive.file('word/document.xml')?.async('string')
      assert.ok(document)
      const pageSize = document.match(/<w:pgSz\b[^>]*\/>/)?.[0] ?? ''
      assert.ok(pageSize.includes(`w:w="${width}"`), pageSize)
      assert.ok(pageSize.includes(`w:h="${height}"`), pageSize)
      assert.ok(pageSize.includes(`w:orient="${orientation}"`), pageSize)
    }
  })

  it('does not download when canceled during Word packaging', async () => {
    const request = new AbortController()
    await assert.rejects(exportFigureDocument({
      items: [{ id: 'a', title: 'Depth', caption: 'Depth result' }],
      settings: createDefaultFigureDocumentSettings(),
      fileName: 'set.docx',
      signal: request.signal,
      render: async () => ({ data: onePixelPng, widthPx: 1, heightPx: 1 }),
      writer: { create: async () => { request.abort(); return new ArrayBuffer(0) } },
      files: { downloadBinary: () => assert.fail('Canceled exports must not download.') },
    }), { name: 'AbortError' })
  })
})
