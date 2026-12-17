---
change: minor
task: LOOK435
---
Stack scan detects the Xcode layer (project, workspace, root Package.swift, .xcode-version) and the Android SDK layer (gradle files with the Android plugin, compileSdk) as needs layers (F14); they do not change the stack hash.
