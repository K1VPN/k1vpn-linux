import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [archive] = process.argv.slice(2)
assert.ok(archive?.endsWith('.deb') && process.argv.length === 3, 'Pass one Debian package')

function dpkg(...args) {
  return execFileSync('dpkg-deb', args, { encoding: 'utf8' })
}

assert.equal(dpkg('--field', archive, 'Package').trim(), 'k1vpn')
assert.equal(dpkg('--field', archive, 'Architecture').trim(), 'amd64')
for (const field of ['Pre-Depends', 'Depends', 'Recommends']) {
  assert.doesNotMatch(dpkg('--field', archive, field), /\b(?:systemd-resolved|network-manager)\b/)
}
const listing = dpkg('--contents', archive)
for (const path of [
  'usr/lib/k1vpn/k1vpnd',
  'usr/lib/k1vpn/resources/app.asar',
  'usr/lib/systemd/system/k1vpnd.service',
  'usr/share/polkit-1/actions/com.k1vpn.policy',
  'usr/share/applications/k1vpn.desktop'
]) {
  assert.ok(listing.split('\n').some(line => line.endsWith(` ./${path}`)), `Missing ${path}`)
}
assert.match(listing, /^-rwsr-xr-x root\/root\s+.* \.\/usr\/lib\/k1vpn\/chrome-sandbox$/m)
assert.match(listing, /^lrwxrwxrwx root\/root\s+.* \.\/usr\/bin\/k1vpn -> \.\.\/lib\/k1vpn\/k1vpn$/m)
assert.doesNotMatch(listing, /(?:^|\/)(?:\.env(?:[./\s]|$)|credentials\.dat|k1vpn0\.conf|app-update\.yml)/m)

const control = mkdtempSync(join(tmpdir(), 'k1vpn-deb-control-'))
try {
  dpkg('--control', archive, control)
  for (const script of ['preinst', 'postinst', 'prerm', 'postrm']) {
    const file = join(control, script)
    assert.equal(statSync(file).mode & 0o777, 0o755)
    assert.match(readFileSync(file, 'utf8'), /^#!\/bin\/sh\n/)
    execFileSync('sh', ['-n', file])
  }
} finally {
  rmSync(control, { recursive: true, force: true })
}
console.log('Verified Debian payload, sandbox helper, and maintainer scripts.')
