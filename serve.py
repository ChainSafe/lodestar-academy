#!/usr/bin/env python3
"""Build Lodestar Academy and optionally serve the static site."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address, ip_network
from pathlib import Path
import subprocess


ROOT = Path(__file__).resolve().parent
SITE = ROOT / "site"
NETWORKS = tuple(map(ip_network, ("127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")))


def local(host):
    address = ip_address(host)
    return any(address in network for network in NETWORKS)


class Preview(ThreadingHTTPServer):
    def verify_request(self, request, client_address):
        # A machine on the LAN can also have a public interface.
        return local(client_address[0]) and local(request.getsockname()[0])


class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("port", nargs="?", type=int, default=8001)
    parser.add_argument("--lan", action="store_true", help="accept connections from the local network")
    parser.add_argument("--build", action="store_true", help="build site/ and exit")
    args = parser.parse_args()

    trace = subprocess.check_output(
        ["cargo", "run", "--quiet", "--release", "--locked"], cwd=ROOT / "tools" / "leanxmss-trace"
    )
    (SITE / "leanxmss" / "trace.js").write_bytes(trace)
    if args.build:
        return

    host = "0.0.0.0" if args.lan else "127.0.0.1"
    with Preview((host, args.port), partial(NoCache, directory=SITE)) as server:
        print(f"Open http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
