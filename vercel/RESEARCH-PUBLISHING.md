# Publish a research note

Keep the master article and its figures in a restricted Google Drive location. The [article studio](https://chibuikesportfolio.vercel.app/research/studio) is a public editor with no upload endpoint. Drafts stay in the current tab. Changes disappear on refresh, so keep your Drive original up to date.

1. In Google Docs choose **File → Download → Markdown (.md)**, then choose **Import Markdown** in Studio. You can also paste Markdown or plain text. Fill in the title, short summary, URL ending and optional display date.
2. For each missing image, add its original PNG, JPEG or WebP. Place your cursor and choose **Insert**, then describe the figure. Existing local Markdown references must match the exact filename. Google Docs exports with embedded base64 images load automatically. Check that each image came through. Markdown can lose complex Docs formatting.
3. Choose **Review privately**. Review the article, dates, figures, alt text, links and URL. Check especially for private links, identifying screenshots and information you do not want public. Return to editing for changes. **Download reviewed file** saves one private JSON containing text and converted images. Nothing has been published.
4. Only when ready to go public, confirm that version and choose **Open GitHub upload**. Sign in with repository write access. Upload just the exact JSON into **vercel/published**. Preserve the filename, including its version suffix. Commit to main or follow any required repository review. The existing Vercel integration builds the site. Check the post and listing once live.

**Treat upload as public immediately.** Branches, draft pull requests and Git history are public. The hash in the filename catches accidental edits. It does not authenticate an author. GitHub permissions control publication. Never upload the source document, private review PDF or unused images.

The date is for display and sorting. Use a new URL for each post. Studio supports headings, lists, emphasis, quotes, code, links and basic tables. HTML, path-based and external images are blocked. Up to 24 images, 12 MiB each, 32 MiB total input and 8 MiB final file. Figures become static JPEGs on white with a longest edge of 2,400 pixels at most.

## Ask for help

For a private preview, give the assistant the specific restricted Drive link and request a review. After reviewing, explicitly identify the version and blog when requesting publication. The [repository skill](../.agents/skills/research-blog/SKILL.md) includes a capability map, offline reviewer and release planner. It uses existing connections. No new app or permission is installed by deploying the website.

## Recovery and testing

A failed build leaves the new release unverified. Check GitHub and Vercel before retrying. For withdrawal, revert just that release in a new commit and verify the article and figures disappear. Prior public copies can persist.

Run these checks from vercel/ using Node 24 and Python with Playwright, Pillow and Chromium. Set CHROMIUM to a local executable if needed. Tests generate synthetic material and stage releases only in a temporary copy.

```sh
npm ci
npm run build
node --test tests/release.test.mjs
python tests/publishing.py --release
```
