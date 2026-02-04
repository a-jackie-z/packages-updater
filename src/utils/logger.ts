import chalk from 'chalk'

const isCI = process.env.CI === 'true' || process.env.CONTINUOUS_INTEGRATION === 'true'

export const logger = {
  info(message: string) {
    console.log(chalk.blue('ℹ'), message)
  },

  success(message: string) {
    console.log(chalk.green('✓'), message)
  },

  warn(message: string) {
    console.log(chalk.yellow('⚠'), message)
  },

  error(message: string) {
    console.log(chalk.red('✗'), message)
  },

  highlight(text: string) {
    return chalk.cyan(text)
  },

  dim(text: string) {
    return chalk.gray(text)
  },

  bold(text: string) {
    return chalk.bold(text)
  },

  isCI() {
    return isCI
  }
}
