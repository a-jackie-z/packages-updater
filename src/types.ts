export interface PackageInfo {
  name: string
  version: string
  path: string
  private: boolean
  hasNpmScript: (scriptName: string) => boolean
}

export interface DependencyUpdate {
  name: string
  oldVersion: string
  newVersion: string
}

export interface UpdateResult {
  dependencies: DependencyUpdate[]
  devDependencies: DependencyUpdate[]
}

export interface VersionBumpResult {
  oldVersion: string
  newVersion: string
}

export interface BuildResult {
  success: boolean
  output?: string
  error?: string
}

export interface PublishResult {
  published: boolean
  skipped: boolean
  reason?: string
}

export interface ProcessResult {
  package: string
  success: boolean
  updated: boolean
  dependenciesUpdated?: UpdateResult
  versionBump?: VersionBumpResult
  built?: boolean
  published?: PublishResult
  error?: string
}

export interface ValidatorResult {
  valid: boolean
  errors: string[]
}

export interface ProcessOptions {
  dryRun: boolean
  skipBuild: boolean
  skipPublish: boolean
  bump: 'patch' | 'minor' | 'major'
}

export type BumpType = 'patch' | 'minor' | 'major'
