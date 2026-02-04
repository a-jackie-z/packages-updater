import path from 'path'
import fs from 'fs/promises'
import { run } from 'npm-check-updates'
import { execa } from 'execa'
import { logger } from '../utils/logger.js'
import type { UpdateResult, DependencyUpdate } from '../types.js'

export async function checkAndUpdateDependencies(
  packagePath: string,
  dryRun: boolean = false
): Promise<UpdateResult | null> {
  try {
    const packageFile = path.join(packagePath, 'package.json')

    // Check for outdated dependencies
    const upgrades = await run({
      packageFile,
      upgrade: false,
      target: 'latest',
      silent: true
    })

    if (!upgrades || Object.keys(upgrades).length === 0) {
      return { dependencies: [], devDependencies: [] }
    }

    const dependencies: DependencyUpdate[] = []
    const devDependencies: DependencyUpdate[] = []

    // Read package.json to determine which are dev dependencies
    const pkg = JSON.parse(await fs.readFile(packageFile, 'utf-8'))

    for (const [name, newVersion] of Object.entries(upgrades)) {
      const oldVersion = pkg.dependencies?.[name] || pkg.devDependencies?.[name]
      const update: DependencyUpdate = {
        name,
        oldVersion: oldVersion || 'unknown',
        newVersion: newVersion as string
      }

      if (pkg.devDependencies?.[name]) {
        devDependencies.push(update)
      } else {
        dependencies.push(update)
      }
    }

    if (!dryRun) {
      // Update package.json
      await run({
        packageFile,
        upgrade: true,
        target: 'latest',
        silent: true
      })

      // Run npm install
      logger.info('Running npm install...')
      await execa('npm', ['install'], {
        cwd: packagePath,
        stdio: 'pipe'
      })
    }

    return { dependencies, devDependencies }
  } catch (error) {
    logger.error(`Failed to update dependencies: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}
