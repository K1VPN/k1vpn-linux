# Debian package acceptance tests

Run the checklist on clean amd64 desktop VMs for Debian stable and Ubuntu 24.04. Use a VM console and a snapshot you can restore. For the upgrade test, obtain the signed 1.0.0 package and build 1.0.2 from this source. Copy both packages into each VM.

```sh
npm run package:deb -- '1.0.2'
```

Sign in with a test K1VPN account. Record only pass/fail results and sanitized evidence. Keep credentials, private keys, and raw network captures out of reports.

| Test | Procedure and expected result |
| --- | --- |
| Install | Run `sudo apt install './k1vpn_1.0.2_amd64.deb'`. Check `systemctl is-active k1vpnd`, open K1VPN from the desktop, and check `stat -c '%U %G %a' /usr/lib/k1vpn/chrome-sandbox` reports `root root 4755`. Open the app as a regular user with its normal launcher. |
| Install from the APT repository | On a clean system, follow the README steps to add the K1VPN repository and install the package. `apt update` must fetch `InRelease` from `https://updates.k1vpn.com/linux` without signature warnings. `apt policy k1vpn` must show the candidate version from that repository. Repeat on both Debian and Ubuntu. |
| Debian desktop with NetworkManager DNS | Start with working NetworkManager DNS and no systemd-resolved. Install with default APT settings. Confirm APT leaves the existing resolver setup intact, and DNS and HTTPS work after installation and reboot. Connect without editing DNS settings. Confirm /etc/resolv.conf lists only tunnel nameservers while connected and the previous DNS returns on disconnect. |
| Ubuntu desktop with resolved | Start with working systemd-resolved in stub mode. Install, connect, and disconnect without changing resolver settings. Verify DNS before install, while connected, and after disconnect and reboot. |
| Unmanaged DNS | Use a VM with working DNS and neither supported DNS integration. Confirm the package leaves the system resolver configuration as found, and the VPN refuses to connect without leaving tunnel, routing or firewall state. |
| Sign-in and permissions | Sign in with the test account and verify that the server list loads. Connect in the active desktop session. If the service is unavailable, the UI should report a service error without offering a Snap command. |
| IP and DNS | Record the VM's IP before connecting with `curl -4 https://api.ipify.org`. Connect and repeat. Check `ip route get 1.1.1.1` and `resolvectl status k1vpnd0`. Run `resolvectl flush-caches` with sudo and `getent ahostsv4 example.com` while observing the VM's physical interface with `sudo tcpdump -ni INTERFACE 'port 53 or port 853'`. Replace `INTERFACE` with the VM's actual uplink. DNS queries should use the tunnel. Check IPv6 with `curl -6 https://api64.ipify.org` if the VM has working IPv6 before connection. |
| Kill switch | Enable the kill switch, connect, then disrupt the tunnel with `sudo ip link set k1vpnd0 down`. Fresh curl requests should fail or use a re-established VPN, never show the baseline IP. Use the app to recover or disconnect, then confirm normal networking returns. |
| Disconnect | Use the app's Disconnect action. Confirm baseline IP and DNS return. Check `ip link show k1vpnd0`, `ip -4 rule show`, `ip -6 rule show` and `sudo nft list tables` for remaining K1VPN resources. |
| Suspend and resume | Connect with the kill switch on. Suspend using the VM desktop, resume via the console, and verify VPN traffic resumes or remains blocked until recovery. |
| Reboot | Reboot from the console while connected. Confirm the daemon starts and the machine has normal connectivity or the VPN reconnects as configured. Check for stale tunnel rules and plaintext tunnel configs. |
| Upgrade while connected | Connect with kill switch on. In a separate VM terminal, continuously poll public IP and capture traffic on the uplink for an address used by your probe. Run `sudo apt install './k1vpn_1.0.2_amd64.deb'`. Confirm no probe traffic escapes on the uplink, the VPN IP is retained, and `systemctl is-active k1vpnd` succeeds after the restart. |
| Remove and purge | While connected, run `sudo apt remove k1vpn`. Confirm the original IP, DNS, routes, and firewall state return. Run `sudo apt purge k1vpn` and confirm `/run/k1vpn` and `/var/lib/k1vpn` are absent. User desktop preferences and saved account data are managed by the user. Sign out in the app before removal if these should be cleared. |
| Conflicting installs | With a locally available K1VPN Snap installed in a snapshot, attempt the Debian install. It should refuse before unpacking. In a separate snapshot, install the Debian package first and then introduce the Snap, including while Debian is connected. Confirm the Debian tunnel is withdrawn, a new Debian connection is refused, and the Snap remains usable. |
