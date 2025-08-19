# jq Playground

A desktop application for experimenting with jq queries, built with Tauri, React, and TypeScript.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- [Rust](https://rustup.rs/) (latest stable)
- System dependencies for Tauri (see [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/))

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd jq-client
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Development

Start the development server:
```bash
npm run tauri dev
```

This will:
- Start the Vite dev server for the frontend
- Launch the Tauri app in development mode
- Enable hot reloading for both frontend and backend changes

## Building

Build the application for production:
```bash
npm run tauri build
```

The built application will be available in `src-tauri/target/release/bundle/`.

## Project Structure

- `src/` - React frontend code
- `src-tauri/` - Tauri backend (Rust)
- `src-tauri/icons/` - Application icons
- `src-tauri/tauri.conf.json` - Tauri configuration

## Scripts

- `npm run dev` - Start Vite dev server only
- `npm run build` - Build frontend for production
- `npm run preview` - Preview production build
- `npm run tauri dev` - Start Tauri development mode
- `npm run tauri build` - Build Tauri application

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
