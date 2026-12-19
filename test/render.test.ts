import { describe, expect, it } from 'bun:test'

import { escapeHtml, renderTemplate } from '../src/render'

describe('renderTemplate', () => {
  it('escapes interpolated values by default and allows explicit raw slots', () => {
    const out = renderTemplate('<p>{{text}}</p><div>{{{raw}}}</div>', {
      text: '<img src=x onerror="1">',
      raw: '<strong>ok</strong>',
    })
    expect(out).toBe(
      '<p>&lt;img src=x onerror=&quot;1&quot;&gt;</p><div><strong>ok</strong></div>',
    )
    expect(escapeHtml("a'b&c")).toBe('a&#39;b&amp;c')
  })

  it('throws when a template variable is missing', () => {
    expect(() => renderTemplate('{{missing}}', {})).toThrow(
      'Missing template key: missing',
    )
    expect(() => renderTemplate('{{{missing}}}', {})).toThrow(
      'Missing raw template key: missing',
    )
  })
})
