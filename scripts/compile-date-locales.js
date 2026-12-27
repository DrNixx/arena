#!/usr/bin/env node

const util = require('util')
const exec = util.promisify(require('child_process').exec)
const path = require('path')
const fs = require('fs')

const rootDir = path.join(__dirname, '..')
const rollupConf = path.join(rootDir, 'scripts', 'rollup-locales.config.js')
// date-fns 4 хранит готовые ESM-локали в корне каталога locale, а не в
// node_modules/date-fns/esm/locale, как было в date-fns 2/3.
const source = path.join(rootDir, 'node_modules', 'date-fns', 'locale')
const destDir = path.join(rootDir, 'www', 'i18n', 'date')
// В корне locale лежат не только локали, но и служебные сборки CDN и типы.
const excluded = new Set(['cdn.js', 'cdn.min.js', 'types.js'])

async function compile(entry) {
  const locale = entry.name.replace(/\.js$/, '')
  const module = path.join(source, entry.name)
  try {
    const { stderr } = await exec(`npx rollup ${module} -c ${rollupConf} --file ${destDir}/${locale}.js`)
    console.log(stderr)
  } catch (err) {
    if (err) {
      console.error(err)
      process.exit(1)
    }
  }
}

function execute() {
  console.log('Compiling date-fns locales...')

  console.time('compile-locales')
  // Раньше запускали все локали одним Promise.all: это порождало около сотни
  // параллельных процессов rollup. Держим небольшой пул, чтобы сборка не
  // упиралась в память и лимиты процесса.
  const entries = fs.readdirSync(source, { withFileTypes: true })
    .filter(e => e.isFile() && e.name.endsWith('.js') && !excluded.has(e.name))
  const concurrency = 4
  let index = 0
  const worker = async () => {
    while (index < entries.length) {
      const entry = entries[index++]
      await compile(entry)
    }
  }
  Promise.all(
    Array.from({ length: concurrency }, worker)
  ).then(() => {
    console.timeEnd('compile-locales')
  })
}

if (!fs.existsSync(destDir)) {
  execute()
} else {
  console.log('locales already compiled: skipping...')
}
