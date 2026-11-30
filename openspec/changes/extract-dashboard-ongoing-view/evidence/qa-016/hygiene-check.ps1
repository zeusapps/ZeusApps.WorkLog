$ErrorActionPreference = 'Stop'
$changeRoot = 'openspec/changes/extract-dashboard-ongoing-view'
$trackedAndUntracked = git ls-files --cached --others --exclude-standard -- $changeRoot
$paths = @($trackedAndUntracked) + @('docs/roadmaps/dashboard-modernization.md', 'docs/architecture.md')
$textExtensions = @('.md', '.txt', '.json', '.cs', '.ts', '.scss', '.html', '.xml', '.yaml', '.yml', '.ps1', '.mjs', '.js', '.toml', '.csproj', '.slnx')
$patterns = @(
  @{ Category = 'secret-pattern'; Regex = '(?i)sk-|ghp_|github_pat_|xox|AKIA|Bearer |BEGIN .*PRIVATE KEY|password=|token=|#connect=' },
  @{ Category = 'email'; Regex = '\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b' },
  @{ Category = 'ipv4'; Regex = '\b(?:\d{1,3}\.){3}\d{1,3}\b' },
  @{ Category = 'test-residue'; Regex = '(?i)^(\s*<!-- REVIEW|.*\b(test comment|foo bar|lorem|TODO remove)\b)' }
)
if ($env:USERPROFILE) { $patterns += @{ Category = 'home-path'; Regex = [regex]::Escape($env:USERPROFILE) } }
if ($env:USERNAME) { $patterns += @{ Category = 'account-name'; Regex = '(?i)\b' + [regex]::Escape($env:USERNAME) + '\b' } }
if ($env:COMPUTERNAME) { $patterns += @{ Category = 'computer-name'; Regex = '(?i)\b' + [regex]::Escape($env:COMPUTERNAME) + '\b' } }
$hits = @()
foreach ($path in ($paths | Select-Object -Unique)) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { continue }
  if ([IO.Path]::GetExtension($path) -notin $textExtensions) { continue }
  $lineNumber = 0
  foreach ($line in [IO.File]::ReadLines((Resolve-Path -LiteralPath $path))) {
    $lineNumber++
    foreach ($pattern in $patterns) {
      if ($line -match $pattern.Regex) {
        $intentional = $false
        if ($pattern.Category -eq 'ipv4' -and $line -match '127\.0\.0\.1') { $intentional = $true }
        if ($pattern.Category -eq 'secret-pattern' -and $line -match '\[matched-pattern\]') { $intentional = $true }
        if ($pattern.Category -eq 'secret-pattern' -and $path -like 'openspec/changes/extract-dashboard-ongoing-view/evidence/capture-ongoing.mjs' -and $lineNumber -in @(70, 71, 318)) { $intentional = $true }
        if ($pattern.Category -eq 'secret-pattern' -and $path -like 'openspec/changes/extract-dashboard-ongoing-view/evidence/qa-01[36]/hygiene-check.ps1') { $intentional = $true }
        if ($pattern.Category -eq 'secret-pattern' -and $path -match 'openspec/changes/extract-dashboard-ongoing-view/reports/qa-00[167]\.md' -and $lineNumber -in @(41, 42, 43)) { $intentional = $true }
        if ($pattern.Category -eq 'test-residue' -and $path -like 'openspec/changes/extract-dashboard-ongoing-view/evidence/qa-01[36]/hygiene-check.ps1') { $intentional = $true }
        if ($intentional) { continue }
        $hits += "${path}:${lineNumber}:$($pattern.Category)"
      }
    }
  }
}
if ($hits.Count) { $hits | Sort-Object -Unique; exit 1 }
'No secret, personal-data, or test-residue pattern hits in committable change files and target documentation.'
