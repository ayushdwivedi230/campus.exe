$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$jobs = [Console]::In.ReadToEnd() | ConvertFrom-Json
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voice.SelectVoice('Microsoft Zira Desktop')
    foreach ($job in $jobs) {
        $voice.Rate = [int]$job.rate
        $voice.SetOutputToWaveFile($job.output)
        $voice.Speak($job.text)
        $voice.SetOutputToNull()
    }
} finally { $voice.Dispose() }

