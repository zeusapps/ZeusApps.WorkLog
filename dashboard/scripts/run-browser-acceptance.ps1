<#
.SYNOPSIS
  Runs the browser acceptance suite, and on CI reruns it once from a fresh fixture when it fails.
.DESCRIPTION
  Every `npm run test:e2e` starts its own webServer, which regenerates the fixture data and starts a new dashboard process, so the
  rerun shares nothing with the first run. The first run's JSON report, results and HTML report are kept under separate paths
  (report.first.json, results-first, playwright-report-first). Outside CI nothing is rerun. The exit code is that of the final run.
#>
[CmdletBinding()]
param([string]$Dashboard = 'dashboard', [string[]]$PlaywrightArgs = @())
function Invoke-Suite {
  npm run test:e2e --prefix $Dashboard -- @PlaywrightArgs | Out-Host
  return $LASTEXITCODE
}
$code = Invoke-Suite
if ($code -ne 0 -and $env:CI) {
  Write-Host "Browser acceptance failed (exit $code). Rerunning once from a fresh fixture."
  $results = Join-Path $Dashboard 'test-results'
  Copy-Item -LiteralPath (Join-Path $results 'report.json') -Destination (Join-Path $results 'report.first.json') -Force -ErrorAction SilentlyContinue
  foreach ($pair in @(@('results', 'results-first'), @('../playwright-report', '../playwright-report-first'))) {
    $source = Join-Path $results $pair[0]
    $target = Join-Path $results $pair[1]
    if (Test-Path -LiteralPath $source) {
      if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
      Move-Item -LiteralPath $source -Destination $target
    }
  }
  $code = Invoke-Suite
}
exit $code
