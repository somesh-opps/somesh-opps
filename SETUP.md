# Pixel Room Profile README Setup

This repository generates a self-contained **Pixel Room** GitHub profile README for `somesh-opps` using zero external image services or heavy dependencies.

## 1. Repository Setup

1. Ensure this repository is named **`somesh-opps/somesh-opps`** (matching your GitHub username) and is **Public** so GitHub renders `README.md` on your profile.
2. Commit and push all files (`assets/*.svg`, `profileimage.jpeg`, `scripts/generate.mjs`, `.github/workflows/update.yml`, `README.md`, `SETUP.md`) to `main`:
   ```bash
   git add .
   git commit -m "feat: add pixel room profile README"
   git push origin main
   ```

## 2. Enable GitHub Actions Write Permissions

1. Open your repository on GitHub and go to **Settings → Actions → General**.
2. Under **Workflow permissions**, select **Read and write permissions** (the workflow also sets `permissions: contents: write`) and click **Save**.

## 3. First Workflow Run

1. Open the **Actions** tab and select **Refresh Pixel Room Profile**.
2. Click **Run workflow → Run workflow**.
3. The workflow fetches live GitHub stats, latest public `PushEvent` commits, top repositories, and current Kolkata weather from Open-Meteo, downscales `profileimage.jpeg` to a 64×64 pixel-art avatar, regenerates all SVGs in `assets/`, and commits any changes. It also runs automatically every 3 hours (`0 */3 * * *`) so the room window weather stays up to date.

## 4. Running Locally

Requirements: Node.js 20+ (no `npm install` needed).

- Generate SVGs using live GitHub + Open-Meteo data:
  ```bash
  GITHUB_TOKEN=your_pat_here node scripts/generate.mjs
  ```
- Generate SVGs offline using the built-in fallback data:
  ```bash
  node scripts/generate.mjs --sample
  ```
