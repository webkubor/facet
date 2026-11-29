#!/usr/bin/env node
/** 同步包内 SKILL.md 的版本。 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const GATE_VERSION = 4
const NAME = 'version-sync-gate'
const here = dirname(fileURLToPath(import.meta.url))
// 目标包目录：可显式传参（多仓批处理/CI 用），默认取脚本所在目录的上一层（本脚本拷贝在 <pkg>/scripts/ 下）。
const targetArg = process.argv[2]
const pkgRoot = targetArg
  ? (targetArg.startsWith('/') || targetArg.startsWith('~') ? targetArg : join(process.cwd(), targetArg))
  : dirname(here)

const notes = []

if (String(process.env.VERSION_SYNC_OFF).toLowerCase() === '1' ||
    String(process.env.VERSION_SYNC_OFF).toLowerCase() === 'true') {
  console.log(`[${NAME}] ↩ VERSION_SYNC_OFF=1 —— 跳过所有检查`)
  process.exit(0)
}

const DRY_RUN = String(process.env.VERSION_SYNC_DRY_RUN).toLowerCase() === '1' ||
  String(process.env.VERSION_SYNC_DRY_RUN).toLowerCase() === 'true'

const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8'))
const version = String(pkg.version ?? '')
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`[${NAME}] ✖ package.json version 不是合法 SemVer: ${version}`)
  process.exit(1)
}
const skillPath = join(pkgRoot, 'SKILL.md')
if (existsSync(skillPath)) {
  const skillText = readFileSync(skillPath, 'utf8')
  const fmRe = /^(\s*version\s*:\s*)[^\s]+(\s*)$/m
  if (fmRe.test(skillText)) {
    const newText = skillText.replace(fmRe, (_, pre, post) => pre + version + post)
    if (newText !== skillText) {
      const oldV = skillText.match(fmRe)?.[0].trim()
      notes.push(`SKILL.md frontmatter version ${oldV?.split(':').pop()?.trim()} → ${version}`)
      if (!DRY_RUN) writeFileSync(skillPath, newText, 'utf8')
      else notes.push(`（DRY_RUN：SKILL.md version 未落盘）`)
    } else {
      notes.push(`SKILL.md version 已是 ${version}，幂等无改动`)
    }
  } else {
    notes.push(`SKILL.md 没有 version 字段——SKILL_SPEC 要求必填，建议补充（本次不拦）`)
  }
} else {
  notes.push(`包根无 SKILL.md——跳过 SKILL version 同步（非必填）`)
}

// ── 报告 ──────────────────────────────────────────────────────────────────


console.log(`[${NAME}] ✓ ${pkg.name}@${version} 版本同步通过（gate v${GATE_VERSION}）`)
if (DRY_RUN) console.log(`[${NAME}]   · DRY_RUN 模式：只报告，未改写`)
for (const n of notes) console.log(`[${NAME}]   · ${n}`)