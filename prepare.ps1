# A clean cloud PC made ready to be looked at: full screen size, no first-run page, no consoles in the way.
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Disp {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmDeviceName; public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
    public int dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput; public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmFormName; public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int a,b,c,d,e,f,g,h; }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool EnumDisplaySettingsW(string n, int i, ref DEVMODE m);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int ChangeDisplaySettingsW(ref DEVMODE m, int f);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, int f, IntPtr e);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool SystemParametersInfoW(int a, int b, string c, int d);
  public static int Set(int w, int h) { var m = new DEVMODE(); m.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE)); EnumDisplaySettingsW(null, -1, ref m); m.dmPelsWidth=w; m.dmPelsHeight=h; m.dmFields = 0x180000; return ChangeDisplaySettingsW(ref m, 0); }
}
'@
"size: " + [Disp]::Set(1920,1080)
New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE' -Force | Out-Null
Set-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE' DisablePrivacyExperience 1 -Type DWord
New-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications' -Force | Out-Null
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications' ToastEnabled 0 -Type DWord
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\AutoplayHandlers' DisableAutoplay 1 -Type DWord -ErrorAction SilentlyContinue
Get-Process | Where-Object { $_.ProcessName -match 'WWAHost|CloudExperienceHost|UserOOBEBroker|WebExperienceHost|wsl$' } | Stop-Process -Force -ErrorAction SilentlyContinue
$w = Get-ChildItem C:\Windows\Web\Wallpaper\Windows\*.jpg -ErrorAction SilentlyContinue | Select-Object -First 1
if ($w) { "wallpaper " + $w.FullName + ' ' + [Disp]::SystemParametersInfoW(20, 0, $w.FullName, 3) }
New-Item 'HKLM:\SOFTWARE\Policies\Microsoft\Edge' -Force | Out-Null
Set-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Edge' HideFirstRunExperience 1 -Type DWord
# The image's half-installed WSL opens a console in front of everything about once a minute, and Windows shows a paging-file notice: neither belongs to the test.
$k = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\wsl.exe'; New-Item $k -Force | Out-Null; Set-ItemProperty $k Debugger 'C:\Windows\System32\systray.exe'
Get-Process SystemPropertiesPerformance, wsl -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep 3
[Disp]::keybd_event(27,0,0,[IntPtr]::Zero); [Disp]::keybd_event(27,0,2,[IntPtr]::Zero); Start-Sleep 1
Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.ProcessName -match 'WindowsTerminal|hosted|wsl|conhost|cmd|powershell|pwsh' } | ForEach-Object { "minimise $($_.ProcessName)"; [void][Disp]::ShowWindow($_.MainWindowHandle, 6) }
