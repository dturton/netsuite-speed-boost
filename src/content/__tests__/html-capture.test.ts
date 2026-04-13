import { describe, it, expect } from 'vitest'
import { capturePageHtml } from '../html-capture'

function createMockDocument(html: string): Document {
  const parser = new DOMParser()
  return parser.parseFromString(html, 'text/html')
}

describe('capturePageHtml', () => {
  it('captures the body content', () => {
    const doc = createMockDocument('<html><body><div id="div__body"><p>Hello</p></div></body></html>')
    const result = capturePageHtml(doc)
    expect(result).not.toBeNull()
    expect(result!.html).toContain('<p>Hello</p>')
  })

  it('strips script tags', () => {
    const doc = createMockDocument(
      '<html><body><div id="div__body"><p>Content</p><script>var x = 1;</script></div></body></html>',
    )
    const result = capturePageHtml(doc)
    expect(result).not.toBeNull()
    expect(result!.html).not.toContain('<script>')
    expect(result!.html).not.toContain('var x')
    expect(result!.html).toContain('Content')
  })

  it('strips onclick and other on* attributes', () => {
    const doc = createMockDocument(
      '<html><body><div id="div__body"><button onclick="doStuff()" onmouseover="hover()">Click</button></div></body></html>',
    )
    const result = capturePageHtml(doc)
    expect(result).not.toBeNull()
    expect(result!.html).not.toContain('onclick')
    expect(result!.html).not.toContain('onmouseover')
    expect(result!.html).toContain('Click')
  })

  it('strips nonce attributes', () => {
    const doc = createMockDocument(
      '<html><body><div id="div__body"><style nonce="abc123">.foo{}</style></div></body></html>',
    )
    const result = capturePageHtml(doc)
    expect(result).not.toBeNull()
    expect(result!.html).not.toContain('nonce')
  })

  it('falls back to body when #div__body is missing', () => {
    const doc = createMockDocument('<html><body><p>Fallback content</p></body></html>')
    const result = capturePageHtml(doc)
    expect(result).not.toBeNull()
    expect(result!.html).toContain('Fallback content')
  })

  it('estimates byte size as html.length * 2', () => {
    const doc = createMockDocument('<html><body><div id="div__body"><p>Test</p></div></body></html>')
    const result = capturePageHtml(doc)
    expect(result).not.toBeNull()
    expect(result!.byteSize).toBe(result!.html.length * 2)
  })
})
