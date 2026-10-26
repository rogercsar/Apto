#!/usr/bin/env node

/**
 * Script para incrementar versão semântica e atualizar arquivo de versionamento
 * Uso: node scripts/bump-version.js [patch|minor|major]
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import crypto from 'crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const versionFile = path.join(__dirname, '../version.json')
const packageFile = path.join(__dirname, '../package.json')

// Tipo de bump (patch by default)
const bumpType = process.argv[2] || 'patch'

if (!['patch', 'minor', 'major'].includes(bumpType)) {
  console.error('❌ Tipo inválido. Use: patch, minor ou major')
  process.exit(1)
}

try {
  // Ler version.json
  let versionData = {}
  if (fs.existsSync(versionFile)) {
    versionData = JSON.parse(fs.readFileSync(versionFile, 'utf-8'))
  }

  // Ler package.json
  const packageData = JSON.parse(fs.readFileSync(packageFile, 'utf-8'))

  // Parse versão atual
  const currentVersion = versionData.version || packageData.version || '0.0.0'
  const [major, minor, patch] = currentVersion.split('.').map(Number)

  // Calcular nova versão
  let newVersion
  switch (bumpType) {
    case 'major':
      newVersion = `${major + 1}.0.0`
      break
    case 'minor':
      newVersion = `${major}.${minor + 1}.0`
      break
    case 'patch':
    default:
      newVersion = `${major}.${minor}.${patch + 1}`
  }

  // Gerar hash do build (primeira 8 chars do sha256 do timestamp + version)
  const buildHash = crypto
    .createHash('sha256')
    .update(`${newVersion}-${Date.now()}`)
    .digest('hex')
    .substring(0, 8)

  // Atualizar version.json
  const newVersionData = {
    version: newVersion,
    buildTime: new Date().toISOString(),
    buildHash: buildHash,
    lastUpdated: new Date().toLocaleString('pt-BR')
  }

  fs.writeFileSync(versionFile, JSON.stringify(newVersionData, null, 2) + '\n')

  // Atualizar package.json
  packageData.version = newVersion
  fs.writeFileSync(packageFile, JSON.stringify(packageData, null, 2) + '\n')

  console.log(`✅ Versão bumped: ${currentVersion} → ${newVersion}`)
  console.log(`📦 Build Hash: ${buildHash}`)
  console.log(`🕐 Build Time: ${newVersionData.buildTime}`)
  console.log(`📝 Arquivos atualizados: package.json, version.json`)
} catch (error) {
  console.error('❌ Erro ao atualizar versão:', error.message)
  process.exit(1)
}
