import { describe, expect, it } from 'bun:test'

import { handleRequest } from '../src/handler'

function req(path: string, init?: RequestInit): Request {
  return new Request(`https://ekesti.dev${path}`, init)
}

describe('go-import resolution', () => {
  it('returns go-import and go-source tags for module root', async () => {
    const res = handleRequest(req('/etch?go-get=1'))
    const html = await res.text()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/html')
    expect(html).toContain(
      '<meta name="go-import" content="ekesti.dev/etch git https://github.com/ekesti/etch" />',
    )
    expect(html).toContain(
      '<meta name="go-source" content="ekesti.dev/etch https://github.com/ekesti/etch https://github.com/ekesti/etch/tree/main{/dir} https://github.com/ekesti/etch/blob/main{/dir}/{file}#L{line}" />',
    )
  })

  it('keeps root module prefix on subpackages and major versions', async () => {
    const paths = ['/etch/ui', '/etch/cmd/etch', '/etch/v2/ui']
    const results = await Promise.all(
      paths.map(async (path) => {
        const res = handleRequest(req(`${path}?go-get=1`))
        return { path, status: res.status, html: await res.text() }
      }),
    )
    for (const { path, status, html } of results) {
      expect(status).toBe(200)
      expect(html).toContain('content="ekesti.dev/etch git ')
      expect(html).toContain(`ekesti.dev${path}`)
    }
  })

  it('returns 404 for unknown modules even with go-get=1', () => {
    const res = handleRequest(req('/does-not-exist?go-get=1'))
    expect(res.status).toBe(404)
  })
})

