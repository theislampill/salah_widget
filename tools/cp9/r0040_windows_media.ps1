[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $RunnerTemp,
    [Parameter(Mandatory)] [string] $PathFile
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$asset = 'ffmpeg-8.1.1-full_build'
$url = "https://github.com/GyanD/codexffmpeg/releases/download/8.1.1/$asset.zip"
$expectedArchive = '49b28c5f16addd40239a66949973458769b7056fb7752c30ac0d53389d09a552'
$expectedSize = 252194496
$expectedTools = [ordered]@{
    ffmpeg = '09948d4cdd0650da6ff5a87577469f2a218dc2615ae379f8f734d24c49de0f73'
    ffprobe = 'a6618e99bb58869ded3c6f37b53aa1a8d701c3591dbb7b5b317d47369c112be2'
}
$evidence = (New-Item -ItemType Directory -Path (Join-Path $RunnerTemp 'r0040-media-evidence')).FullName
$receiptPath = Join-Path $evidence 'receipt.json'
$receipt = [ordered]@{
    schema = 'r0040-windows-media-tools/1'
    status = 'ACQUIRING'
    gateSha = $env:GATE_SHA
    imageVersion = $env:ImageVersion
    archive = @{ url = $url; sha256 = $expectedArchive; bytes = $expectedSize }
    tools = [ordered]@{}
    failure = $null
}

function Save-Receipt {
    $receipt | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $receiptPath -Encoding utf8NoBOM
}

Save-Receipt
try {
    if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or
        $env:GATE_SHA -cnotmatch '^[a-f0-9]{40}$' -or -not (Test-Path -LiteralPath $PathFile -PathType Leaf)) {
        throw 'Media provisioning requires a bound disposable GitHub-hosted Windows job.'
    }
    $destination = (New-Item -ItemType Directory -Path (Join-Path $RunnerTemp 'r0040-media-bin')).FullName
    $archive = Join-Path $destination 'source.zip'
    Invoke-WebRequest -Uri $url -OutFile $archive -MaximumRedirection 5 -TimeoutSec 180
    if ((Get-Item -LiteralPath $archive).Length -ne $expectedSize -or
        (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ine $expectedArchive) {
        throw 'The downloaded media archive differs from the approved size or SHA-256.'
    }
    $zip = [System.IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($name in $expectedTools.Keys) {
            $entry = $zip.GetEntry("$asset/bin/$name.exe")
            $exe = Join-Path $destination "$name.exe"
            [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $exe)
            if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ine $expectedTools[$name]) {
                throw "$name bytes differ from the approved executable."
            }
        }
        $license = $zip.GetEntry("$asset/LICENSE")
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($license, (Join-Path $evidence 'LICENSE'))
    } finally { $zip.Dispose() }
    foreach ($name in $expectedTools.Keys) {
        $exe = Join-Path $destination "$name.exe"
        $version = & $exe -version
        if ($LASTEXITCODE -ne 0 -or $version[0] -cnotlike "$name version 8.1.1-full_build-www.gyan.dev *") {
            throw "$name did not identify itself as the approved version."
        }
        $receipt.tools[$name] = @{ sha256 = $expectedTools[$name]; version = $version[0] }
    }
    Add-Content -LiteralPath $PathFile -Value $destination -Encoding utf8NoBOM
    $receipt.status = 'READY'
} catch {
    $receipt.status = 'REFUSED'
    $receipt.failure = $_.Exception.Message
    throw
} finally { Save-Receipt }
