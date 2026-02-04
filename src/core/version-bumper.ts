import { execa } from 'execa'
import { readPackageJson } from '../utils/package-reader.js'
import { logger } from '../utils/logger.js'
import type { BumpType, VersionBumpResult } from '../types.js'

export async function bumpVersion(
  packagePath: string,
  bumpType: BumpType,
  dryRun: boolean = false
): Promise<VersionBumpResult | null> {
  try {
    const pkg = readPackageJson(packagePath)
    if (!pkg) {
      return null
    }

    const oldVersion = pkg.version

    if (dryRun) {
      // Calculate what the new version would be
      const newVersion = calculateNewVersion(oldVersion, bumpType)
      return { oldVersion, newVersion }
    }

    // Actually bump the version
    await execa('npm', ['version', bumpType, '--no-git-tag-version'], {
      cwd: packagePath,
      stdio: 'pipe'
    })

    // Read the updated version
    const updatedPkg = readPackageJson(packagePath)
    const newVersion = updatedPkg?.version || oldVersion

    return { oldVersion, newVersion }
  } catch (error) {
    logger.error(`Failed to bump version: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}

function calculateNewVersion(version: string, bumpType: BumpType): string {
  const parts = version.split('.')
  const major = parseInt(parts[0] || '0')
  const minor = parseInt(parts[1] || '0')
  const patch = parseInt(parts[2] || '0')

  switch (bumpType) {
    case 'major':
      return `${major + 1}.0.0`
    case 'minor':
      return `${major}.${minor + 1}.0`
    case 'patch':
      return `${major}.${minor}.${patch + 1}`
    default:
      return version
  }
}
