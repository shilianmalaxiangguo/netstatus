# NetStatus

NetStatus is a lightweight Windows desktop speed test utility built with Tauri 2, React, TypeScript, and Rust.

The first version focuses on one calm dashboard:

* Network Feel Index gauge with pointer motion
* Common page latency checks
* Download throughput checks
* Relay/proxy route checks
* Local test history
* CSV and JSON export

## Development

Install dependencies:

```powershell
npm install
```

Run the desktop app in development:

```powershell
npm run dev
```

Run frontend checks:

```powershell
npm run typecheck
npm run build:frontend
npm audit
```

Run Rust checks on Windows with MSVC Build Tools:

```powershell
cmd /c "call C:\BuildTools\Common7\Tools\VsDevCmd.bat -arch=x64 >nul && set PATH=%USERPROFILE%\.cargo\bin;%PATH% && cargo check --manifest-path src-tauri\Cargo.toml"
```

## Build

Build the Windows app and installers:

```powershell
cmd /c "call C:\BuildTools\Common7\Tools\VsDevCmd.bat -arch=x64 >nul && set PATH=%USERPROFILE%\.cargo\bin;%PATH% && npm run build"
```

Build outputs:

* Portable executable: `src-tauri/target/release/netstatus.exe`
* NSIS installer: `src-tauri/target/release/bundle/nsis/NetStatus_0.1.0_x64-setup.exe`
* MSI installer: `src-tauri/target/release/bundle/msi/NetStatus_0.1.0_x64_en-US.msi`

## Notes

History is stored locally in the app data directory and capped at the latest 500 test runs.
