# Runs the same checks as GitHub on this computer. The first time also downloads Hugo and a test browser.
$ErrorActionPreference = 'Stop'
$failed = @()
Push-Location (Split-Path $PSScriptRoot)
try {
    git submodule update --init
    if ($LASTEXITCODE -ne 0) { throw 'The theme could not be downloaded' }
    if (-not (Test-Path node_modules)) {
        npm ci
        if ($LASTEXITCODE -ne 0) { throw 'The test tools could not be installed' }
    }
    npx playwright install chromium
    if ($LASTEXITCODE -ne 0) { throw 'The test browser could not be installed' }

    node ci/check-repo.js
    if ($LASTEXITCODE -ne 0) { $failed += 'repository check' }

    npm test
    if ($LASTEXITCODE -ne 0) { $failed += 'website tests' }
}
finally { Pop-Location }

if ($failed) { Write-Host "FAILED: $($failed -join ', ')" -ForegroundColor Red; exit 1 }
Write-Host 'Everything passed' -ForegroundColor Green
