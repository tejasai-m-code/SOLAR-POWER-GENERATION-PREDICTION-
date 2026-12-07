param(
    [switch]$IncludeResearch
)
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$Commit = "a30618524b372e049561479fb29c416a7cbf3bfe"
$BaseUrl = "https://raw.githubusercontent.com/tejasai-m-code/SOLAR-POWER-GENERATION-PREDICTION-/$Commit"

$Files = @(
    @{ Path = "phase1_artifacts/solar_generation_model.ubj"; Size = 402404 },
    @{ Path = "rooftop_ml/rooftop_artifacts/rooftop_generation_model.ubj"; Size = 419655 }
)
if ($IncludeResearch) {
    $Files += @(
        @{ Path = "code.ipynb"; Size = 1653357 },
        @{ Path = "kaggle/solarizz.ipynb"; Size = 1658478 },
        @{ Path = "rooftop_ml/rooftop_ml.ipynb"; Size = 44073 },
        @{ Path = "POWER_Point_Hourly_20240101_20250624_017d39N_078d49E_LST.csv"; Size = 523063 },
        @{ Path = "solar_ready.csv"; Size = 356684 },
        @{ Path = "rooftop_ml/rooftop_artifacts/validation_model_comparison.csv"; Size = 407 }
    )
}

foreach ($File in $Files) {
    $RelativePath = $File.Path
    $Destination = Join-Path $ProjectRoot ($RelativePath -replace '/', [IO.Path]::DirectorySeparatorChar)
    $Directory = Split-Path $Destination -Parent
    New-Item -ItemType Directory -Force -Path $Directory | Out-Null
    $Url = "$BaseUrl/$RelativePath"
    Write-Host "Downloading $RelativePath ..."
    Invoke-WebRequest -Uri $Url -OutFile $Destination
    $ActualSize = (Get-Item $Destination).Length
    if ($ActualSize -ne $File.Size) {
        Remove-Item $Destination -Force
        throw "Size check failed for $RelativePath. Expected $($File.Size) bytes; received $ActualSize."
    }
    Write-Host "Verified $RelativePath ($ActualSize bytes)."
}
Write-Host "Done. Model binaries are now in their expected runtime folders."
if (-not $IncludeResearch) {
    Write-Host "To also download the original training notebooks and selected CSVs, rerun with -IncludeResearch."
}
