[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('candidate', 'baseline')]
    [string] $Mode,
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[0-9a-f]{40}$')]
    [string] $SubjectSha,
    [Parameter(Mandatory = $true)]
    [string] $ControlRoot,
    [Parameter(Mandatory = $true)]
    [string] $JobRoot
)

$ErrorActionPreference = 'Stop'
# The Python helper records and compares the actual subject exit. It exits zero
# only for a qualified candidate; baseline always exits 1, even when its expectation matches.
$PSNativeCommandUseErrorActionPreference = $false
& python -B (Join-Path $PSScriptRoot 'windows_qualification.py') --mode $Mode --subject $SubjectSha --control-root $ControlRoot --job-root $JobRoot
exit $LASTEXITCODE
