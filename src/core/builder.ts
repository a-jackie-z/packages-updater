import { execa } from 'execa'
import { readPackageJson } from '../utils/package-reader.js'
import type { BuildResult } from '../types.js'

export async function buildPackage(
  packagePath: string,
  dryRun: boolean = false
): Promise<BuildResult> {
  try {
    const pkg = readPackageJson(packagePath)
    if (!pkg) {
      return {
        success: false,
        error: 'Could not read package.json'
      }
    }

    // Check if build script exists
    if (!pkg.hasNpmScript('build')) {
      return {
        success: true,
        output: 'No build script found (skipped)'
      }
    }

    if (dryRun) {
      return {
        success: true,
        output: 'Would run: npm run build'
      }
    }

    // Run build
    const result = await execa('npm', ['run', 'build'], {
      cwd: packagePath,
      stdio: 'pipe',
      reject: false
    })

    if (result.exitCode !== 0) {
      return {
        success: false,
        error: result.stderr || result.stdout || 'Build failed'
      }
    }

    return {
      success: true,
      output: 'Built successfully'
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}
