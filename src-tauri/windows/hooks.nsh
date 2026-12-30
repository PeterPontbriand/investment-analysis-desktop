; Header text layout. The standard setup indents the subtitle under the title and lets both lines run to the
; edge of the window. This aligns the left edges of the two lines and ends them as far from the right edge as the
; header icon (windows/header.bmp) is from the left edge: 27 pixels. A window position is in client pixels.
Function IAHeaderLayout
  System::Alloc 16
  Pop $0
  GetDlgItem $1 $HWNDPARENT 1037
  GetDlgItem $2 $HWNDPARENT 1038
  System::Call 'user32::GetWindowRect(p $1, p $0)'
  System::Call 'user32::MapWindowPoints(p 0, p $HWNDPARENT, p $0, i 2)'
  System::Call '*$0(i .r3, i .r4, i .r5, i .r6)'
  System::Call 'user32::GetWindowRect(p $2, p $0)'
  System::Call 'user32::MapWindowPoints(p 0, p $HWNDPARENT, p $0, i 2)'
  System::Call '*$0(i .r7, i .r8, i .r9, i .r11)'
  System::Call 'user32::GetClientRect(p $HWNDPARENT, p $0)'
  System::Call '*$0(i, i, i .r12, i)'
  IntOp $R3 $R2 - 27
  IntOp $R4 $R3 - $3
  IntOp $R5 $6 - $4
  IntOp $R6 $R1 - $8
  System::Call 'user32::SetWindowPos(p $1, p 0, i $3, i $4, i $R4, i $R5, i 0x14)'
  System::Call 'user32::SetWindowPos(p $2, p 0, i $3, i $8, i $R4, i $R6, i 0x14)'
  System::Free $0
FunctionEnd

!define MUI_CUSTOMFUNCTION_GUIINIT IAHeaderLayout
