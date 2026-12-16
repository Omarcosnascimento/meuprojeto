# Instala o Gerador de Contratos como um app de janela própria (sem barra do navegador)
$ErrorActionPreference = 'Stop'
$origem  = Split-Path -Parent $MyInvocation.MyCommand.Path
$destino = Join-Path $env:LOCALAPPDATA 'ClickCriativo\GeradorContratos'
New-Item -ItemType Directory -Force -Path $destino | Out-Null
Copy-Item (Join-Path $origem 'Gerador_de_Contratos.html') $destino -Force
Copy-Item (Join-Path $origem 'icone.ico') $destino -Force

# Procura o Edge (já vem no Windows) ou, se não houver, o Chrome
$candidatos = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$navegador = $candidatos | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $navegador) { throw 'Não encontrei o Microsoft Edge nem o Google Chrome neste computador.' }

$html = Join-Path $destino 'Gerador_de_Contratos.html'
$url  = ([System.Uri]$html).AbsoluteUri
$argumentos = "--app=`"$url`" --window-size=1280,820"

$shell = New-Object -ComObject WScript.Shell
$locais = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) '')
)
foreach ($pasta in $locais) {
  $atalho = $shell.CreateShortcut((Join-Path $pasta 'Gerador de Contratos.lnk'))
  $atalho.TargetPath       = $navegador
  $atalho.Arguments        = $argumentos
  $atalho.IconLocation     = (Join-Path $destino 'icone.ico') + ',0'
  $atalho.WorkingDirectory = $destino
  $atalho.Description      = 'Gerador de Contratos - Click Criativo'
  $atalho.Save()
}

Write-Host ''
Write-Host 'Pronto! O atalho "Gerador de Contratos" foi criado na Área de Trabalho e no Menu Iniciar.' -ForegroundColor Green
Write-Host "Navegador usado: $navegador"
Write-Host ''
Write-Host 'Dica: abra o app e clique com o botão direito no ícone da barra de tarefas > "Fixar na barra de tarefas".'
Start-Process -FilePath $navegador -ArgumentList $argumentos
