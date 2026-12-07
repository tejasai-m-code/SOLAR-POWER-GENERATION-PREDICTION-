$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "frontend")
python -m http.server 5500
