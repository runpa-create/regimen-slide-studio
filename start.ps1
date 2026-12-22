param(
  [switch]$Dev,
  [int]$Port = 5173
)

$ErrorActionPreference = 'Stop'
$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $Dev) {
  $DistDir = Join-Path $ProjectDir 'dist'
  if (-not (Test-Path (Join-Path $DistDir 'index.html'))) {
    Write-Host 'dist/ が見つからないため、-Dev モードでビルドしてから起動してください。' -ForegroundColor Yellow
    exit 1
  }
  Write-Host "Regimen Slide Studio を起動します: http://localhost:$Port" -ForegroundColor Cyan
  Start-Process "http://localhost:$Port"
  python -m http.server $Port --directory $DistDir
  exit 0
}

# Dev mode: keep node_modules on local NTFS to avoid Google Drive virtual filesystem locks
$DepsDir = Join-Path $env:LOCALAPPDATA 'regimen-slide-studio-deps'
New-Item -ItemType Directory -Force -Path $DepsDir | Out-Null
Copy-Item (Join-Path $ProjectDir 'package.json') (Join-Path $DepsDir 'package.json') -Force

if (-not (Test-Path (Join-Path $DepsDir 'node_modules'))) {
  Write-Host "ローカル領域 ($DepsDir) に依存パッケージをインストール中..." -ForegroundColor Cyan
  npm --prefix $DepsDir install --no-audit --no-fund
}

$env:NODE_PATH = Join-Path $DepsDir 'node_modules'
$ViteBin = Join-Path $DepsDir 'node_modules\vite\bin\vite.js'
Write-Host "Vite 開発サーバーを起動します: http://localhost:$Port" -ForegroundColor Cyan
node $ViteBin $ProjectDir --port $Port --open
