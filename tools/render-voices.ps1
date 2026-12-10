$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$lines = Get-Content -Raw (Join-Path $PSScriptRoot 'voice-lines.json') | ConvertFrom-Json
$folder = Join-Path $PSScriptRoot '..\public\voice'
New-Item -ItemType Directory -Force $folder | Out-Null
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoice('Microsoft Zira Desktop')
$format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
try {
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $voice.Rate = if ($i -eq 14) { 2 } else { 0 }
        $voice.SetOutputToWaveFile((Join-Path $folder "$i.wav"), $format)
        $voice.Speak($lines[$i])
        $voice.SetOutputToNull()
    }
} finally { $voice.Dispose() }

