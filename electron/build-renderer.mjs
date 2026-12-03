import { build } from 'vite';

process.env.BUILD_TARGET = 'electron';
await build();
