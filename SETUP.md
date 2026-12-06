# Mixtape Profile README Setup

This repository generates a self-contained **Mixtape / Cassette** GitHub profile README for `somesh-opps` using zero external dependencies or third-party image services.

## 1. Repository Setup

1. Ensure this repository is named **`somesh-opps/somesh-opps`** (matching your GitHub username) and is **Public** so GitHub displays `README.md` on your profile page.
2. Push all files (`assets/*.svg`, `profileimage.jpeg`, `scripts/generate.mjs`, `.github/workflows/update.yml`, `README.md`, `SETUP.md`) to the `main` branch:
   ```bash
   git add .
   git commit -m "feat: add mixtape cassette profile README"
   git push origin main
   ```

## 2. Enable GitHub Actions Write Permissions

1. Open your repository on GitHub and go to **Settings → Actions → General**.
2. Scroll down to **Workflow permissions**.
3. Select **Read and write permissions** (the workflow also declares `permissions: contents: write`), then click **Save**.

## 3. Run the Workflow for the First Time

1. Go to the **Actions** tab in your repository.
2. Select **Update Mixtape Profile SVGs** from the left sidebar.
3. Click **Run workflow → Run workflow** to trigger a manual run.
4. Once finished, the workflow fetches your live profile data, repo stars, language bytes, and 52-week contribution calendar using `GITHUB_TOKEN`, embeds your committed `profileimage.jpeg`, regenerates `assets/*.svg`, and commits any changes automatically. Thereafter, it runs daily at `02:00 UTC`.

## 4. Running Locally

Requirements: Node.js 18+ (no `npm install` needed).

- Generate SVGs using live GitHub data:
  ```bash
  GITHUB_TOKEN=your_pat_here node scripts/generate.mjs
  ```
- Generate SVGs offline using the built-in fallback sample data:
  ```bash
  node scripts/generate.mjs --sample
  ```
