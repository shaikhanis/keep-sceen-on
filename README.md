# DEVSPACE

DEVSPACE opens straight into an immersive, VS Code-inspired developer workspace. Six complete workspace scenes rotate automatically every 90–120 seconds, and the browser Screen Wake Lock API keeps the display on while the tab is visible. No login or setup is needed.

## Features

- **Workbench:** activity bar, project explorer, Monaco editor with syntax highlighting, editor tabs and breadcrumbs, integrated terminal, Problems and Output tabs, browser preview, status bar and a minimal title bar.
- **Six scenes:** React Development, JavaScript Development, HTML/CSS Development, API Development, Git Workflow and Debugging Workspace. Each has its own project tree, open tabs, terminal replay, problems, output, preview and sidebar view. Git shows the diff gutter, changes and commit graph. Debugging shows a breakpoint, variables, watch expressions and the call stack.
- **Scene engine:** automatic rotation (random 90–120 s, or a fixed interval), Previous and Next, Pause and Resume, Auto or Manual mode, scene dots and a "Now showing" indicator. Open `/?scene=git` (or `react`, `javascript`, `html-css`, `api`, `debugging`) to start on a specific scene.
- **Motion:** Framer Motion transitions for tabs, panels, sidebar, preview and scene changes. They respect `prefers-reduced-motion` and can be turned off in Settings.
- **Screen Wake Lock:** on by default. It is requested again when the tab becomes visible and can be toggled from the title bar or Settings.
- **Safe by design:** the terminal shows curated sample output and never runs commands. Sample edits are saved only in local storage. There is no fake input, mouse movement or switching between applications.
- **Optional Windows companion (Tauri):** keeps Windows awake while DEVSPACE is open, even when the tab is in the background.

## Technology

- React 19, TypeScript, Vite, Tailwind CSS, React Router, Zustand, Lucide React, Monaco Editor (lazy-loaded, syntax highlighting only) and Framer Motion.
- Tauri 2 and Rust for the optional Windows desktop companion.
- Vercel-ready static frontend build.

## Requirements

- Node.js 20 or newer and npm.
- For the Windows desktop companion: Rust stable with the MSVC Windows target, Visual Studio Build Tools with the C++ desktop workload, and the Windows SDK. Tauri's [prerequisites](https://v2.tauri.app/start/prerequisites/) provide platform-specific setup details.

## Install and run the web app

```powershell
npm install
npm run dev
```

Vite prints a local URL (normally `http://localhost:5173`). The default route opens DEVSPACE; settings live at `/settings`. The DEVSPACE editor and sample data are bundled locally; the sample terminal shows curated output and never executes entered commands. The browser Screen Wake Lock control is independent from scene transitions and only keeps the display awake while the page is visible. Windows Keep Awake remains unavailable until the desktop companion is installed and running.

## Checks and production build

```powershell
npm run lint
npm test
npm run build
```

The static site is emitted to `dist/`. `npm run preview` serves that production build locally.

## Windows companion

The Tauri application runs the same React UI in its own desktop window and starts a companion API bound only to `127.0.0.1:47621`. It is independently launchable; no browser tab is required to maintain a requested power lease.

1. Install the Windows/Tauri prerequisites above.
2. Set `FOCUSFLOW_ALLOWED_ORIGIN` to the exact HTTPS origin that will host your web app if it is not `https://focusflow-pro.vercel.app`. This is a compile-time allowlist value for the companion; origins are never accepted as wildcards.
3. Generate the installer icon and build the NSIS installer:

   ```powershell
   $env:FOCUSFLOW_ALLOWED_ORIGIN = "https://your-project.vercel.app"
   npm run tauri:build
   ```

   The build creates an installer under `src-tauri\target\release\bundle\nsis\`. `npm run tauri:build` generates the required Windows icon files from the checked-in SVG first. For desktop development, use `npm run tauri:dev`.
4. Install and start the companion. In its Settings page, copy the local companion token. Paste it into Settings in the browser app running on the allowlisted origin. The companion stores its random token in its per-user application configuration directory; the web app stores the pasted token only in that browser's local storage.
5. Enable Keep Awake on the dashboard or enable the preference to activate it during focus sessions. Display sleep is the default request. System sleep is separately opt-in. Stop, pause, or complete an automatic focus session to release its request; if the browser closes unexpectedly, the companion's power request expires automatically (at most eight hours).

The HTTP control routes require the per-installation bearer token, validate the exact request schema and browser origin, and reject non-loopback hosts. The status route reports only whether a request is active and its expiry; it is read-only. The companion does not require administrator privileges and does not attempt to override lock screens, organizational policies, or endpoint controls.

## Vercel deployment

1. Push this source to a GitHub repository you own.
2. Import that repository in Vercel. The checked-in `vercel.json` sets the Vite build command and `dist` output directory; no credentials or private environment values are needed for the frontend.
3. If you use a custom Vercel domain, rebuild the Windows companion with `FOCUSFLOW_ALLOWED_ORIGIN` set to that exact origin, then distribute that installer to users of the domain. Vercel preview URLs are not automatically trusted.
4. Verify the production URL and a direct page refresh after deployment.

## GitHub setup

Create a repository in your GitHub account, then add and push this workspace using your own configured Git credentials. Keep `.env`, private signing material, access tokens, and generated installers out of source control. The provided `.gitignore` excludes local environment files, build output, and Rust artifacts. No GitHub repository or deployment was created as part of this source-only workspace setup.

## Data, privacy, and troubleshooting

- **Workspace data:** preferences and edited sample files are saved in the current browser's local storage. Settings → Local data can reset edited files, export preferences as JSON (the companion token is never exported), or clear everything.
- **DEVSPACE:** sample source edits and scene-cycle preferences are local to the current browser. Terminal commands only display curated sample output; they are not executed on your computer.
- **Keep Awake says disconnected:** start the Windows companion, confirm the browser origin is in its allowlist, and paste the token from the companion Settings page. Browsers cannot control Windows power settings without the companion.
- **Browser permission errors:** allow notifications for the site in browser settings. Notifications are optional; in-app timing and stored history do not depend on them.
- **Windows installer build fails:** verify the MSVC toolchain, Windows SDK, Rust stable toolchain, and Tauri prerequisites. The frontend build and tests can be run separately without Rust.
- **Companion port is in use:** close the other local FocusFlow companion instance, then restart it. The API intentionally uses a fixed loopback port and does not listen on a LAN interface.
- **Policies prevent a power request:** Windows or organization policy remains authoritative. FocusFlow does not bypass those controls.
