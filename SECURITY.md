# Security

Supported version: the latest stable release of K1VPN for Linux.

Report vulnerabilities through GitHub private vulnerability reporting or
the [contact form](https://k1vpn.com/en/contact/). Include the affected version
and reproduction steps.
Do not post vulnerabilities publicly or send credentials or private keys.

## Verifying releases

The Debian package and its APT repository at `https://updates.k1vpn.com/linux/`
are signed with the K1VPN LLC release signing key:

```
9D9F 1324 AE9E 65C3 AB6D  D6A6 7434 D9F3 6897 86A5
```

`apt` verifies the repository signature automatically. To verify a manually
downloaded package, import `k1vpn-archive-keyring.asc` from the repository and
run `gpg --verify k1vpn_<version>_amd64.deb.asc k1vpn_<version>_amd64.deb`.
Compare the key fingerprint with the value above before trusting a key. Report a
suspected key compromise privately, as described above.
