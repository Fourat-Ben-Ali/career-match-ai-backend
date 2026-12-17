$ErrorActionPreference='Stop'
$root='D:/CareerMatch/ollama-runtime/v0.40.22'
$archive='ollama-linux-amd64.tar.zst'
$expected='6145ff43ff5238ad5ff4ddec271f45ab87e6f068dd6be8c288b95417e78c4bc2'
Set-Location (Join-Path $PSScriptRoot '../..')
New-Item -ItemType Directory -Force -Path $root | Out-Null
$file=Join-Path $root $archive
if (!(Test-Path $file) -or (Get-Item $file).Length -lt 1681162041) {
  curl.exe -fLSs --retry 4 -C - -o $file "https://github.com/ollama/ollama/releases/download/v0.40.22/$archive"
  if ($LASTEXITCODE) { throw 'Download failed. Run again to resume.' }
}
if ((Get-FileHash $file).Hash -ne $expected) { throw 'Invalid Ollama archive checksum.' }
docker build -t careermatch-ollama:lite docker/ollama
if ($LASTEXITCODE) { throw 'Docker build failed.' }
docker run --rm --network none --entrypoint sh --mount "type=bind,source=$root,target=/bundle" careermatch-ollama:lite -ec 'mkdir -p /bundle/runtime && tar --zstd --no-same-owner -xf /bundle/ollama-linux-amd64.tar.zst -C /bundle/runtime && test -x /bundle/runtime/bin/ollama'
if ($LASTEXITCODE) { throw 'Could not unpack the Ollama runtime.' }
Write-Output 'Ollama runtime installed. Start the ollama service using Docker Compose.'
