import { spawnSync } from 'node:child_process'
import { chmod, copyFile, cp, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
if (process.platform !== 'linux' || process.arch !== 'x64') {
  throw new Error('Debian packaging requires Linux amd64')
}

function run(executable, args) {
  const result = spawnSync(executable, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${executable} exited with status ${result.status}`)
}

async function install(source, destination, mode) {
  await mkdir(dirname(destination), { recursive: true })
  await copyFile(source, destination)
  await chmod(destination, mode)
}

async function normalizeModes(directory) {
  await chmod(directory, 0o755)
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) await normalizeModes(path)
    else if (entry.isFile()) await chmod(path, (await stat(path)).mode & 0o111 ? 0o755 : 0o644)
    else throw new Error(`Unexpected Electron payload entry: ${entry.name}`)
  }
}

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
const version = process.argv[2] ?? `${manifest.version}~rc.1-1`
if (process.argv.length > 3 || !/^\d[\d.a-zA-Z+~]*(?:-[\d.a-zA-Z+~]+)?$/.test(version)) {
  throw new Error('Pass one valid Debian package version')
}

await mkdir('release', { recursive: true })
const scratch = await mkdtemp(resolve('release/.deb-build-'))
try {
  run('npm', ['run', 'build'])
  run('node_modules/.bin/electron-builder', [
    '--linux', 'dir', '--x64', '--publish', 'never',
    `--config.directories.output=${join(scratch, 'electron')}`
  ])
  const target = resolve('daemon/target')
  run('cargo', ['build', '--release', '--locked', '--manifest-path', 'daemon/Cargo.toml', '--target-dir', target])

  const root = join(scratch, 'package')
  const app = join(root, 'usr/lib/k1vpn')
  await mkdir(dirname(app), { recursive: true })
  await cp(join(scratch, 'electron/linux-unpacked'), app, { recursive: true })
  await rm(join(app, 'resources/app-update.yml'), { force: true })
  await normalizeModes(app)
  // The host Chromium sandbox helper must be owned by root and setuid.
  // dpkg-deb normalizes ownership for all entries without running as root.
  await chmod(join(app, 'chrome-sandbox'), 0o4755)
  await install(join(target, 'release/k1vpnd'), join(app, 'k1vpnd'), 0o755)

  await mkdir(join(root, 'usr/bin'), { recursive: true })
  await symlink('../lib/k1vpn/k1vpn', join(root, 'usr/bin/k1vpn'))
  await install('packaging/debian/k1vpn.desktop', join(root, 'usr/share/applications/k1vpn.desktop'), 0o644)
  await install('packaging/icons/k1vpn.png', join(root, 'usr/share/icons/hicolor/512x512/apps/k1vpn.png'), 0o644)
  await install('packaging/debian/k1vpnd.service', join(root, 'usr/lib/systemd/system/k1vpnd.service'), 0o644)
  await install('packaging/polkit/com.k1vpn.policy', join(root, 'usr/share/polkit-1/actions/com.k1vpn.policy'), 0o644)
  await install('LICENSE', join(root, 'usr/share/doc/k1vpn/copyright'), 0o644)

  const control = join(root, 'DEBIAN')
  await mkdir(control)
  const template = await readFile('packaging/debian/control', 'utf8')
  await writeFile(join(control, 'control'), template.replace('@VERSION@', version), { mode: 0o644 })
  for (const script of ['preinst', 'postinst', 'prerm', 'postrm']) {
    await install(join('packaging/debian', script), join(control, script), 0o755)
  }

  const filename = `k1vpn_${version}_amd64.deb`
  const archive = join(scratch, filename)
  run('dpkg-deb', ['--build', '--root-owner-group', '-Zzstd', '-z10', '--threads-max=2', root, archive])
  await rename(archive, join('release', filename))
} finally {
  await rm(scratch, { recursive: true, force: true })
}
