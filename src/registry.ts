import registryData from '../registry.json' with { type: 'json' }

export type VcsKind = 'git'

export type Visibility = 'public' | 'private'

export type Ecosystem = 'go'

export interface PackageEntry {
  readonly name: string
  readonly description: string
  readonly vcs: VcsKind
  readonly repoUrl: string
  readonly branch: string
  readonly ecosystems: readonly Ecosystem[]
  readonly visibility: Visibility
  readonly pinned?: boolean
  readonly docsUrl?: string
  readonly toolPath?: string
  readonly license?: string
}

export interface RegistryConfig {
  readonly domain: string
  readonly packages: readonly PackageEntry[]
}

export interface AliasMatch {
  readonly domain: string
  readonly pkg: PackageEntry
  readonly subpath: string
  readonly importRoot: string
  readonly importPath: string
  readonly sourceTreeUrl: string
  readonly sourceFileUrl: string
  readonly browseUrl: string
  readonly pkgGoDevUrl: string
}

const REGISTRY: RegistryConfig = registryData as RegistryConfig

export const DEFAULT_DOMAIN: string = REGISTRY.domain

export const PACKAGES: readonly PackageEntry[] = REGISTRY.packages

export function partitionPackages(packages: readonly PackageEntry[]): {
  readonly pinned: readonly PackageEntry[]
  readonly other: readonly PackageEntry[]
} {
  const pinned = packages.filter((pkg) => pkg.pinned === true)
  const other = packages
    .filter((pkg) => pkg.pinned !== true)
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
  return { pinned, other }
}

const PACKAGE_BY_NAME = new Map(PACKAGES.map((pkg) => [pkg.name, pkg]))

function splitPath(pathname: string): { root: string; subpath: string } {
  const trimmed = pathname.replace(/^\/+|\/+$/g, '')
  if (trimmed === '') return { root: '', subpath: '' }
  const slash = trimmed.indexOf('/')
  if (slash === -1) return { root: trimmed, subpath: '' }
  return {
    root: trimmed.slice(0, slash),
    subpath: trimmed.slice(slash + 1),
  }
}

export function resolveAlias(
  pathname: string,
  domain: string = DEFAULT_DOMAIN,
): AliasMatch | undefined {
  const { root, subpath } = splitPath(pathname)
  const pkg = PACKAGE_BY_NAME.get(root)
  if (pkg === undefined) return undefined

  const importRoot = `${domain}/${pkg.name}`
  const importPath = subpath ? `${importRoot}/${subpath}` : importRoot
  const base = pkg.repoUrl
  const browseUrl = subpath ? `${base}/tree/${pkg.branch}/${subpath}` : base

  return {
    domain,
    pkg,
    subpath,
    importRoot,
    importPath,
    sourceTreeUrl: `${base}/tree/${pkg.branch}{/dir}`,
    sourceFileUrl: `${base}/blob/${pkg.branch}{/dir}/{file}#L{line}`,
    browseUrl,
    pkgGoDevUrl: `https://pkg.go.dev/${importPath}`,
  }
}

export function buildRegistryPayload(domain: string = DEFAULT_DOMAIN) {
  const { pinned, other } = partitionPackages(PACKAGES)
  return {
    domain,
    packages: [...pinned, ...other].map((pkg) => ({
      name: pkg.name,
      importPath: `${domain}/${pkg.name}`,
      description: pkg.description,
      vcs: pkg.vcs,
      repoUrl: pkg.repoUrl,
      branch: pkg.branch,
      ecosystems: pkg.ecosystems,
      visibility: pkg.visibility,
      ...(pkg.pinned === true ? { pinned: true } : {}),
      ...(pkg.docsUrl === undefined ? {} : { docsUrl: pkg.docsUrl }),
      ...(pkg.toolPath === undefined
        ? {}
        : { toolPath: `${domain}/${pkg.name}/${pkg.toolPath}` }),
      ...(pkg.license === undefined ? {} : { license: pkg.license }),
    })),
  }
}
