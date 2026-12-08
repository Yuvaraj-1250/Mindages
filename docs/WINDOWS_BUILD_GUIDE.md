# Windows 10/11 Build & Release Guide

## 1. Prerequisites (Windows 10 / Windows 11 x64)

Install the following tools on your Windows build machine:

1. **Node.js LTS (v20.x recommended):** https://nodejs.org/
2. **Rust Stable Toolchain (MSVC target):** https://rustup.rs/
   - Ensure target `x86_64-pc-windows-msvc` is active.
3. **Visual Studio Build Tools 2022:**
   - Select workload **"Desktop development with C++"** (includes MSVC v143, Windows 10/11 SDK).
4. **WebView2 Runtime:** Pre-installed on Windows 11; on Windows 10, install the Evergreen Standalone Installer from Microsoft.
5. **Git for Windows:** https://git-scm.com/download/win

Verify your environment in PowerShell:

```powershell
node -v
npm -v
rustc --version
cargo --version
git --version
```

## 2. Install Dependencies & Run Tests

```powershell
# 1. Unzip or clone MindPages and enter the directory
cd MindPages

# 2. Run the zero-dependency core engine test suite
node --test tests/engine.test.mjs

# 3. Install frontend dependencies
npm install

# 4. Run TypeScript type check
npx tsc --noEmit

# 5. Run Rust backend unit tests
cd src-tauri
cargo test
cd ..
```

## 3. Development Mode (Tauri Desktop Window)

```powershell
npm run tauri dev
```

This starts Vite on `http://localhost:1420` and launches the native MindPages Tauri 2 desktop window.

## 4. Production Build (NSIS `.exe` and MSI Installers)

```powershell
# Build frontend + Rust release binary + Windows installers
npm run tauri build
```

Expected Tauri output paths:
- `src-tauri/target/release/bundle/nsis/MindPages_0.1.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/MindPages_0.1.0_x64_en-US.msi`

Assemble the structured `release/` folder and generate SHA-256 checksums:

```powershell
New-Item -ItemType Directory -Force -Path release
Copy-Item "src-tauri\target\release\bundle\nsis\*setup.exe" "release\MindPages_Setup.exe"
Copy-Item "src-tauri\target\release\bundle\msi\*.msi" "release\MindPages.msi"
Get-FileHash release\MindPages_Setup.exe, release\MindPages.msi -Algorithm SHA256 |
  Format-Table Hash, Path -AutoSize | Out-File -Encoding utf8 release\checksums.txt
```

## 5. Optional Code Signing

If you hold a valid Windows Authenticode certificate (EV or OV `.pfx` or hardware token):

```powershell
signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /a release\MindPages_Setup.exe
signtool verify /pa release\MindPages_Setup.exe
```

If unsigned, Windows SmartScreen will display an "Unknown publisher" warning on first launch. Do not distribute unsigned builds as signed releases.

## 6. Clean Windows Verification Checklist

Before marking a release complete, verify on a clean Windows 10/11 VM:

- [ ] Run `MindPages_Setup.exe`, verify Start Menu shortcut and `.mpages` file association.
- [ ] Launch MindPages offline (disconnect network).
- [ ] Create project, add multiple pages, switch between all 10 structures.
- [ ] Add rich text, LaTeX equation, image, floating object, boundary, zone, and task dates.
- [ ] Save `.mpages`, close app, double-click `.mpages` to reopen.
- [ ] Import and export OPML; export PDF Mode A and Mode B.
- [ ] Verify autosave recovery after forced process termination.
- [ ] Uninstall via Windows Settings and verify user `.mpages` project files remain intact.
