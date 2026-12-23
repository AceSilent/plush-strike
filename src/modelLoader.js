import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyPlushFurToHierarchy } from './fur.js';

// Central registry for custom external .glb plush models (loaded from public/models/ or live drag-and-drop!)
class PlushModelRegistry {
  constructor() {
    this.loader = new GLTFLoader();
    this.templates = new Map(); // key: 'feihu' | 'swat' | 'officer' | 'beard' | 'zombie_mother' | 'zombie_ghoul' | 'zombie_phantom'
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(key) {
    for (const fn of this.listeners) fn(key);
  }

  has(key) {
    return this.templates.has(key);
  }

  getLoadedKeys() {
    return Array.from(this.templates.keys());
  }

  // Auto-load any models listed in public/models/manifest.json without triggering 404 console spam
  async loadFromManifest() {
    try {
      const res = await fetch('/models/manifest.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const models = data?.models || {};
      const entries = Object.entries(models);
      await Promise.all(
        entries.map(async ([key, filename]) => {
          if (!filename) return;
          const url = filename.startsWith('/') ? filename : `/models/${filename}`;
          try {
            await this.loadFromUrl(key, url);
          } catch (err) {
            console.warn(`[PlushModelRegistry] Failed to load ${url}:`, err);
          }
        })
      );
    } catch {
      // Manifest absent or empty — default procedural plush dolls remain active
    }
  }

  async loadFromUrl(key, url) {
    const gltf = await this.loader.loadAsync(url);
    this._registerGLTF(key, gltf, url);
    return key;
  }

  async loadFromFile(key, file) {
    const blobUrl = URL.createObjectURL(file);
    try {
      const gltf = await this.loader.loadAsync(blobUrl);
      this._registerGLTF(key, gltf, file.name);
      return key;
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  clearCustomModel(key) {
    if (this.templates.delete(key)) {
      this._emit(key);
    }
  }

  _registerGLTF(key, gltf, sourceName = '') {
    const scene = gltf.scene;

    // Normalize bounding box: center X/Z, place feet squarely at y = 0, scale height cleanly!
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = key.startsWith('zombie_mother') ? 1.82 : key.startsWith('zombie') ? 1.66 : 1.56;
    const scale = size.y > 0.001 ? targetHeight / size.y : 1.0;

    const wrapper = new THREE.Group();
    scene.scale.setScalar(scale);
    scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    wrapper.add(scene);
    wrapper.updateMatrixWorld(true);

    // Upgrade PBR materials slightly toward cozy soft plush fabric where non-metallic
    wrapper.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if ((m.metalness ?? 0) < 0.35) {
            m.roughness = Math.max(m.roughness ?? 0.8, 0.82);
          }
        }
      }
    });

    this.templates.set(key, {
      wrapper,
      animations: gltf.animations || [],
      sourceName,
      targetHeight,
    });
    this._emit(key);
  }

  // Instantiate a ready-to-play cloned GLB character with Shell Fur, hitboxes, and AnimationMixer!
  instantiate(key, entityId = '', options = {}) {
    const tpl = this.templates.get(key);
    if (!tpl) return null;

    const cloned = cloneSkinned(tpl.wrapper);
    const furEntries = applyPlushFurToHierarchy(cloned, {
      shells: options.shells ?? 8,
      furLength: options.furLength ?? 0.028,
      density: options.density ?? 84.0,
    });

    // Tag meshes for head/body raycasting (upper 35% -> head hitbox!)
    cloned.updateMatrixWorld(true);
    const totalBox = new THREE.Box3().setFromObject(cloned);
    const headCutoffY = totalBox.min.y + (totalBox.max.y - totalBox.min.y) * 0.62;
    const flashMats = [];

    cloned.traverse((obj) => {
      if (!obj.isMesh || obj.userData.isFurShell) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.userData.entityId = entityId;

      const mBox = new THREE.Box3().setFromObject(obj);
      const mCenterY = (mBox.min.y + mBox.max.y) * 0.5;
      const lowerName = (obj.name || '').toLowerCase();
      obj.userData.hitbox =
        lowerName.includes('head') || lowerName.includes('face') || mCenterY >= headCutoffY
          ? 'head'
          : 'body';

      // Clone material per instance so hit-flash only flashes this character
      if (obj.material && !Array.isArray(obj.material)) {
        obj.material = obj.material.clone();
        flashMats.push({
          mat: obj.material,
          baseEmissive: obj.material.emissive ? obj.material.emissive.clone() : new THREE.Color(0x000000),
          baseIntensity: obj.material.emissiveIntensity ?? 0,
        });
      }
    });

    // Optional AnimationMixer if the GLB has rigged clips (Mixamo / Tripo / Meshy)
    let mixer = null;
    const actions = {};
    if (tpl.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      for (const clip of tpl.animations) {
        const n = clip.name.toLowerCase();
        if (n.includes('idle')) actions.idle = mixer.clipAction(clip);
        else if (n.includes('run') || n.includes('walk')) actions.move = mixer.clipAction(clip);
        else if (n.includes('attack') || n.includes('slash')) actions.attack = mixer.clipAction(clip);
      }
      if (!actions.idle && tpl.animations[0]) {
        actions.idle = mixer.clipAction(tpl.animations[0]);
      }
      actions.idle?.play();
    }

    return {
      model: cloned,
      furEntries,
      flashMats,
      mixer,
      actions,
      sourceName: tpl.sourceName,
    };
  }
}

export const modelRegistry = new PlushModelRegistry();
