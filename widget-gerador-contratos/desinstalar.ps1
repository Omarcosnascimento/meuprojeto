$ErrorActionPreference = 'SilentlyContinue'
Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Gerador de Contratos.lnk')
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'Gerador de Contratos.lnk')
Remove-Item (Join-Path $env:LOCALAPPDATA 'ClickCriativo\GeradorContratos') -Recurse -Force
Write-Host 'Atalhos e arquivos do app removidos.' -ForegroundColor Green
Write-Host 'Os clientes salvos continuam guardados no navegador (use Backup antes, se quiser apagar tudo).'
