<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/K1VPN/.github/main/assets/k1vpn-wordmark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/K1VPN/.github/main/assets/k1vpn-wordmark-light.png" />
    <img src="https://raw.githubusercontent.com/K1VPN/.github/main/assets/k1vpn-wordmark-light.png" alt="K1VPN® full logo" width="520" />
  </picture>
  <h1>K1VPN for Linux</h1>
  <p><strong>The official K1VPN desktop client for Linux.</strong></p>
  <p>A WireGuard VPN app with full-tunnel routing, in-tunnel DNS and an optional kill switch.</p>
  <p>
    <a href="https://github.com/K1VPN/k1vpn-linux/actions/workflows/ci.yml"><img src="https://github.com/K1VPN/k1vpn-linux/actions/workflows/ci.yml/badge.svg?branch=main" alt="Build status"></a>
    <a href="https://www.bestpractices.dev/projects/17443"><img src="https://www.bestpractices.dev/projects/17443/badge" alt="OpenSSF Best Practices"></a>
    <a href="LICENSE">GPL-3.0-only</a>
    · <a href="https://k1vpn.com/en/">K1VPN</a>
  </p>
</div>

K1VPN for Linux lets K1VPN subscribers choose a VPN server, connect through
WireGuard and check the public IP address used by the connection. The interface
is available in English and Greek.

## Features

- Full-tunnel WireGuard connections through the K1VPN network.
- DNS requests routed through the VPN tunnel.
- Optional kill switch to block internet traffic outside the VPN while connected.
- Server favorites and automatic connection preferences.
- Public IP status and desktop tray controls.
- Credential storage through the desktop keyring when the system provides it.

## Install on Debian and Ubuntu

The recommended way to install K1VPN is the signed `.deb` package from the
K1VPN update server. You do not need any Linux knowledge beyond copying and
pasting the commands below. A K1VPN account is required to sign in.

**Supported systems:** Debian 13 and Ubuntu 24.04 LTS or newer, 64-bit (amd64)
with a desktop environment.

### Step 1: Open a terminal

Press `Ctrl` + `Alt` + `T`, or open the applications menu and search for
**Terminal**. A window with a text prompt opens. You will paste the commands
below into it and press `Enter` after each block.

### Step 2: Add the K1VPN repository

Paste this block. The system may ask for your password. The password is not
shown while you type, which is normal.

```sh
sudo apt update
sudo apt install -y curl
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSL https://updates.k1vpn.com/linux/k1vpn-archive-keyring.asc -o /etc/apt/keyrings/k1vpn-archive-keyring.asc
sudo curl -fsSL https://updates.k1vpn.com/linux/k1vpn.sources -o /etc/apt/sources.list.d/k1vpn.sources
```

This downloads K1VPN's public signing key and the address of its package
repository. Your system uses the key to check that every K1VPN package is
genuine and unchanged.

### Step 3: Install K1VPN

```sh
sudo apt update
sudo apt install k1vpn
```

The installer adds required tools such as `wireguard-tools` and starts the
K1VPN background service. K1VPN uses the desktop's existing DNS integration
through NetworkManager or systemd-resolved.

### Step 4: Open K1VPN

Open the applications menu, search for **K1VPN** and start it. Sign in with your
K1VPN account, choose a server and connect.

K1VPN controls the network connection through its background service, so it
does not ask for an administrator password when you connect. This works in your
normal desktop session. It does not work over SSH or from a locked session.

> [!IMPORTANT]
> We recommend not running two VPN clients at the same time. Using more than
> one VPN can reduce the protection K1VPN provides against DNS leaks and weaken
> the kill switch.

### Updates

K1VPN updates arrive through the normal system update. Run this at any time, or
use your system's software updater:

```sh
sudo apt update && sudo apt upgrade
```

> [!NOTE]
> We recommend quitting K1VPN before you update it.

### Check the signing key (optional)

The K1VPN release signing key fingerprint is:

```
9D9F 1324 AE9E 65C3 AB6D  D6A6 7434 D9F3 6897 86A5
```

To compare it with the key you downloaded:

```sh
gpg --show-keys --with-fingerprint /etc/apt/keyrings/k1vpn-archive-keyring.asc
```

### Download the package manually (optional)

You can also download the package and its signature directly. Installing this
way does not give you automatic updates.

```sh
curl -fsSLO https://updates.k1vpn.com/linux/k1vpn-archive-keyring.asc
curl -fsSLO https://updates.k1vpn.com/linux/pool/main/k/k1vpn/k1vpn_1.0.2_amd64.deb
curl -fsSLO https://updates.k1vpn.com/linux/pool/main/k/k1vpn/k1vpn_1.0.2_amd64.deb.asc
gpg --import k1vpn-archive-keyring.asc
gpg --verify k1vpn_1.0.2_amd64.deb.asc k1vpn_1.0.2_amd64.deb
sudo apt install ./k1vpn_1.0.2_amd64.deb
```

