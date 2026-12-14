"""Private review adapter. Run from a clean, built vercel/ checkout. No upload capability."""
import argparse
import hashlib
import json
import os
import socket
import subprocess
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright


@contextmanager
def local_site():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = str(sock.getsockname()[1])
    origin = "http://127.0.0.1:" + port
    server = subprocess.Popen(
        ["node", "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
        stdout=subprocess.DEVNULL, env={**os.environ, "NEXT_TELEMETRY_DISABLED": "1"})
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError("Local production server stopped")
            try:
                with urlopen(origin + "/research/studio", timeout=2) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError("Local production server unavailable")
        with sync_playwright() as api:
            browser = api.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
            try:
                page = browser.new_page(service_workers="block")
                page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin + "/") else r.abort())
                page.goto(origin + "/research/studio", wait_until="networkidle")
                page.set_default_timeout(8000)
                yield page, origin
            finally:
                browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)


def review(page, source, fields, figures, destination):
    # No requests may leave this context once the content has been provided.
    page.context.set_offline(True)
    page.get_by_label("Import Markdown").set_input_files(source)
    page.locator("fieldset:enabled").wait_for()
    if page.locator("main [role=alert]").count():
        raise ValueError("Markdown import rejected")
    for key, label in [("title", "Title"), ("summary", "Summary"), ("date", "Display date"), ("slug", "URL ending")]:
        page.get_by_label(label).fill(fields[key])
    if figures:
        page.get_by_label("Add images").set_input_files(figures)
    page.get_by_role("button", name="Review privately").click()
    page.locator("article, main [role=alert]").first.wait_for()
    if page.locator("main [role=alert]").count():
        raise ValueError("Review rejected. Check Markdown, figures, fields and URL availability.")
    page.locator("article img").evaluate_all("imgs => Promise.all(imgs.map(img => img.decode()))")
    page.emulate_media(media="screen")
    page.pdf(path=destination / "review.pdf", format="A4", print_background=True,
             margin=dict(top="12mm", bottom="12mm", left="12mm", right="12mm"))
    with page.expect_download() as result:
        page.get_by_role("button", name="Download reviewed file").click()
    release = destination / result.value.suggested_filename
    result.value.save_as(release)
    digest = hashlib.sha256(release.read_bytes()).hexdigest()
    if digest != page.locator("section code").last.inner_text():
        raise RuntimeError("Downloaded bytes differ from preview")
    return release, digest


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("fields", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("figures", type=Path, nargs="*")
    args = parser.parse_args()
    os.umask(0o077)
    for path in [args.source, args.fields, args.output, *args.figures]:
        if path.resolve().is_relative_to(Path.cwd().parent):
            parser.error("Keep all private material outside the checkout.")
    args.output.mkdir(mode=0o700)
    with local_site() as (page, _):
        _, digest = review(page, args.source, json.loads(args.fields.read_text()), args.figures, args.output)
        print("Reviewed SHA-256", digest)
