import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopDir = path.resolve(__dirname, '..');
const nativeHostDir = path.join(desktopDir, 'native-host');
const buildDir = path.join(nativeHostDir, 'build');
const checkOnly = process.argv.includes('--check');

function findAsioSdkDir() {
  const candidates = [
    process.env.CASE_ASIO_SDK_DIR,
    path.join(nativeHostDir, 'third_party', 'asiosdk', 'common'),
    'C:\\SDKs\\ASIOSDK\\common',
    'C:\\ASIOSDK\\common',
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'asio.h'))) {
      return dir;
    }
  }
  return null;
}

function probeCommand(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

const asioDir = findAsioSdkDir();
if (checkOnly) {
  const report = {
    platform: process.platform,
    win32BuildReady: process.platform === 'win32' && probeCommand('cmake', ['--version']),
    cmakeInstalled: probeCommand('cmake', ['--version']),
    gxxInstalled: probeCommand('g++', ['--version']),
    asioSdkDetected: Boolean(asioDir),
    asioSdkDir: asioDir,
    wasapiExclusiveNoExternalSdkRequired: true,
    staticMsvcRuntimeConfigured: true,
    compiledWorkerPresent: fs.existsSync(
      path.join(desktopDir, 'dist-electron', 'desktop', 'dsp-host', 'CaseNativeDspWorker.js')
    ),
    webDistPresent: fs.existsSync(path.resolve(desktopDir, '..', 'dist', 'index.html')),
  };
  console.log(JSON.stringify(report));
  process.exit(0);
}

if (process.platform !== 'win32') {
  console.log(
    '[C.A.S.E. Desktop] Entorno actual no es Windows (' +
      process.platform +
      '). Compilando validación C++17 de host local + --self-test-json sin generar .exe Windows.'
  );
  fs.mkdirSync(buildDir, { recursive: true });
  const localBin = path.join(buildDir, 'case_native_audio_host');
  execFileSync(
    'g++',
    [
      '-std=c++17',
      '-O2',
      '-Wall',
      '-Wextra',
      '-Werror',
      '-I',
      path.join(nativeHostDir, 'include'),
      path.join(nativeHostDir, 'src', 'engine_core.cpp'),
      path.join(nativeHostDir, 'src', 'main.cpp'),
      '-lpthread',
      '-o',
      localBin,
    ],
    { stdio: 'inherit' }
  );
  const res = execFileSync(localBin, ['--self-test-json'], { encoding: 'utf8' });
  console.log('[C.A.S.E. Desktop] Self-test local OK:', res.trim());
  process.exit(0);
}

if (!probeCommand('cmake', ['--version'])) {
  throw new Error(
    '[C.A.S.E. Desktop] CMake no detectado en PATH. Instalá CMake + MSVC Build Tools para compilar case_native_audio_host.exe en Windows.'
  );
}

const cmakeArgs = ['-S', nativeHostDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Release'];
if (asioDir) {
  console.log('[C.A.S.E. Desktop] Steinberg ASIO SDK detectado en:', asioDir);
  cmakeArgs.push(`-DCASE_ASIO_SDK_DIR=${asioDir}`);
} else {
  console.log(
    '[C.A.S.E. Desktop] Compilando Windows WASAPI Exclusive/Shared + enumerador ASIO sin SDK externo (define CASE_ASIO_SDK_DIR para compilar backend ASIO completo).'
  );
}

execFileSync('cmake', cmakeArgs, { stdio: 'inherit' });
execFileSync('cmake', ['--build', buildDir, '--config', 'Release'], { stdio: 'inherit' });

const builtExe = path.join(buildDir, 'Release', 'case_native_audio_host.exe');
if (fs.existsSync(builtExe)) {
  const res = execFileSync(builtExe, ['--self-test-json'], { encoding: 'utf8' });
  console.log('[C.A.S.E. Desktop] Verificación --self-test-json Windows OK:', res.trim());
} else {
  throw new Error('No se encontró case_native_audio_host.exe tras compilación Release.');
}
