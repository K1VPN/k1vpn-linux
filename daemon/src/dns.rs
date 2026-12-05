//! Tunnel DNS through systemd-resolved's D-Bus API.
//!
//! The settings belong to the tunnel link only; systemd-resolved drops them
//! with the link, so teardown needs no resolver call and no host-wide
//! resolver file is ever edited. zbus avoids sd-bus's abstract debug socket,
//! which the Snap AppArmor policy does not allow binding.

use std::net::IpAddr;
use std::sync::mpsc;
use std::thread;
use std::time::Duration;
use zbus::{Connection, Proxy};

const TIMEOUT: Duration = Duration::from_secs(10);
/// `AF_INET` and `AF_INET6`, as systemd-resolved expects them.
const AF_INET: i32 = 2;
const AF_INET6: i32 = 10;
const SERVICE: &str = "org.freedesktop.resolve1";

fn encode(servers: &[IpAddr]) -> Vec<(i32, Vec<u8>)> {
    servers
        .iter()
        .map(|address| match address {
            IpAddr::V4(ip) => (AF_INET, ip.octets().to_vec()),
            IpAddr::V6(ip) => (AF_INET6, ip.octets().to_vec()),
        })
        .collect()
}

async fn set_link_dns(index: i32, servers: Vec<(i32, Vec<u8>)>) -> zbus::Result<()> {
    let connection = Connection::system().await?;
    let resolved = Proxy::new(
        &connection,
        SERVICE,
        "/org/freedesktop/resolve1",
        "org.freedesktop.resolve1.Manager",
    )
    .await?;
    resolved
        .call::<_, _, ()>("SetLinkDNS", &(index, servers))
        .await?;
    // The "~." routing domain sends every query to the tunnel resolver.
    resolved
        .call::<_, _, ()>("SetLinkDomains", &(index, vec![(".", true)]))
        .await?;
    resolved
        .call::<_, _, ()>("SetLinkDefaultRoute", &(index, true))
        .await
}

async fn check_service() -> zbus::Result<()> {
    let connection = Connection::system().await?;
    let bus = zbus::fdo::DBusProxy::new(&connection).await?;
    let name = zbus::names::BusName::try_from(SERVICE)?;
    if bus.name_has_owner(name).await? {
        Ok(())
    } else {
        Err(zbus::Error::Failure(
            "systemd-resolved is not running".into(),
        ))
    }
}

fn run_dns_request(
    request: impl std::future::Future<Output = zbus::Result<()>> + Send + 'static,
) -> Result<(), ()> {
    let (sender, receiver) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let _ = sender.send(zbus::block_on(request));
    });
    match receiver.recv_timeout(TIMEOUT) {
        Ok(Ok(())) => Ok(()),
        Ok(Err(error)) => {
            eprintln!("k1vpnd: systemd-resolved request failed: {error}");
            Err(())
        }
        Err(_) => {
            eprintln!("k1vpnd: systemd-resolved did not answer in time");
            Err(())
        }
    }
}

pub fn check_available() -> Result<(), ()> {
    run_dns_request(check_service())
}

pub fn uses_system_stub() -> bool {
    std::fs::canonicalize("/etc/resolv.conf").is_ok_and(|path| {
        path == std::path::Path::new("/run/systemd/resolve/stub-resolv.conf")
            || path == std::path::Path::new("/usr/lib/systemd/resolv.conf")
    })
}

pub fn uses_network_manager_file() -> bool {
    let Ok(contents) = std::fs::read_to_string("/etc/resolv.conf") else {
        return false;
    };
    std::fs::read_to_string("/run/NetworkManager/resolv.conf")
        .is_ok_and(|managed| managed == contents)
        && nameservers(&contents).any(|server| server.parse::<IpAddr>().is_ok())
}

/// Accept the resolver file only after NetworkManager has published VPN DNS
/// and removed any competing nameservers. It may publish asynchronously.
pub fn wait_for_tunnel_servers(servers: &[String]) -> bool {
    let deadline = std::time::Instant::now() + Duration::from_secs(2);
    loop {
        if std::fs::read_to_string("/etc/resolv.conf")
            .is_ok_and(|contents| has_only_tunnel_servers(&contents, servers))
        {
            return true;
        }
        if std::time::Instant::now() >= deadline {
            return false;
        }
        thread::sleep(Duration::from_millis(50));
    }
}

fn nameservers(contents: &str) -> impl Iterator<Item = &str> {
    contents.lines().filter_map(|line| {
        let mut words = line.split_whitespace();
        (words.next()? == "nameserver").then_some(words.next().unwrap_or_default())
    })
}

fn has_only_tunnel_servers(contents: &str, servers: &[String]) -> bool {
    let mut nameservers = nameservers(contents).peekable();
    nameservers.peek().is_some()
        && nameservers.all(|server| {
            server.parse::<IpAddr>().is_ok_and(|address| {
                servers
                    .iter()
                    .any(|vpn| vpn.parse::<IpAddr>() == Ok(address))
            })
        })
}

pub fn apply(index: u32, servers: &[IpAddr]) -> Result<(), ()> {
    let index = i32::try_from(index).map_err(|_| ())?;
    run_dns_request(set_link_dns(index, encode(servers)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_both_address_families_for_resolved() {
        let values = encode(&["10.0.0.1".parse().unwrap(), "fd00::1".parse().unwrap()]);
        assert_eq!(values[0], (AF_INET, vec![10, 0, 0, 1]));
        assert_eq!(values[1].0, AF_INET6);
        assert_eq!(values[1].1.len(), 16);
    }

    #[test]
    fn rejects_missing_or_competing_nameservers() {
        let servers = ["10.0.0.1".into(), "fd00::1".into()];
        assert!(has_only_tunnel_servers(
            "# Managed\nnameserver fd00:0::1\n",
            &servers
        ));
        assert!(!has_only_tunnel_servers("# Empty\n", &servers));
        assert!(!has_only_tunnel_servers("nameserver\n", &servers));
        assert!(!has_only_tunnel_servers(
            "nameserver 10.0.0.1\nnameserver 1.1.1.1\n",
            &servers
        ));
    }
}