describe('browser and machine routes', () => {
  it('renders package index at root with pinned then alphabetical order', async () => {
    const res = handleRequest(req('/'))
    const html = await res.text()
    expect(res.status).toBe(200)
    expect(html).toContain('Pinned')
    expect(html).not.toContain('pin-divider')
    expect(html).toContain('alias-prefix')
    expect(html).toContain('alias-slash')
    const etchIdx = html.indexOf('href="/etch"')
    const c0Idx = html.indexOf('href="/c0"')
    const limnIdx = html.indexOf('href="/limn"')
    const caesuraIdx = html.indexOf('href="/caesura"')
    const etchEditorIdx = html.indexOf('href="/etch-editor"')
    const etchMarkdownIdx = html.indexOf('href="/etch-markdown"')
    const etchTerminalIdx = html.indexOf('href="/etch-terminal"')
    const etchWebviewIdx = html.indexOf('href="/etch-webview"')
    const scarfIdx = html.indexOf('href="/scarf"')
    const wlxIdx = html.indexOf('href="/wlx"')
    expect(etchIdx).toBeGreaterThan(-1)
    expect(etchIdx).toBeLessThan(c0Idx)
    expect(c0Idx).toBeLessThan(limnIdx)
    expect(limnIdx).toBeLessThan(caesuraIdx)
    expect(caesuraIdx).toBeLessThan(etchEditorIdx)
    expect(etchEditorIdx).toBeLessThan(etchMarkdownIdx)
    expect(etchMarkdownIdx).toBeLessThan(etchTerminalIdx)
    expect(etchTerminalIdx).toBeLessThan(etchWebviewIdx)
    expect(etchWebviewIdx).toBeLessThan(scarfIdx)
    expect(scarfIdx).toBeLessThan(wlxIdx)
  })

  it('renders package detail page with go tool snippet', async () => {
    const res = handleRequest(req('/etch'))
    const html = await res.text()
    expect(res.status).toBe(200)
    expect(html).toContain('go get ekesti.dev/etch')
    expect(html).toContain('go get -tool ekesti.dev/etch/cmd/etch')
    expect(html).toContain('https://etch.ekesti.dev')
    expect(html).toContain('name="go-import"')
    expect(html).toContain('navigator.clipboard.writeText')
    expect(html).not.toContain('{{{')
  })

  it('serves machine-readable registry.json', async () => {
    const res = handleRequest(req('/registry.json'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/json')
    const data = (await res.json()) as {
      domain: string
      packages: Array<{ name: string }>
    }
    expect(data.domain).toBe('ekesti.dev')
    expect(data.packages.map((p) => p.name)).toContain('etch')
  })

  it('returns json for Accept: application/json', async () => {
    const res = handleRequest(
      req('/c0/sub', { headers: { accept: 'application/json' } }),
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { importPath: string }
    expect(data.importPath).toBe('ekesti.dev/c0/sub')
  })

  it('redirects when redirect=1 is requested', () => {
    const res = handleRequest(req('/etch?redirect=1'))
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('https://etch.ekesti.dev/')
  })

  it('escapes unknown subpath input in html', async () => {
    const res = handleRequest(req('/<script>alert(1)</script>'))
    const html = await res.text()
    expect(res.status).toBe(404)
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('%3Cscript%3E')
  })

  it('supports HEAD and rejects POST', async () => {
    const head = handleRequest(req('/etch', { method: 'HEAD' }))
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')

    const post = handleRequest(req('/etch', { method: 'POST' }))
    expect(post.status).toBe(405)
  })

  it('serves favicon.svg and robots.txt', async () => {
    const favicon = handleRequest(req('/favicon.svg'))
    expect(favicon.status).toBe(200)
    const svg = await favicon.text()
    expect(svg).toContain('prefers-color-scheme: dark')
    expect(svg).not.toContain('<rect')
    const robots = handleRequest(req('/robots.txt'))
    expect(robots.status).toBe(200)
    expect(await robots.text()).toContain(
      'Sitemap: https://ekesti.dev/sitemap.xml',
    )
  })

  it('serves canonical, OG, JSON-LD, and private noindex metadata', async () => {
    const indexHtml = await handleRequest(req('/')).text()
    expect(indexHtml).toContain(
      '<link rel="canonical" href="https://ekesti.dev/" />',
    )
    expect(indexHtml).toContain('property="og:title"')
    expect(indexHtml).not.toContain('name="robots" content="noindex"')

    const etchHtml = await handleRequest(req('/etch')).text()
    expect(etchHtml).toContain(
      '<link rel="canonical" href="https://ekesti.dev/etch" />',
    )
    expect(etchHtml).toContain('application/ld+json')
    expect(etchHtml).toContain('SoftwareSourceCode')
    expect(etchHtml).not.toContain('name="robots" content="noindex"')
    expect(etchHtml).not.toContain('{{{')

    const caesuraHtml = await handleRequest(req('/caesura')).text()
    expect(caesuraHtml).toContain('name="robots" content="noindex"')

    const c0Html = await handleRequest(req('/c0')).text()
    expect(c0Html).not.toContain('name="robots" content="noindex"')

    const notFoundHtml = await handleRequest(req('/missing')).text()
    expect(notFoundHtml).toContain('name="robots" content="noindex"')
    expect(notFoundHtml).not.toContain('rel="canonical"')
  })

  it('serves sitemap.xml (public only) and llms.txt', async () => {
    const sitemap = handleRequest(req('/sitemap.xml'))
    expect(sitemap.status).toBe(200)
    expect(sitemap.headers.get('content-type')).toContain('application/xml')
    const xml = await sitemap.text()
    expect(xml).toContain('<loc>https://ekesti.dev/</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/c0</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/limn</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/etch-editor</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/etch-markdown</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/etch-terminal</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/etch-webview</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/scarf</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/wlx</loc>')
    expect(xml).toContain('<loc>https://ekesti.dev/etch</loc>')
    expect(xml).not.toContain('<loc>https://ekesti.dev/caesura</loc>')

    const llms = handleRequest(req('/llms.txt'))
    expect(llms.status).toBe(200)
    const text = await llms.text()
    expect(text).toContain('# ekesti.dev')
    expect(text).toContain('go get ekesti.dev/etch')
    expect(text).toContain('go get -tool ekesti.dev/etch/cmd/etch')
    expect(text).toContain('(private)')
  })
})
