' ===========================================================
'  BRAINZ launcher — double-click to open the dashboard.
'  Starts the local server HIDDEN (no terminal, no VS Code)
'  then opens it as a chromeless, maximized app window.
'  Close the window (Alt+F4) to hide it; run "Stop BRAINZ.cmd"
'  to shut the server down.
' ===========================================================
Option Explicit
Dim sh, fso, base, url, node, args, chrome, edge

Set sh  = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
url  = "http://127.0.0.1:4317"

' --- locate node (PATH first, then the standard install path) ---
node = "node"
If fso.FileExists("C:\Program Files\nodejs\node.exe") Then
    node = """C:\Program Files\nodejs\node.exe"""
End If

' --- start the server hidden (window style 0 = invisible) ---
' Harmless if it is already running: the second instance just exits.
sh.CurrentDirectory = base & "\dashboard"
sh.Run node & " server.js", 0, False

' give it a moment to bind the port
WScript.Sleep 1800

' --- open a clean, maximized app window (no tabs, no address bar) ---
args   = " --app=" & url & " --start-maximized"
chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
edge   = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

If fso.FileExists(chrome) Then
    sh.Run """" & chrome & """" & args, 1, False
ElseIf fso.FileExists(edge) Then
    sh.Run """" & edge & """" & args, 1, False
Else
    ' last resort: whatever the default browser is
    sh.Run url, 1, False
End If
