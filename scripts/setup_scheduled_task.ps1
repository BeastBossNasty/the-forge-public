$action = New-ScheduledTaskAction -Execute "C:\path\to\the-forge\scripts\start_lead_pipeline.bat"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "your-username"
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskName "Voltage SIO Lead Pipeline" -Action $action -Trigger $trigger -Settings $settings -Description "Polls Meta for leads, pushes to SIO, triggers Forge intelligence processing"
