import { pathToFileURL } from 'node:url';
const WRAP = pathToFileURL('/home/user/smoke/three-wrap.mjs').href;
export async function resolve(spec, ctx, next) {
  if (spec === 'three' && !(ctx.parentURL || '').endsWith('three-wrap.mjs')) return { url: WRAP, shortCircuit: true };
  if (spec.endsWith('.css')) return { url: pathToFileURL('/home/user/smoke/empty.mjs').href, shortCircuit: true };
  return next(spec, ctx);
}
