import ora from 'ora'
import { execa } from 'execa'
import { readPackageJson } from '../utils/package-reader.js'
import { logger } from '../utils/logger.js'
import { checkAndUpdateDependencies } from '../core/dependency-updater.js'
import { bumpVersion } from '../core/version-bumper.js'
import { buildPackage } from '../core/builder.js'
import { publishPackage } from '../core/publisher.js'
import type { ProcessOptions, ProcessResult, PackageInfo } from '../types.js'

async function checkIfVersionPublished(pkg: PackageInfo, packagePath: string): Promise<boolean> {
  if (pkg.private) {
    return true // Private packages are considered "published" (we don't publish them)
  }

  try {
    const result = await execa('npm', ['view', `${pkg.name}@${pkg.version}`, 'version'], {
      cwd: packagePath,
      stdio: 'pipe',
      reject: false
    })

    return result.exitCode === 0 && result.stdout.trim() === pkg.version
  } catch (error) {
    return false
  }
}

export async function processPackages(
  paths: string[],
  options: ProcessOptions
): Promise<ProcessResult[]> {
  const results: ProcessResult[] = []

  logger.info(`Processing ${paths.length} package(s)...\n`)

  for (const packagePath of paths) {
    const result = await processSinglePackage(packagePath, options)
    results.push(result)
  }

  // Display summary
  displaySummary(results, options)

  return results
}

