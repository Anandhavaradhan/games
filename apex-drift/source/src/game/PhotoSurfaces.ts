import * as THREE from 'three';
import type { Quality } from './World';

/**
 * Photographed ground materials (Poly Haven, CC0): asphalt, grass, gravel and
 * concrete, each with colour, normal and roughness maps. They are loaded after
 * the game has started and swapped in over the code-made textures, which stay
 * as the fallback if a file can't be loaded.
 */
export interface PhotoSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface PhotoSurfaces {
  asphalt: PhotoSet;
  grass: PhotoSet;
  gravel: PhotoSet;
  concrete: PhotoSet;
}

export function textureUrl(file: string) {
  return new URL(`textures/${file}`, document.baseURI).href;
}

export async function loadPhotoSurfaces(renderer: THREE.WebGLRenderer, quality: Quality): Promise<PhotoSurfaces> {
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const load = async (file: string, srgb: boolean) => {
    const t = await loader.loadAsync(textureUrl(file));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  const big = quality === 'high' ? '2k' : '1k';
  const set = async (name: string, colourSize = '1k'): Promise<PhotoSet> => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      load(`${name}_diff_${colourSize}.jpg`, true),
      load(`${name}_nor_1k.jpg`, false),
      load(`${name}_rough_1k.jpg`, false),
    ]);
    return { map, normalMap, roughnessMap };
  };
  const [asphalt, grass, gravel, concrete] = await Promise.all([
    set('asphalt', quality === 'low' ? '1k' : '2k'),
    set('grass', big),
    set('gravel'),
    set('concrete'),
  ]);
  return { asphalt, grass, gravel, concrete };
}

/** Points a material at a photo set, with one tile covering `tile` metres. */
export function applyPhotoSet(
  mat: THREE.MeshStandardMaterial,
  set: PhotoSet,
  repeat: THREE.Vector2,
  opts: { normalScale?: number; roughness?: number } = {},
) {
  const clone = (t: THREE.Texture) => {
    const c = t.clone();
    c.repeat.copy(repeat);
    c.needsUpdate = true;
    return c;
  };
  mat.map = clone(set.map);
  mat.normalMap = clone(set.normalMap);
  mat.roughnessMap = clone(set.roughnessMap);
  mat.roughness = opts.roughness ?? 1;
  const ns = opts.normalScale ?? 1;
  mat.normalScale.set(ns, ns);
  mat.needsUpdate = true;
}
