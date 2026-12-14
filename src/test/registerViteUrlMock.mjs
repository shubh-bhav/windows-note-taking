import { register } from 'node:module';

const loaderSource = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier.includes('?url')) {
    return {
      shortCircuit: true,
      url: 'vite-url://' + encodeURIComponent(specifier),
    };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith('vite-url://') || url.includes('?url')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default "";',
    };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loaderSource).toString('base64')}`);
