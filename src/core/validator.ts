import fs from 'fs'
import path from 'path'
import { readPackageJson } from '../utils/package-reader.js'
import { logger } from '../utils/logger.js'
import type { ValidatorResult } from '../types.js'

export function validatePaths(paths: string[]): ValidatorResult {
  const errors: string[] = []

  if (paths.length === 0) {
    errors.push('No package paths provided')
    return { valid: false, errors }
  }

  for (const packagePath of paths) {
    // Check if path exists
    if (!fs.existsSync(packagePath)) {
      errors.push(`Path does not exist: ${packagePath}`)
      continue
    }

    // Check if it's a directory
    const stat = fs.statSync(packagePath)
    if (!stat.isDirectory()) {
      errors.push(`Path is not a directory: ${packagePath}`)
      continue
    }

    // Check if package.json exists and is valid
    const packageJsonPath = path.join(packagePath, 'package.json')
    if (!fs.existsSync(packageJsonPath)) {
      errors.push(`No package.json found in: ${packagePath}`)
      continue
    }

    // Try to read and parse package.json
    const pkg = readPackageJson(packagePath)
    if (!pkg) {
      errors.push(`Invalid package.json in: ${packagePath}`)
      continue
    }

    if (!pkg.name) {
      errors.push(`Missing 'name' field in package.json: ${packagePath}`)
    }

    if (!pkg.version) {
      errors.push(`Missing 'version' field in package.json: ${packagePath}`)
    }
  }

  if (errors.length > 0) {
    logger.error('Path validation failed:')
    errors.forEach(err => console.log('  ' + logger.dim('• ' + err)))
    return { valid: false, errors }
  }

  logger.success(`Validated ${paths.length} package path(s)`)
  return { valid: true, errors: [] }
}
