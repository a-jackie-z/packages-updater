import fs from 'fs'
import path from 'path'
import type { PackageInfo } from '../types.js'

export function readPackageJson(packagePath: string): PackageInfo | null {
  try {
    const packageJsonPath = path.join(packagePath, 'package.json')

    if (!fs.existsSync(packageJsonPath)) {
      return null
    }

    const content = fs.readFileSync(packageJsonPath, 'utf-8')
    const pkg = JSON.parse(content)

    if (!pkg.name || !pkg.version) {
      return null
    }

    return {
      name: pkg.name,
      version: pkg.version,
      path: packagePath,
      private: pkg.private === true,
      hasNpmScript: (scriptName: string) => {
        return pkg.scripts && typeof pkg.scripts[scriptName] === 'string'
      }
    }
  } catch (error) {
    return null
  }
}

export function writePackageJson(packagePath: string, content: any): boolean {
  try {
    const packageJsonPath = path.join(packagePath, 'package.json')
    fs.writeFileSync(packageJsonPath, JSON.stringify(content, null, 2) + '\n')
    return true
  } catch (error) {
    return false
  }
}
