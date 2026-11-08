@echo off
setlocal
cd /d "%~dp0"
echo === VCS - SETUP AND RUN ===
where node >nul 2>nul
if errorlevel 1 (
  winget install --id OpenJS.NodeJS.LTS --exact --source winget --accept-package-agreements --accept-source-agreements
  echo Close this window and run again after installing Node.js.
  goto done
)
where docker >nul 2>nul
if errorlevel 1 (
  winget install --id Docker.DockerDesktop --exact --source winget --accept-package-agreements --accept-source-agreements
  echo Open Docker Desktop, complete WSL setup, restart Windows if needed, then run again.
  goto done
)
node scripts\setup-env.cjs
if errorlevel 1 goto fail
docker info >nul 2>nul
if errorlevel 1 (
  echo Please open Docker Desktop and run this file again when Docker is ready.
  goto done
)
for %%D in (api frontend) do (
  if not exist "%%D\node_modules\.package-lock.json" (
    pushd "%%D"
    call npm ci --no-audit --no-fund
    if errorlevel 1 (
      popd
      goto fail
    )
    popd
  )
)
pushd api
docker compose --env-file .env up -d --wait --wait-timeout 180 mysql
if errorlevel 1 (
  popd
  goto fail
)
node scripts\setup-db.mjs
if errorlevel 1 (
  popd
  goto fail
)
popd
node scripts\run-dev.cjs
if errorlevel 1 goto fail
goto done
:fail
echo Setup failed. Read errors above. No database reset is performed.
:done
pause
