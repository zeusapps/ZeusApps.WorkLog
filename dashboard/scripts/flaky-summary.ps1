<#
.SYNOPSIS
  Lists the flaky and failed tests of the browser acceptance run as Markdown.
.DESCRIPTION
  -Report is the final run's Playwright JSON report. -FirstReport is the first run's report when the run was repeated from a fresh
  fixture. A test that failed in the first run and passed in the final run is flaky. A test that failed in the final run is failed.
  The Markdown goes to the file named by -Summary (the GitHub step summary on CI) and to the console. A missing or unreadable report
  is shown as a notice, never as an error, so a report problem cannot hide the test step's own result.
#>
[CmdletBinding()]
param(
  [string]$Report = 'dashboard/test-results/report.json',
  [string]$FirstReport = 'dashboard/test-results/report.first.json',
  [string]$Title = 'Browser acceptance',
  [string]$Summary = $env:GITHUB_STEP_SUMMARY
)
function Get-Outcomes([string]$Path) {
  $outcomes = @{}
  $json = Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
  function Visit($suite) {
    foreach ($spec in $suite.specs) {
      foreach ($test in $spec.tests) { $outcomes["$($spec.file):$($spec.line) $($spec.title)"] = $test.status }
    }
    foreach ($child in $suite.suites) { Visit $child }
  }
  foreach ($suite in $json.suites) { Visit $suite }
  return $outcomes
}
$lines = [System.Collections.Generic.List[string]]::new()
$lines.Add("### $Title flaky and failed tests")
if (-not (Test-Path -LiteralPath $Report)) {
  $lines.Add("No JSON report was written to ``$Report``.")
} else {
  try {
    $final = Get-Outcomes $Report
    $first = if (Test-Path -LiteralPath $FirstReport) { Get-Outcomes $FirstReport } else { @{} }
    $found = [System.Collections.Generic.List[string]]::new()
    foreach ($name in ($final.Keys | Sort-Object)) {
      $status = $final[$name]
      if ($status -eq 'unexpected' -or $status -eq 'flaky') { $found.Add("- **failed** ``$name``") }
      elseif ($first.ContainsKey($name) -and $first[$name] -in @('unexpected', 'flaky')) {
        if ($status -eq 'expected') { $found.Add("- **flaky** ``$name`` (failed in the first run, passed in the rerun)") }
        elseif ($status -eq 'skipped') { $found.Add("- **failed** ``$name`` (failed in the first run, not run in the rerun)") }
      }
    }
    foreach ($name in ($first.Keys | Sort-Object)) {
      if (-not $final.ContainsKey($name) -and $first[$name] -eq 'unexpected') { $found.Add("- **failed** ``$name`` (failed in the first run, absent from the rerun)") }
    }
    if ($first.Count -gt 0) { $lines.Add('The first run failed and was rerun once from a fresh fixture.') }
    if ($found.Count -eq 0) { $lines.Add('None.') } else { foreach ($entry in $found) { $lines.Add($entry) } }
  } catch {
    $lines.Add("The JSON report ``$Report`` could not be read: $($_.Exception.Message)")
  }
}
$text = ($lines -join "`n") + "`n"
Write-Host $text
if ($Summary) { Add-Content -LiteralPath $Summary -Value $text -Encoding utf8 }
