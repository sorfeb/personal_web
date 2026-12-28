# PERSONAL WEB v1.5

![thumbnail-sorOS](https://github.com/user-attachments/assets/743b0bc7-2527-442c-81a2-9b011db61341)

## System Requirements

- Modern web browser (Chrome, Firefox, Safari, Edge)
- JavaScript enabled
- Internet connection required for optimal experience

## File Structure

```
personal_web/
├── public/                # Static assets (images, icons, favicon, robots.txt, etc.)
├── src/
│   ├── app/               # Next.js app directory (pages, layouts, routes)
│   ├── components/        # Reusable React components (UI, widgets, etc.)
│   ├── context/           # React context providers (global state, volume)
│   ├── data/              # Static data files (JSON, TypeScript lists)
│   ├── hooks/             # Custom React hooks
│   └── utils/             # Utility/helper functions
├── .vscode/               # VSCode workspace settings
├── package.json           # Project dependencies and scripts
├── next.config.mjs        # Next.js configuration
├── next-sitemap.config.js # Sitemap generation config
├── .oxlintrc.json         # oxlint configuration
├── .stylelintrc.json      # Stylelint configuration
├── .hintrc                # Webhint configuration
├── .gitignore             # Git ignore rules
└── README.md              # Project documentation
```

**Description:**This project follows a modular structure for scalability and maintainability.

- All source code is under `src/`, organized by feature and type (components, data, hooks, etc.).
- Static assets are in `public/`.
- Configuration files for tools like Next.js, oxlint, and Stylelint are at the root.
- Utility functions and React contexts are separated for clarity and reuse.

## Installation

```bash
# INSTALL REQUIRED DEPENDENCIES:
pnpm install

# LAUNCH THE DASHBOARD:
pnpm dev
```

Then navigate your web browser to [http://localhost:3000](http://localhost:3000)

## Features

### Next.js 16 Powered Engine

Built on the high-performance Next.js framework with lightning-fast page transitions and server-side rendering capabilities!

### Interactive Sound System

Complete with click sounds and volume controls for the authentic dashboard experience!

### Framer Motion Animations

Smooth, responsive animations bring the interface to life with every interaction!

## Snapshots

<img width="1806" height="915" alt="screenshot-1752668049924" src="https://github.com/user-attachments/assets/046b7ce1-2b21-4a7d-960c-10b0137ffeba" />

<img width="1803" height="917" alt="image" src="https://github.com/user-attachments/assets/f73f62ef-c502-4c1d-b8d8-fc01284beeb9" />

<img width="1742" height="907" alt="image" src="https://github.com/user-attachments/assets/31f65e55-df59-4e28-b981-ee58b78bcb02" />

<img width="372" height="828" alt="image" src="https://github.com/user-attachments/assets/e8295ce8-8c73-4434-9a06-d805a503085f" />

## License

Copyright © 2025-2026 Soros Febriano.

The source code is licensed under the [GNU Affero General Public License v3.0](LICENSE)
(AGPL-3.0). You may use, modify, and deploy it, provided derivative works and network
deployments make their complete source available under the same license.

Personal content is **not** covered by the AGPL and remains all rights reserved: photos,
written content, the curated music selections, and personal branding (name, likeness,
"sorOS" identity). A fork must replace these with its own.
