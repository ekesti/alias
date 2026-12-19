import {
  type AliasMatch,
  type PackageEntry,
  partitionPackages,
} from './registry'
import { escapeHtml, renderTemplate } from './render'
import jsonLdTemplate from './templates/partials/json-ld.html' with { type: 'text' }

export function renderRobotsTxt(domain: string): string {
  return `User-agent: *\nAllow: /\nSitemap: https://${domain}/sitemap.xml\n`
}

export function renderSitemapXml(
  domain: string,
  packages: readonly PackageEntry[],
): string {
  const urls = [`https://${domain}/`]
  for (const pkg of packages) {
    if (pkg.visibility === 'public') {
      urls.push(`https://${domain}/${pkg.name}`)
    }
  }
  const entries = urls
    .map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
}

function formatLlmsEntry(domain: string, pkg: PackageEntry): string {
  const root = `${domain}/${pkg.name}`
  const suffix = pkg.visibility === 'private' ? ' (private)' : ''
  const lines = [
    `- **${root}**${suffix}: ${pkg.description}`,
    `  - Install: \`go get ${root}\``,
  ]
  if (pkg.toolPath !== undefined) {
    lines.push(`  - Tool: \`go get -tool ${root}/${pkg.toolPath}\``)
  }
  lines.push(`  - Source: ${pkg.repoUrl}`)
  if (pkg.docsUrl !== undefined) {
    lines.push(`  - Docs: ${pkg.docsUrl}`)
  }
  return lines.join('\n')
}

export function renderLlmsTxt(
  domain: string,
  packages: readonly PackageEntry[],
): string {
  const { pinned, other } = partitionPackages(packages)
  const entries = [...pinned, ...other]
    .map((pkg) => formatLlmsEntry(domain, pkg))
    .join('\n')
  return [
    `# ${domain}`,
    '',
    `Canonical Go vanity import root for Ekesti repositories. Machine-readable catalog: https://${domain}/registry.json`,
    '',
    '## Packages',
    '',
    entries,
    '',
    '## Notes',
    '',
    '- Resolve modules via `?go-get=1` (`go-import` and `go-source` meta tags).',
    '- Private repositories require `GOPRIVATE=<import-path>` and Git credentials.',
    '',
  ].join('\n')
}

export function renderSoftwareJsonLd(match: AliasMatch): string {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    'name': match.importPath,
    'description': match.pkg.description,
    'url': `https://${match.importPath}`,
    'codeRepository': match.pkg.repoUrl,
    'programmingLanguage': 'Go',
    ...(match.pkg.docsUrl === undefined
      ? {}
      : { sameAs: match.pkg.docsUrl }),
    ...(match.pkg.license === undefined
      ? {}
      : { license: match.pkg.license }),
  }
  const safeJson = JSON.stringify(data).replaceAll('</', '<\\/')
  return renderTemplate(jsonLdTemplate, { json: safeJson })
}
