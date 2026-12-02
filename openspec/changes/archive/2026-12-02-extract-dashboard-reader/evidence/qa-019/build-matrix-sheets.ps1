param(
  [string]$ChangeRoot = 'openspec/changes/extract-dashboard-reader'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$states = @('active','archived','changed-removed','chooser','copy-fallback','detail-paging','incomplete-comparison','navigation','rendered','reviews','source','source-reference')
$themes = @('dark','light')
$widths = @(1440,1100,850,600,390)
$output = Join-Path $ChangeRoot 'screenshots'
$font = [System.Drawing.Font]::new('Arial', 8)
$titleFont = [System.Drawing.Font]::new('Arial', 11, [System.Drawing.FontStyle]::Bold)
$black = [System.Drawing.Brushes]::Black
$white = [System.Drawing.Brushes]::White
foreach ($state in $states) {
  $canvas = [System.Drawing.Bitmap]::new(1100, 740)
  $graphics = [System.Drawing.Graphics]::FromImage($canvas)
  $graphics.Clear([System.Drawing.Color]::White)
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  for ($browserRow = 0; $browserRow -lt 2; $browserRow++) {
    $capture = if ($browserRow -eq 0) { 'baseline-013' } else { 'final-018' }
    for ($themeIndex = 0; $themeIndex -lt 2; $themeIndex++) {
      $theme = $themes[$themeIndex]
      $row = $browserRow * 2 + $themeIndex
      for ($column = 0; $column -lt $widths.Count; $column++) {
        $width = $widths[$column]
        $left = $column * 220
        $top = $row * 185
        $graphics.DrawString("$capture $theme $width", $font, $black, $left + 4, $top + 2)
        $path = Join-Path $output "$capture/$state-$theme-$width.png"
        $image = [System.Drawing.Image]::FromFile((Resolve-Path -LiteralPath $path))
        $scale = [Math]::Min(212.0 / $image.Width, 162.0 / $image.Height)
        $drawWidth = [int][Math]::Max(1, [Math]::Round($image.Width * $scale))
        $drawHeight = [int][Math]::Max(1, [Math]::Round($image.Height * $scale))
        $x = $left + 4 + [int][Math]::Floor((212 - $drawWidth) / 2)
        $y = $top + 20
        $graphics.DrawImage($image, $x, $y, $drawWidth, $drawHeight)
        $image.Dispose()
      }
    }
  }
  $target = Join-Path $output "qa-019-$state.png"
  $canvas.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $canvas.Dispose()
  Write-Output $target
}
$font.Dispose()
$titleFont.Dispose()
