#!/usr/bin/env node

import { Command } from 'commander'
import { validatePaths } from './core/validator.js'
import { processPackages } from './commands/process.js'
import { logger } from './utils/logger.js'
import type { BumpType } from './types.js'

const program = new Command()

program
  .name('packages-updater')
  .description('A non-interactive CLI tool to automatically update dependencies, build, and publish npm packages')
  .version('1.0.0')

program
  .command('process')
  .description('Process package(s) to update dependencies, build, and publish')
  .argument('<paths...>', 'Package directory paths to process')
  .option('--dry-run', 'Preview changes without making modifications', false)
  .option('--skip-build', 'Skip building packages', false)
  .option('--skip-publish', 'Skip publishing packages', false)
  .option('--bump <type>', 'Version bump type (patch, minor, major)', 'patch')
  .action(async (paths: string[], options) => {
    try {
      // Validate bump type
      const bumpType = options.bump as BumpType
      if (!['patch', 'minor', 'major'].includes(bumpType)) {
        logger.error(`Invalid bump type: ${bumpType}. Must be patch, minor, or major.`)
        process.exit(1)
      }

      // Validate all paths first
      const validation = validatePaths(paths)
      if (!validation.valid) {
        process.exit(1)
      }

      // Process packages
      const results = await processPackages(paths, {
        dryRun: options.dryRun,
        skipBuild: options.skipBuild,
        skipPublish: options.skipPublish,
        bump: bumpType
      })

      // Exit with error code if any package failed
      const hasFailures = results.some(r => !r.success)
      if (hasFailures) {
        process.exit(1)
      }
    } catch (error) {
      logger.error(`Unexpected error: ${error instanceof Error ? error.message : String(error)}`)
      process.exit(1)
    }
  })

program.parse()
