"""End-to-end smoke test. Run from a built vercel/ tree. Only synthetic fixtures."""
import base64
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from PIL import Image

sys.path.insert(0, str(Path("../.agents/skills/research-blog/scripts").resolve()))
from review import local_site, review

fields = {"title": "Quartz sample", "summary": "Synthetic measurements", "date": "2026-01-02", "slug": "quartz-sample"}
marker = "unreleased-synthetic-8c71"
buf = io.BytesIO()
Image.new("RGB", (120, 70), "teal").save(buf, format="PNG")
png = buf.getvalue()
embedded = base64.b64encode(png).decode()


def edit_checks(page, origin):
    assert page.request.get(origin + "/", max_redirects=0).status == 307
    assert page.request.get(origin + "/portfolio").status == 200
    assert page.request.get(origin + "/research/quartz-sample").status == 404
    assert page.request.get(origin + "/research/quartz-sample/0.jpg").status == 404
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.get_by_label("Title").fill("Quartz sample")
    page.get_by_label("Summary").fill(marker)
    body = page.get_by_label("Article · Markdown")
    body.fill("Plain paragraph")
    slug = page.get_by_label("URL ending")
    button = page.get_by_role("button", name="Review privately")
    for invalid in ["../../bad", "studio", "a--b", "%2f", "A", "x?y"]:
        slug.fill(invalid)
        button.click()
        assert "URL" in page.locator("main [role=alert]").inner_text()
    slug.fill("quartz-sample")
    for bad in ["<script>alert(1)</script>", "[test](javascript:alert(1))", "[link](data:text/html,bad)",
                "![bad](https://example.com/leak.png)", "![bad](../x.png)", "![missing](x.png)"]:
        body.fill(bad)
        button.click()
        page.locator("main [role=alert]").wait_for()
        assert not page.locator("article").count()
    body.fill("Test article\n\n![sample](x.png)")
    picker = page.get_by_label("Add images")
    picker.set_input_files({"name":"evil.svg", "mimeType":"image/svg+xml", "buffer":b"<svg/>"})
    assert "PNG" in page.locator("main [role=alert]").inner_text()
    picker.set_input_files({"name":"x.png", "mimeType":"image/png", "buffer":b"<svg/>"})
    button.click()
    assert "filename" in page.locator("main [role=alert]").inner_text()
    page.get_by_role("button", name="Remove").click()
    body.fill("Test article")
    picker.set_input_files({"name":"x.png", "mimeType":"image/png", "buffer":png})
    page.get_by_role("button", name="Insert").click()
    page.wait_for_function("() => document.activeElement.tagName === 'TEXTAREA'")
    page.keyboard.type("Teal rectangle")
    button.click()
    page.get_by_alt_text("Teal rectangle").wait_for()
    assert not page.locator('a[href*="/upload/"]').count()
    first = page.locator("section code").last.inner_text()
    page.get_by_role("button", name="Edit article").click()
    page.get_by_label("Summary").fill("Revised version")
    button.click()
    assert page.locator("section code").last.inner_text() != first
    with page.expect_download():
        page.get_by_role("button", name="Download reviewed file").click()
    assert not page.locator('a[href*="/upload/"]').count()
    page.get_by_role("checkbox").check()
    assert page.get_by_role("link", name="Open GitHub upload").get_attribute("href") == \
        "https://github.com/ChibuikeOD/Portfolio/upload/main/vercel/published"
    assert not [u for u in requests if not u.startswith(("data:", "blob:"))], requests
    assert marker not in page.request.get(origin + "/research").text()
    page.reload(wait_until="networkidle")
    assert not body.input_value() and not page.get_by_label("Summary").input_value()
    print("PASS private entry, paste, image insertion, unsafe inputs, edit invalidation, explicit upload gate, zero requests", flush=True)


def build():
    subprocess.run(["npm", "run", "build"], check=True, env={**os.environ, "NEXT_TELEMETRY_DISABLED": "1"})


with tempfile.TemporaryDirectory() as folder:
    temp = Path(folder)
    source = temp / "sample.md"
    source.write_text("## Results\n\nA **bold** [source](https://example.com).\n\n- sample\n- test\n\n"
                      "|A|B|\n|---|---|\n|1|2|\n\n" + marker + "\n\n![Teal sample][image1]\n\n"
                      "[image1]: <data:image/png;base64," + embedded + ">\n")
    with local_site() as (page, origin):
        edit_checks(page, origin)
        release, digest = review(page, source, fields, [], temp)
        preview = page.locator("article").inner_text()
        assert page.locator("article strong").inner_text() == "bold"
        assert page.locator("article td").count() == 2
        assert page.locator("article li").count() == 2
        assert digest[:16] in release.name and "base64," not in release.read_text()
        assert (temp / "review.pdf").stat().st_size > 1000
        assert not any(marker.encode() in f.read_bytes() for f in Path(".next/server/app").rglob("*") if f.is_file())
        print("PASS private Docs-style import, figure, table, list, PDF, SHA and clean build output", flush=True)
    if "--release" in sys.argv:
        # Copy into a new temporary project. Never stage anything in the source tree.
        work = temp / "site"
        shutil.copytree(Path.cwd(), work, symlinks=True, ignore=shutil.ignore_patterns(".next", ".git", ".env*", "*.tsbuildinfo"))
        os.chdir(work)
        target = Path("published") / release.name
        assert not target.exists()
        shutil.copyfile(release, target)
        build()
        with local_site() as (page, origin):
            page.get_by_label("Title").fill("Quartz sample")
            page.get_by_role("button", name="Review privately").click()
            assert "already exists" in page.locator("main [role=alert]").inner_text()
            page.goto(origin + "/research")
            assert marker not in page.content()
            page.get_by_role("link", name="Quartz sample").click()
            page.locator("article img").wait_for()
            assert page.locator("article").inner_text() == preview
            figure = page.request.get(origin + "/research/quartz-sample/0.jpg")
            assert figure.status == 200 and figure.body() == base64.b64decode(json.loads(release.read_bytes())["images"][0])
            assert page.request.get(origin + "/research/quartz-sample/1.jpg").status == 404
            print("PASS isolated release, duplicate block, homepage, exact article and image", flush=True)
        target.unlink()
        build()
        with local_site() as (page, origin):
            assert page.request.get(origin + "/research/quartz-sample").status == 404
            assert page.request.get(origin + "/research/quartz-sample/0.jpg").status == 404
            assert "Quartz sample" not in page.request.get(origin + "/research").text()
            print("PASS isolated rollback", flush=True)
