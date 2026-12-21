# Roddy Theater – Bitfocus Companion Setup

This repository contains our Bitfocus Companion configuration exports (compressed, JSON, and YAML), deck descriptions, and a **pre-built, pre-patched dev version** of `companion-module-devcore-mixingstation`.

No `yarn`, Node.js, or manual building is required — just clone, install Companion, and point it at this folder.

## Why This Uses a Dev Module (Read First)

We run a locally patched dev build of `companion-module-devcore-mixingstation` instead of the standard store version (`v2.0.2`).

On large configs (200+ pages), Companion's `@companion-module/base` SDK hits a hard **5-second IPC timeout** during the `upgradedItems` startup step (`Error: Call timed out`). Our config takes ~6.2 seconds to finish that step, which puts the unmodified store module into an infinite bootloop. The bundled dev module raises the timeout for `upgradedItems` to **2 minutes (120000 ms)** while leaving all other timeouts unchanged.

> **Do not switch the Mixing Station connection back to `v2.0.2`** until an upstream fix lands in `@companion-module/base`.

---

## What's in This Repo

- **Compressed `.companionconfig`** — use this file for standard imports into Companion.
- **JSON & YAML `.companionconfig`** — readable backup formats for inspecting or diffing changes.
- **Deck descriptions `.txt`** — quick reference notes for our Stream Deck setup.
- **`companion-module-devcore-mixingstation/`** — pre-built, pre-patched dev module (`companion/`, `dist/`, `node_modules/`, `package.json`, `LICENSE`).

---

## Prerequisites

- **Git**
- **Bitfocus Companion `5.1.5`**
- **Mixing Station `3.3.0`**

---

## Setup Instructions

### 1. Clone This Repository

Open a terminal in the folder where you want the project to live (avoid putting it directly in your home folder root), then clone it:

```bash
git clone https://github.com/Baylor-Roddy-Theater/Roddy-Bitfocus-Companion.git
cd Roddy-Bitfocus-Companion
```

### 2. Install Bitfocus Companion v5.1.5

1. Download and install **Bitfocus Companion v5.1.5** from the official Bitfocus downloads page.
2. Open the **Companion Launcher**.

### 3. Enable Developer Mode & Set the Module Path

1. In the **Companion Launcher**, click the **gear icon (Settings)** in the top right.
2. Turn on **Developer Mode** (if shown on your version).
3. Set **Developer modules path** to the **root folder of this cloned repo** (`<FULL_PATH_TO>/Roddy-Bitfocus-Companion`).
   - **Important:** Point it at the *repo root folder* containing `companion-module-devcore-mixingstation`, **not** inside `companion-module-devcore-mixingstation` itself.
4. **Fully quit and reopen** Companion so it scans and loads the dev module.

### 4. Import the Config

1. Click **Launch GUI** in the Companion Launcher to open the web interface (`http://127.0.0.1:8000` by default).
2. Go to the **Import / Export** tab.
3. Import the **compressed `.companionconfig`** file from this repo (choose full replace if setting up a fresh machine).

### 5. Confirm Mixing Station Is Using the Dev Version

1. Go to the **Connections** tab in Companion.
2. Click the **Mixing Station** connection.
3. Check the **Module Version** dropdown:
   - It **must** say **`dev`** (e.g., `2.0.3` / `dev`).
   - If it shows `v2.0.2` or any non-dev store release, switch it to **`dev`** and click **Save**.
4. Wait ~10 seconds for startup to complete, and confirm the connection stays green (**OK / Connected**) without restarting.

---

## Troubleshooting

- **Module is bootlooping (`Error: Call timed out` in logs):**
  - Confirm the Mixing Station connection is set to **`dev`**, not `v2.0.2`.
  - Make sure `companion-module-devcore-mixingstation/node_modules/@companion-module/base/dist/host-api/ipc-wrapper.js` is present (and wasn't skipped when cloning).
- **`dev` option doesn't appear in the Module Version dropdown:**
  - Verify **Developer modules path** points to the **parent folder** containing `companion-module-devcore-mixingstation`.
  - Confirm `companion-module-devcore-mixingstation/dist/main.js` exists, then fully quit and reopen Companion.
