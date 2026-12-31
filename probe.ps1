$ErrorActionPreference = 'Continue'
New-Item -ItemType Directory out -Force | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class Disp {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmDeviceName; public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
    public int dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput; public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmFormName; public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int a,b,c,d,e,f,g,h; }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool EnumDisplaySettingsW(string n, int i, ref DEVMODE m);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int ChangeDisplaySettingsW(ref DEVMODE m, int f);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
  public static string Modes() { var s = new SortedSet<string>(); var m = new DEVMODE(); m.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE)); for (int i=0; EnumDisplaySettingsW(null, i, ref m); i++) s.Add(m.dmPelsWidth.ToString("0000")+"x"+m.dmPelsHeight+"@"+m.dmDisplayFrequency); return string.Join(" ", s); }
  public static int Set(int w, int h) { var m = new DEVMODE(); m.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE)); EnumDisplaySettingsW(null, -1, ref m); m.dmPelsWidth=w; m.dmPelsHeight=h; m.dmFields = 0x180000; return ChangeDisplaySettingsW(ref m, 0); }
}
'@
"modes: " + [Disp]::Modes()
"set 1920x1080: " + [Disp]::Set(1920,1080)
Start-Sleep 2
[System.Windows.Forms.Screen]::AllScreens | ForEach-Object { "$($_.DeviceName) $($_.Bounds)" }
Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion, CurrentHorizontalResolution | Format-Table -Auto
Get-Process | Where-Object MainWindowTitle | Select-Object Id, ProcessName, MainWindowTitle | Format-Table -Auto
Get-Process | Where-Object { $_.ProcessName -match 'WWAHost|CloudExperienceHost|UserOOBE|oobe|SystemSettings' } | Select-Object Id, ProcessName | Format-Table -Auto
function Shot($name) { $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; $m = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($m); $g.CopyFromScreen($b.X, $b.Y, 0, 0, $m.Size); $m.Save("$PWD/out/$name.png"); $g.Dispose(); $m.Dispose() }
Shot '0-before'
New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE' -Force | Out-Null
Set-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE' DisablePrivacyExperience 1 -Type DWord
Get-Process | Where-Object { $_.ProcessName -match 'WWAHost|CloudExperienceHost|UserOOBEBroker|WebExperienceHost' } | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep 3
Get-Process | Where-Object { $_.ProcessName -match 'WindowsTerminal|conhost|hosted' } | Select-Object Id, ProcessName, MainWindowHandle | Format-Table -Auto
Get-Process | Where-Object { $_.MainWindowTitle -match 'hosted|provision|wsl|terminal|cmd' -or $_.ProcessName -match 'WindowsTerminal|hosted|wsl' } | ForEach-Object { if ($_.MainWindowHandle -ne 0) { [Disp]::ShowWindow($_.MainWindowHandle, 6) } }
Start-Sleep 1; Shot '1-after'
if (Get-StartApps | Where-Object AppID -like 'Microsoft.Paint_*') { Start-Process 'shell:AppsFolder\Microsoft.Paint_8wekyb3d8bbwe!App' } else { Start-Process mspaint }
Start-Sleep 8; Shot '2-paint'
Start-Process notepad; Start-Sleep 5; Shot '3-notepad'
Get-Process | Where-Object MainWindowTitle | Select-Object Id, ProcessName, MainWindowTitle | Format-Table -Auto
Get-Command ffmpeg -ErrorAction SilentlyContinue | ForEach-Object { 'ffmpeg ' + $_.Source }
Get-Command choco -ErrorAction SilentlyContinue | ForEach-Object { 'choco ' + $_.Source }