async function processSinglePackage(
  packagePath: string,
  options: ProcessOptions
): Promise<ProcessResult> {
  const pkg = readPackageJson(packagePath)
  if (!pkg) {
    logger.error(`Failed to read package: ${packagePath}`)
    return {
      package: packagePath,
      success: false,
      updated: false,
      error: 'Could not read package.json'
    }
  }

  const spinner = logger.isCI()
    ? null
    : ora(`Processing ${logger.highlight(pkg.name)}`).start()

  try {
    // Step 1: Check and update dependencies
    if (spinner) spinner.text = `${pkg.name}: Checking dependencies...`
    const dependencyResult = await checkAndUpdateDependencies(packagePath, options.dryRun)

    if (!dependencyResult) {
      spinner?.fail()
      return {
        package: pkg.name,
        success: false,
        updated: false,
        error: 'Failed to check dependencies'
      }
    }

    const hasUpdates =
      dependencyResult.dependencies.length > 0 ||
      dependencyResult.devDependencies.length > 0

    if (!hasUpdates) {
      // No dependency updates, but check if local version needs publishing
      if (!options.skipPublish) {
        if (spinner) spinner.text = `${pkg.name}: Checking if version needs publishing...`

        // Check if current version is published
        const isPublished = await checkIfVersionPublished(pkg, packagePath)

        if (!isPublished && !pkg.private) {
          spinner?.succeed(`${pkg.name}: ${logger.dim('No dependency updates, but version not published')}`)

          // Build if needed
          let buildResult
          if (!options.skipBuild) {
            if (spinner) spinner.text = `${pkg.name}: Building...`
            buildResult = await buildPackage(packagePath, options.dryRun)

            if (!buildResult.success) {
              spinner?.fail()
              return {
                package: pkg.name,
                success: false,
                updated: false,
                built: false,
                error: buildResult.error
              }
            }
          }

          // Publish
          spinner?.stop()
          const publishResult = await publishPackage(packagePath, options.dryRun)

          // Display final status
          let statusMessage = `${pkg.name}: ${logger.dim(pkg.version)} (no updates)`

          if (publishResult.published) {
            statusMessage += ` ✓ Published`
          } else if (publishResult.skipped) {
            statusMessage += ` ${logger.dim('(not published: ' + publishResult.reason + ')')}`
          } else {
            statusMessage += ` ⚠ Publish failed: ${publishResult.reason}`
          }

          logger.success(statusMessage)

          return {
            package: pkg.name,
            success: true,
            updated: false,
            dependenciesUpdated: dependencyResult,
            built: !options.skipBuild ? buildResult?.success : undefined,
            published: publishResult
          }
        }
      }

      spinner?.succeed(`${pkg.name}: ${logger.dim('No updates needed')}`)
      return {
        package: pkg.name,
        success: true,
        updated: false,
        dependenciesUpdated: dependencyResult
      }
    }

    // Display dependency updates
    spinner?.succeed(`${pkg.name}: Found updates`)

    if (dependencyResult.dependencies.length > 0) {
      console.log(logger.bold(`  Production Dependencies:`))
      dependencyResult.dependencies.forEach(dep => {
        console.log(`    ${logger.highlight('•')} ${dep.name}`)
        console.log(`      ${logger.dim(dep.oldVersion)} → ${logger.highlight(dep.newVersion)}`)
      })
    }

    if (dependencyResult.devDependencies.length > 0) {
      console.log(logger.bold(`  Dev Dependencies:`))
      dependencyResult.devDependencies.forEach(dep => {
        console.log(`    ${logger.highlight('•')} ${dep.name}`)
        console.log(`      ${logger.dim(dep.oldVersion)} → ${logger.highlight(dep.newVersion)}`)
      })
    }
    console.log() // Add spacing before next step

    // Step 2: Bump version
    if (spinner) spinner.text = `${pkg.name}: Bumping version...`
    const versionResult = await bumpVersion(packagePath, options.bump, options.dryRun)

    if (!versionResult) {
      spinner?.fail()
      return {
        package: pkg.name,
        success: false,
        updated: true,
        dependenciesUpdated: dependencyResult,
        error: 'Failed to bump version'
      }
    }

    // Step 3: Build
    let buildResult
    if (!options.skipBuild) {
      if (spinner) spinner.text = `${pkg.name}: Building...`
      buildResult = await buildPackage(packagePath, options.dryRun)

      if (!buildResult.success) {
        spinner?.fail()
        return {
          package: pkg.name,
          success: false,
          updated: true,
          dependenciesUpdated: dependencyResult,
          versionBump: versionResult,
          built: false,
          error: buildResult.error
        }
      }
    }

    // Step 4: Publish
    let publishResult
    if (!options.skipPublish) {
      // Stop spinner for interactive publish (2FA)
      spinner?.stop()

      publishResult = await publishPackage(packagePath, options.dryRun)
    }

    // Display final status
    let statusMessage = `${pkg.name}: ${logger.bold('Updated')} ${logger.dim(versionResult.oldVersion)} → ${logger.highlight(versionResult.newVersion)}`
    
    if (publishResult) {
      if (publishResult.published) {
        statusMessage += ` ✓ Published`
      } else if (publishResult.skipped) {
        statusMessage += ` ${logger.dim('(not published: ' + publishResult.reason + ')')}`
      } else {
        statusMessage += ` ⚠ Publish failed: ${publishResult.reason}`
      }
    }
    
    if (spinner) {
      spinner.succeed(statusMessage)
    } else {
      logger.success(statusMessage)
    }

    return {
      package: pkg.name,
      success: true,
      updated: true,
      dependenciesUpdated: dependencyResult,
      versionBump: versionResult,
      built: !options.skipBuild ? buildResult?.success : undefined,
      published: publishResult
    }
  } catch (error) {
    spinner?.fail()
    return {
      package: pkg.name,
      success: false,
      updated: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

function displaySummary(results: ProcessResult[], options: ProcessOptions) {
  console.log('\n' + logger.bold('Summary:'))

  const updated = results.filter(r => r.updated)
  const failed = results.filter(r => !r.success)
  const skipped = results.filter(r => r.success && !r.updated)

  if (options.dryRun) {
    logger.info(`Dry run completed - no changes made`)
  }

  logger.info(`Total packages: ${results.length}`)
  if (updated.length > 0) {
    logger.success(`Updated: ${updated.length}`)
  }
  if (skipped.length > 0) {
    logger.info(`Skipped (no updates): ${skipped.length}`)
  }
  if (failed.length > 0) {
    logger.error(`Failed: ${failed.length}`)
    failed.forEach(r => {
      console.log(`  ${logger.dim('•')} ${r.package}: ${r.error}`)
    })
  }

  // Show detailed dependency updates per package
  const totalDeps = updated.reduce((sum, r) => {
    return sum + (r.dependenciesUpdated?.dependencies.length || 0) +
           (r.dependenciesUpdated?.devDependencies.length || 0)
  }, 0)

  if (totalDeps > 0) {
    console.log()
    logger.info(`Total dependencies updated: ${totalDeps}`)

    // Show per-package breakdown if multiple packages
    if (updated.length > 1) {
      console.log(logger.dim('\n  Breakdown by package:'))
      updated.forEach(r => {
        const depsCount = (r.dependenciesUpdated?.dependencies.length || 0) +
                         (r.dependenciesUpdated?.devDependencies.length || 0)
        if (depsCount > 0) {
          console.log(`    ${r.package}: ${depsCount} ${depsCount === 1 ? 'dependency' : 'dependencies'}`)
        }
      })
    }
  }
}
