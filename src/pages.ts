import markSvg from './assets/mark.svg' with { type: 'text' }
import {
  type AliasMatch,
  type PackageEntry,
  partitionPackages,
} from './registry'
import { escapeHtml, renderTemplate } from './render'
import { renderSoftwareJsonLd } from './seo'
import goImportTemplate from './templates/go-import.html' with { type: 'text' }
import indexTemplate from './templates/index.html' with { type: 'text' }
import layoutTemplate from './templates/layout.html' with { type: 'text' }
import notFoundTemplate from './templates/not-found.html' with { type: 'text' }
import packageTemplate from './templates/package.html' with { type: 'text' }
import actionLinkTemplate from './templates/partials/action-link.html' with { type: 'text' }
import aliasPathTemplate from './templates/partials/alias-path.html' with { type: 'text' }
import badgeTemplate from './templates/partials/badge.html' with { type: 'text' }
import goMetaTemplate from './templates/partials/go-meta.html' with { type: 'text' }
import metaRowTemplate from './templates/partials/meta-row.html' with { type: 'text' }
import packageRowTemplate from './templates/partials/package-row.html' with { type: 'text' }
import packageSectionTemplate from './templates/partials/package-section.html' with { type: 'text' }
import robotsMetaTemplate from './templates/partials/robots-meta.html' with { type: 'text' }
import snippetTemplate from './templates/partials/snippet.html' with { type: 'text' }
import socialMetaTemplate from './templates/partials/social-meta.html' with { type: 'text' }

import stylesCss from './assets/styles.css' with { type: 'text' }

interface DocumentOptions {
  readonly title: string
  readonly description: string
  readonly domain: string
  readonly body: string
  readonly headExtra?: string
}

function renderDocument(opts: DocumentOptions): string {
  return renderTemplate(layoutTemplate, {
    title: opts.title,
    description: opts.description,
    domain: opts.domain,
    headExtra: opts.headExtra ?? '',
    styles: stylesCss,
    mark: markSvg,
    body: opts.body,
  })
}

function renderGoMetaTags(match: AliasMatch): string {
  const goImport = `${match.importRoot} ${match.pkg.vcs} ${match.pkg.repoUrl}`
  const goSource = [
    match.importRoot,
    match.pkg.repoUrl,
    match.sourceTreeUrl,
    match.sourceFileUrl,
  ].join(' ')
  return renderTemplate(goMetaTemplate, { goImport, goSource })
}

export function renderGoImportPage(match: AliasMatch): string {
  return renderTemplate(goImportTemplate, {
    metaTags: renderGoMetaTags(match),
    importPath: match.importPath,
    browseUrl: match.browseUrl,
  })
}

function ecosystemLabel(eco: PackageEntry['ecosystems'][number]): string {
  if (eco === 'go') return 'Go'
  return eco
}

function renderBadges(pkg: PackageEntry): string {
  const badges = pkg.ecosystems.map((eco) =>
    renderTemplate(badgeTemplate, {
      className: '',
      label: ecosystemLabel(eco),
    }),
  )
  if (pkg.visibility === 'private') {
    badges.push(
      renderTemplate(badgeTemplate, {
        className: 'badge-private',
        label: 'Private',
      }),
    )
  }
  return badges.join('')
}

function renderAction(
  label: string,
  href: string,
  primary = false,
): string {
  const className = primary ? 'btn btn-primary' : 'btn'
  return renderTemplate(actionLinkTemplate, { className, href, label })
}

function renderPackageActions(match: AliasMatch): string {
  const links = [renderAction('View Source', match.browseUrl, true)]
  if (match.pkg.docsUrl !== undefined) {
    links.push(renderAction('Documentation', match.pkg.docsUrl))
  }
  links.push(renderAction('pkg.go.dev', match.pkgGoDevUrl))
  return links.join('')
}

function renderAliasPath(domain: string, path: string): string {
  return renderTemplate(aliasPathTemplate, { domain, path }).trim()
}

function renderSnippets(match: AliasMatch): string {
  const pkgPath = match.subpath
    ? `${match.pkg.name}/${match.subpath}`
    : match.pkg.name
  const items: Array<[string, string]> = [
    [
      `go get ${match.importPath}`,
      `${escapeHtml('go get ')}${renderAliasPath(match.domain, pkgPath)}`,
    ],
  ]
  if (match.pkg.toolPath !== undefined) {
    const toolRel = `${match.pkg.name}/${match.pkg.toolPath}`
    items.push([
      `go get -tool ${match.importRoot}/${match.pkg.toolPath}`,
      `${escapeHtml('go get -tool ')}${renderAliasPath(match.domain, toolRel)}`,
    ])
  }
  return items
    .map(([command, display]) =>
      renderTemplate(snippetTemplate, { command, display }),
    )
    .join('')
}

