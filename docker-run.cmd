@echo off
REM Food eQueue - Docker helper
REM Usage: docker-run.cmd [dev|dev-build|dev-down|prod|prod-build|prod-down|logs-api|logs-web|down]

if "%1"=="" goto dev
if "%1"=="dev" goto dev
if "%1"=="dev-build" goto dev-build
if "%1"=="dev-down" goto dev-down
if "%1"=="prod" goto prod
if "%1"=="prod-build" goto prod-build
if "%1"=="prod-down" goto prod-down
if "%1"=="logs-api" goto logs-api
if "%1"=="logs-web" goto logs-web
if "%1"=="down" goto down-all
goto usage

:dev
REM Dev: hot reload, bind-mounts, debug port 9229, detached
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
goto :eof

:dev-build
REM Dev: same as above but rebuilds images first (use after Dockerfile/package.json changes).
REM -V recreates the anonymous node_modules volumes; without it compose would
REM carry the old node_modules over into the rebuilt container.
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build -V
goto :eof

:dev-down
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
goto :eof

:prod
REM Prod: built static SPA + nginx, detached
docker compose up -d
goto :eof

:prod-build
REM Prod: rebuilds images first
docker compose up -d --build
goto :eof

:prod-down
docker compose down
goto :eof

:down-all
REM Stops both stacks (dev is a separate compose project: food-equeue-dev)
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
docker compose down
goto :eof

:logs-api
REM Add "dev" as 2nd arg for the dev stack: docker-run.cmd logs-api dev
if "%2"=="dev" (docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f api) else (docker compose logs -f api)
goto :eof

:logs-web
if "%2"=="dev" (docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f web) else (docker compose logs -f web)
goto :eof

:usage
echo Usage: docker-run.cmd [dev^|dev-build^|dev-down^|prod^|prod-build^|prod-down^|logs-api^|logs-web^|down]
echo.
echo   dev         Start dev stack (hot reload, ports 3000/5000/5432/9229)
echo   dev-build   Start dev stack, rebuilding images first
echo   dev-down    Stop dev stack
echo   prod        Start prod stack (static SPA via nginx, ports 3000/5000/5432)
echo   prod-build  Start prod stack, rebuilding images first
echo   prod-down   Stop prod stack
echo   down        Stop any running stack
echo   logs-api    Follow API container logs (add "dev" for the dev stack)
echo   logs-web    Follow web container logs (add "dev" for the dev stack)
goto :eof