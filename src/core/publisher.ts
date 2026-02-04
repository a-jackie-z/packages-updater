import { execa } from 'execa'
import { readPackageJson } from '../utils/package-reader.js'
import { logger } from '../utils/logger.js'
import type { PublishResult } from '../types.js'

async function checkNpmLogin(): Promise<boolean> {
  try {
    const result = await execa('npm', ['whoami'], {
      stdio: 'pipe',
      reject: false
    })
    return result.exitCode === 0
  } catch (error) {
    return false
  }
}

export async function publishPackage(
  packagePath: string,
  dryRun: boolean = false
): Promise<PublishResult> {
  try {
    const pkg = readPackageJson(packagePath)
    if (!pkg) {
      return {
        published: false,
        skipped: true,
        reason: 'Could not read package.json'
      }
    }

    // Skip private packages
    if (pkg.private) {
      return {
        published: false,
        skipped: true,
        reason: 'Package is private'
      }
    }

    // Check npm login state
    const isLoggedIn = await checkNpmLogin()
    if (!isLoggedIn) {
      return {
        published: false,
        skipped: false,
        reason: 'Not logged in to npm. Run: npm login'
      }
    }

    // Check if version already published
    try {
      const viewResult = await execa('npm', ['view', `${pkg.name}@${pkg.version}`, 'version'], {
        cwd: packagePath,
        stdio: 'pipe',
        reject: false
      })

      if (viewResult.exitCode === 0 && viewResult.stdout.trim() === pkg.version) {
        return {
          published: false,
          skipped: true,
          reason: `Version ${pkg.version} already published`
        }
      }
    } catch (error) {
      // Version doesn't exist, proceed with publish
    }

    if (dryRun) {
      return {
        published: false,
        skipped: false,
        reason: 'Would publish to npm'
      }
    }

    // Publish with interactive stdio for 2FA
    logger.info(`Publishing ${pkg.name}@${pkg.version}...`)
    logger.dim('(2FA code may be required)')
    console.log() // Add spacing

    const publishResult = await execa('npm', ['publish'], {
      cwd: packagePath,
      stdio: 'inherit', // Allow interaction for 2FA
      reject: false
    })

    console.log() // Add spacing after publish

    console.log() // Add spacing after publish

    if (publishResult.exitCode !== 0) {
      return {
        published: false,
        skipped: false,
        reason: 'Publish failed (see output above)'
      }
    }

    return {
      published: true,
      skipped: false,
      reason: `Published ${pkg.name}@${pkg.version}`
    }
  } catch (error) {
    return {
      published: false,
      skipped: false,
      reason: error instanceof Error ? error.message : String(error)
    }
  }
}
