import { build } from 'vite';

process.env.BUILD_TARGET = 'tauri';
await build();
