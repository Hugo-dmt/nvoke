Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
electronExe = currentDir & "\node_modules\electron\dist\electron.exe"

WshShell.CurrentDirectory = currentDir

If fso.FileExists(electronExe) Then
    WshShell.Run """" & electronExe & """ """ & currentDir & """", 1, False
Else
    WshShell.Run "cmd /c cd /d """ & currentDir & """ && npx electron .", 0, False
End If
