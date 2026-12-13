; Installer hooks for the Windows installer (NSIS).
;
; An uninstall stops the shared engine service and turns off its start at
; login before the application's files go (D542). The application does both
; when it is started with --stop-engine-service, because it knows where the
; engine is installed. The engine and the person's data stay. An update runs
; the old uninstaller with /UPDATE; the engine service then goes on running.

!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
    nsExec::Exec '"$INSTDIR\${MAINBINARYNAME}.exe" --stop-engine-service'
    Pop $0
  ${EndIf}
!macroend
