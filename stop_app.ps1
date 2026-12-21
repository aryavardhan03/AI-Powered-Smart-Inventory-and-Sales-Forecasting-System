Write-Host "Closing Smart Inventory browser tab and stopping servers..." -ForegroundColor Yellow

# 1. Signal React tab to clear session and update title
try {
    Invoke-RestMethod -Uri "http://localhost:8000/api/system/shutdown" -Method Post -TimeoutSec 2 -ErrorAction SilentlyContinue | Out-Null
    Start-Sleep -Milliseconds 1100
} catch {}

# 2. Locate and close the exact Smart Inventory browser tab via Windows UI Automation
try {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes -ErrorAction SilentlyContinue
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class Win32TabCloser {
    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@ -ErrorAction SilentlyContinue

    $wshell = New-Object -ComObject WScript.Shell
    $tabCondition = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
        [System.Windows.Automation.ControlType]::TabItem
    )

    $browserProcs = Get-Process -Name "msedge","chrome","brave","opera","firefox" -ErrorAction SilentlyContinue |
        Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }

    foreach ($proc in $browserProcs) {
        $winElem = [System.Windows.Automation.AutomationElement]::FromHandle($proc.MainWindowHandle)
        if ($null -eq $winElem) { continue }

        $tabs = $winElem.FindAll([System.Windows.Automation.TreeScope]::Descendants, $tabCondition)
        $matched = $false

        foreach ($tab in $tabs) {
            $tName = $tab.Current.Name
            if ($tName -like "*Smart Inventory*" -or $tName -like "*CLOSING_SMART_INVENTORY*" -or $tName -like "*localhost:5173*") {
                try {
                    $sel = $tab.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
                    $sel.Select()
                } catch {}
                [Win32TabCloser]::ShowWindow($proc.MainWindowHandle, 9) | Out-Null
                [Win32TabCloser]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
                Start-Sleep -Milliseconds 180
                $wshell.SendKeys("^w")
                Start-Sleep -Milliseconds 150
                $matched = $true
            }
        }

        if (-not $matched -and ($proc.MainWindowTitle -like "*Smart Inventory*" -or $proc.MainWindowTitle -like "*CLOSING_SMART_INVENTORY*")) {
            [Win32TabCloser]::ShowWindow($proc.MainWindowHandle, 9) | Out-Null
            [Win32TabCloser]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
            Start-Sleep -Milliseconds 180
            $wshell.SendKeys("^w")
        }
    }
} catch {}

# 3. Close the spawned FastAPI and React PowerShell windows and free ports 8000 & 5173
$windows = Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object {
    $_.CommandLine -like "*uvicorn app.main:app*" -or $_.CommandLine -like "*npm run dev*"
}
foreach ($w in $windows) {
    taskkill /F /T /PID $w.ProcessId 2>$null | Out-Null
}

Get-NetTCPConnection -LocalPort 8000,5173 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique |
    ForEach-Object { taskkill /F /T /PID $_ 2>$null | Out-Null }

Write-Host "Browser tab closed and all Smart Inventory servers stopped cleanly." -ForegroundColor Green