function renderMetaRows(match: AliasMatch): string {
  const goImportHtml = `${renderAliasPath(match.domain, match.pkg.name)}${escapeHtml(` ${match.pkg.vcs} ${match.pkg.repoUrl}`)}`
  const rows: Array<[string, string]> = [
    ['go-import', goImportHtml],
    ['branch', escapeHtml(match.pkg.branch)],
    ['visibility', escapeHtml(match.pkg.visibility)],
  ]
  if (match.pkg.license !== undefined) {
    rows.push(['license', escapeHtml(match.pkg.license)])
  }
  return rows
    .map(([label, value]) =>
      renderTemplate(metaRowTemplate, { label, value }),
    )
    .join('')
}

function renderSocialMeta(
  domain: string,
  title: string,
  description: string,
  url: string,
): string {
  return renderTemplate(socialMetaTemplate, {
    domain,
    title,
    description,
    url,
  })
}

function renderPackageRows(
  domain: string,
  packages: readonly PackageEntry[],
): string {
  return packages
    .map((pkg) =>
      renderTemplate(packageRowTemplate, {
        aliasPath: renderAliasPath(domain, pkg.name),
        name: pkg.name,
        description: pkg.description,
        badges: renderBadges(pkg),
      }),
    )
    .join('\n')
}

function renderIndexSections(
  domain: string,
  packages: readonly PackageEntry[],
): string {
  const { pinned, other } = partitionPackages(packages)
  const sections: string[] = []
  if (pinned.length > 0) {
    sections.push(
      renderTemplate(packageSectionTemplate, {
        label: 'Pinned',
        rows: renderPackageRows(domain, pinned),
      }),
    )
  }
  if (other.length > 0) {
    const label = pinned.length > 0 ? 'All packages' : 'Packages'
    sections.push(
      renderTemplate(packageSectionTemplate, {
        label,
        rows: renderPackageRows(domain, other),
      }),
    )
  }
  return sections.join('\n<hr class="pin-divider" />\n')
}

export function renderIndexPage(
  domain: string,
  packages: readonly PackageEntry[],
): string {
  const title = `${domain} — Package Index`
  const description = `Canonical import root for Ekesti packages on ${domain}.`
  const body = renderTemplate(indexTemplate, {
    sections: renderIndexSections(domain, packages),
  })
  return renderDocument({
    title,
    description,
    domain,
    headExtra: renderSocialMeta(
      domain,
      title,
      description,
      `https://${domain}/`,
    ),
    body,
  })
}

function renderPackageHeadExtra(match: AliasMatch, title: string): string {
  const parts = [
    renderGoMetaTags(match),
    renderSocialMeta(
      match.domain,
      title,
      match.pkg.description,
      `https://${match.importPath}`,
    ),
    renderSoftwareJsonLd(match),
  ]
  if (match.pkg.visibility === 'private') {
    parts.push(robotsMetaTemplate)
  }
  return parts.join('\n')
}

export function renderPackagePage(match: AliasMatch): string {
  const title = `${match.importPath} — ${match.domain}`
  const pkgPath = match.subpath
    ? `${match.pkg.name}/${match.subpath}`
    : match.pkg.name
  const body = renderTemplate(packageTemplate, {
    aliasPath: renderAliasPath(match.domain, pkgPath),
    description: match.pkg.description,
    actions: renderPackageActions(match),
    snippets: renderSnippets(match),
    metaRows: renderMetaRows(match),
  })
  return renderDocument({
    title,
    description: match.pkg.description,
    domain: match.domain,
    headExtra: renderPackageHeadExtra(match, title),
    body,
  })
}

export function renderNotFoundPage(
  domain: string,
  pathname: string,
): string {
  const rel = pathname.replace(/^\/+/, '')
  const body = renderTemplate(notFoundTemplate, {
    aliasPath: renderAliasPath(domain, rel),
  })
  return renderDocument({
    title: `404 — ${domain}`,
    description: `No package alias registered for ${pathname}.`,
    domain,
    headExtra: robotsMetaTemplate,
    body,
  })
}
