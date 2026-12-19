import faviconSvg from './assets/favicon.svg' with { type: 'text' }
import {
  renderGoImportPage,
  renderIndexPage,
  renderNotFoundPage,
  renderPackagePage,
} from './pages'
import {
  type AliasMatch,
  DEFAULT_DOMAIN,
  PACKAGES,
  buildRegistryPayload,
  resolveAlias,
} from './registry'
import { renderLlmsTxt, renderRobotsTxt, renderSitemapXml } from './seo'

const HTML_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'public, max-age=300',
} as const

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'public, max-age=300',
  'access-control-allow-origin': '*',
} as const

function respond(
  method: string,
  status: number,
  headers: HeadersInit,
  body: string,
): Response {
  const payload = method === 'HEAD' ? null : body
  return new Response(payload, { status, headers })
}

function wantsJson(request: Request): boolean {
  const accept = request.headers.get('accept') ?? ''
  return accept.includes('application/json')
}

function matchJson(match: AliasMatch): string {
  return JSON.stringify(
    {
      importRoot: match.importRoot,
      importPath: match.importPath,
      vcs: match.pkg.vcs,
      repoUrl: match.pkg.repoUrl,
      branch: match.pkg.branch,
      browseUrl: match.browseUrl,
      pkgGoDevUrl: match.pkgGoDevUrl,
      visibility: match.pkg.visibility,
      ...(match.pkg.docsUrl === undefined
        ? {}
        : { docsUrl: match.pkg.docsUrl }),
    },
    null,
    2,
  )
}

function handleStaticRoute(
  method: string,
  pathname: string,
  domain: string,
): Response | undefined {
  if (pathname === '/favicon.svg') {
    return respond(
      method,
      200,
      {
        'content-type': 'image/svg+xml',
        'cache-control': 'public, max-age=86400',
      },
      faviconSvg,
    )
  }
  if (pathname === '/robots.txt') {
    return respond(
      method,
      200,
      { 'content-type': 'text/plain; charset=utf-8' },
      renderRobotsTxt(domain),
    )
  }
  return handleDiscoveryRoute(method, pathname, domain)
}

function handleDiscoveryRoute(
  method: string,
  pathname: string,
  domain: string,
): Response | undefined {
  if (pathname === '/sitemap.xml') {
    return respond(
      method,
      200,
      {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
      renderSitemapXml(domain, PACKAGES),
    )
  }
  if (pathname === '/llms.txt') {
    return respond(
      method,
      200,
      {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
      renderLlmsTxt(domain, PACKAGES),
    )
  }
  return undefined
}

function resolveRedirectTarget(match: AliasMatch): string {
  if (match.subpath) return match.browseUrl
  return match.pkg.docsUrl ?? match.browseUrl
}

function handleAliasMatch(
  request: Request,
  url: URL,
  match: AliasMatch,
): Response {
  if (url.searchParams.get('go-get') === '1') {
    return respond(
      request.method,
      200,
      HTML_HEADERS,
      renderGoImportPage(match),
    )
  }
  if (url.searchParams.get('redirect') === '1') {
    return Response.redirect(resolveRedirectTarget(match), 302)
  }
  if (wantsJson(request)) {
    return respond(request.method, 200, JSON_HEADERS, matchJson(match))
  }
  return respond(
    request.method,
    200,
    HTML_HEADERS,
    renderPackagePage(match),
  )
}

function handleNotFound(
  request: Request,
  domain: string,
  pathname: string,
): Response {
  if (wantsJson(request)) {
    return respond(
      request.method,
      404,
      JSON_HEADERS,
      JSON.stringify({ error: 'unknown package path', path: pathname }),
    )
  }
  return respond(
    request.method,
    404,
    HTML_HEADERS,
    renderNotFoundPage(domain, pathname),
  )
}

function handleRoot(request: Request, domain: string): Response {
  if (wantsJson(request)) {
    return respond(
      request.method,
      200,
      JSON_HEADERS,
      JSON.stringify(buildRegistryPayload(domain), null, 2),
    )
  }
  return respond(
    request.method,
    200,
    HTML_HEADERS,
    renderIndexPage(domain, PACKAGES),
  )
}

function handleGet(request: Request, url: URL, domain: string): Response {
  const staticRes = handleStaticRoute(request.method, url.pathname, domain)
  if (staticRes !== undefined) return staticRes

  if (url.pathname === '/registry.json') {
    return respond(
      request.method,
      200,
      JSON_HEADERS,
      JSON.stringify(buildRegistryPayload(domain), null, 2),
    )
  }
  if (url.pathname === '/') {
    return handleRoot(request, domain)
  }

  const match = resolveAlias(url.pathname, domain)
  if (match === undefined) {
    return handleNotFound(request, domain, url.pathname)
  }
  return handleAliasMatch(request, url, match)
}

export function handleRequest(
  request: Request,
  domain: string = DEFAULT_DOMAIN,
): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { allow: 'GET, HEAD' },
    })
  }
  return handleGet(request, new URL(request.url), domain)
}