`gpg --verify` must report a good signature from `K1VPN LLC (Release signing)`.

### Remove K1VPN

Disconnect in the app first if you can. Removing the package also stops the VPN
and restores your normal network settings.

```sh
sudo apt remove k1vpn
```

To also delete the service data, use `sudo apt purge k1vpn` instead. To stop
receiving K1VPN updates and remove the repository as well:

```sh
sudo rm /etc/apt/sources.list.d/k1vpn.sources /etc/apt/keyrings/k1vpn-archive-keyring.asc
sudo apt update
```

### If something gets stuck

**No internet after K1VPN stopped working or lost its connection.** With the
kill switch on, K1VPN deliberately blocks all traffic outside the VPN. If the
connection drops and the app cannot recover, you can release it from a
terminal. These commands run on your own computer and do not need internet.
Try each step in order and test your internet after each one.

1. Disconnect in the app, or stop the K1VPN service. This removes the VPN and
   the kill switch:

   ```sh
   sudo systemctl stop k1vpnd
   ```

2. If the network is still blocked or the app says recovery is required, run
   the cleanup tool while the service is stopped, then start the service again:

   ```sh
   sudo /usr/lib/k1vpn/k1vpnd --remove-system-tunnel
   sudo systemctl start k1vpnd
   ```

3. As a last resort, remove the package. This also works without internet:

   ```sh
   sudo apt remove k1vpn
   ```

You can install K1VPN again afterwards.

**Other problems:**

- **The installer says the K1VPN Snap must be removed.** The Snap and the
  `.deb` package cannot be installed together. Remove the Snap with
  `sudo snap remove --purge k1vpn` and install the `.deb` again.
- **K1VPN reports that VPN DNS is unavailable.** On a desktop with custom
  DNS settings, check that NetworkManager manages `/etc/resolv.conf` or that
  `systemd-resolved` is active and `resolvectl status` shows
  `resolv.conf mode: stub`.
- **K1VPN reports a service error.** Check the service with
  `systemctl status k1vpnd` and restart it with `sudo systemctl restart k1vpnd`.
- **Something else is wrong.** [Open an issue](https://github.com/K1VPN/k1vpn-linux/issues)
  and describe what you see. Do not include passwords, account details or
  private keys.

## Install the Snap from source (advanced)

The official Snap Store listing is not available yet. If you prefer Snap, you
can build the Snap yourself (see [Build from source](#build-from-source)) and
install the local file. A locally built Snap does not receive Snap Store
updates. Do not install the Snap and the `.deb` package at the same time.

```sh
sudo snap install --dangerous ./k1vpn_1.0.0_amd64.snap
```

A locally installed Snap does not get the Store's approved permissions, so
K1VPN will show a **Copy command** button on first launch. Copy the command from
the app, paste it into a terminal and run it. It connects K1VPN's network and
firewall interfaces and restarts its VPN service. The system may ask you to
authenticate as an administrator.

```sh
sudo snap connect k1vpn:network-control && sudo snap connect k1vpn:firewall-control && sudo snap connect k1vpn:k1vpn-polkit :polkit && sudo snap restart k1vpn.k1vpnd
```

Run this only if the K1VPN app asks for these permissions. Return to the app
after the command completes, then try connecting again.

### Remove the Snap

Disconnect in the app first if you can. Removing the Snap stops the VPN service
and its network changes. `--purge` also deletes the saved sign-in and settings,
and skips the automatic backup snapshot.

```sh
sudo snap remove --purge k1vpn
```

### If the Snap gets stuck

If you have no internet after K1VPN stopped working or lost its connection,
stop the service. This removes the VPN and the kill switch. These commands run
on your own computer and do not need internet.

```sh
sudo snap stop k1vpn.k1vpnd
```

Test your internet. If it still does not work, remove the Snap with the command
above. You can start the service again with `sudo snap start k1vpn.k1vpnd`.

## Build from source

Builds target Linux amd64 and require Node.js 26.13.0, npm 12.2.1 and stable
Rust. The Snap build also needs Snapcraft and initialized LXD.

```sh
nvm install && nvm use
npm install --global npm@12.2.1
npm ci
npm run package:deb -- 1.0.2  # Debian package, written to release/
npm run package:snap          # Snap package, written to the project folder
```

To run the project checks:

```sh
npm run build
cargo test --locked --manifest-path daemon/Cargo.toml
```

Custom builds require a client key for public IP display.

## Project links

- [K1VPN website](https://k1vpn.com/en/)
- [K1VPN Linux app guide](https://k1vpn.com/en/support/k1vpn-new-app-guide/)
- [Report a bug](https://github.com/K1VPN/k1vpn-linux/issues)
- [Security policy](SECURITY.md)
- [Contributing](CONTRIBUTING.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [License](LICENSE) · [Trademarks](TRADEMARKS.md)
