/**
 * 样式迁移进度计量（开发工具，不参与打包）
 *
 *   npm run style-audit
 *   npm run style-audit -- --by-dir      # 按目录展开
 *   npm run style-audit -- --list        # 列出还没迁的文件
 *
 * ## 为什么需要它
 *
 * R-69 起把 208 个组件、约 11767 行 scss 全量迁到 Tailwind（docs/17 §七-4）。
 * 这种跨很多轮的迁移，最典型的失败是「感觉快做完了」——
 * 而感觉一定偏乐观。这个脚本把进度变成一个每轮都能记进 04-changes 的数字。
 *
 * 起点：**208 个组件 / 11767 行**。终点：0。
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC = join(ROOT, 'src')

const args = process.argv.slice(2)
const byDir = args.includes('--by-dir')
const listFiles = args.includes('--list')

/** 递归收集文件。node_modules 之类不会出现在 src 下，不用排除 */
const walk = (dir) => {
  const out = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

/**
 * 数一个 vue 文件里 `<style>` 块的行数。
 *
 * 数的是**块内的行**，不含 `<style>` 与 `</style>` 那两行 ——
 * 要计量的是「还有多少样式没迁」，标签本身迁完自然消失，不该算进负担里。
 */
const countStyleLines = (source) => {
  const lines = source.split('\n')
  let inside = false
  let count = 0

  for (const line of lines) {
    if (!inside && /<style\b/.test(line)) {
      inside = true
      continue
    }
    if (inside && /<\/style>/.test(line)) {
      inside = false
      continue
    }
    if (inside) count++
  }

  return count
}

const files = walk(SRC)

const vueFiles = files.filter(f => f.endsWith('.vue'))
const scssFiles = files.filter(f => f.endsWith('.scss'))

const pending = []
for (const file of vueFiles) {
  const source = readFileSync(file, 'utf-8')
  const lines = countStyleLines(source)
  if (lines > 0) pending.push({ file: relative(ROOT, file), lines })
}

const scssTotal = scssFiles.reduce((sum, f) => sum + readFileSync(f, 'utf-8').split('\n').length, 0)
const vueStyleLines = pending.reduce((sum, p) => sum + p.lines, 0)

console.log('\n样式迁移进度（Tailwind ← Sass）\n')
console.log(`  vue 组件总数        ${vueFiles.length}`)
console.log(`  其中还带 <style>    ${pending.length}  (${(pending.length / vueFiles.length * 100).toFixed(1)}%)`)
console.log(`  这些 <style> 的行数  ${vueStyleLines}`)
console.log(`  独立 .scss 文件      ${scssFiles.length} 个 / ${scssTotal} 行`)
console.log(`  ─────────────────────────────`)
console.log(`  待迁总行数          ${vueStyleLines + scssTotal}`)

if (byDir) {
  const dirs = new Map()
  for (const p of pending) {
    // 先去掉文件名再截前三段：src/views/Editor/Toolbar/x.vue → src/views/Editor，
    // src/components/Button.vue → src/components（不是按文件各算一组）
    const dir = p.file.split('/').slice(0, -1).join('/')
    const key = dir.split('/').slice(0, 3).join('/')
    const cur = dirs.get(key) ?? { files: 0, lines: 0 }
    dirs.set(key, { files: cur.files + 1, lines: cur.lines + p.lines })
  }

  console.log('\n按目录：\n')
  for (const [dir, stat] of [...dirs].sort((a, b) => b[1].lines - a[1].lines)) {
    console.log(`  ${dir.padEnd(28)} ${String(stat.files).padStart(3)} 个  ${String(stat.lines).padStart(6)} 行`)
  }
}

if (listFiles) {
  console.log('\n还没迁的文件（行数降序）：\n')
  for (const p of [...pending].sort((a, b) => b.lines - a.lines)) {
    console.log(`  ${String(p.lines).padStart(5)}  ${p.file}`)
  }
}

console.log('')
