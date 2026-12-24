import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { isSafeModel3dUrl } from '../format';
import type { ExplodableLayer, HardwareAssembly } from './hardwareBuilders';
import type { FinishPreset } from './variantFinish';

THREE.Cache.enabled = true;

let sharedLoader: GLTFLoader | null = null;
let sharedDraco: DRACOLoader | null = null;

async function getGltfLoader(): Promise<GLTFLoader> {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    try {
      sharedDraco = new DRACOLoader();
      sharedDraco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
      sharedLoader.setDRACOLoader(sharedDraco);
    } catch {
      // Proceed without Draco if unavailable
    }
    try {
      if (MeshoptDecoder && MeshoptDecoder.supported !== false) {
        await MeshoptDecoder.ready;
        sharedLoader.setMeshoptDecoder(MeshoptDecoder);
      }
    } catch {
      // Proceed without Meshopt if WebAssembly is blocked
    }
  } else if (MeshoptDecoder && MeshoptDecoder.supported !== false) {
    try {
      await MeshoptDecoder.ready;
    } catch {
      // ignore
    }
  }
  return sharedLoader;
}

export async function loadCustomGlbAssembly(url: string): Promise<HardwareAssembly> {
  const trimmed = url.trim();
  if (!isSafeModel3dUrl(trimmed)) {
    throw new Error('Invalid 3D model URL. Use an https:// .glb link or upload a .glb file.');
  }

  const loader = await getGltfLoader();

  let buffer: ArrayBuffer;
  try {
    const fetchOpts: RequestInit = trimmed.startsWith('data:')
      ? {}
      : { mode: 'cors', cache: 'no-store' };
    const res = await fetch(trimmed, fetchOpts);
    if (!res.ok) {
      throw new Error(`3D model download failed (HTTP ${res.status}). Verify the Storage bucket is public.`);
    }
    buffer = await res.arrayBuffer();
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('3D model')) throw err;
    throw new Error(
      err instanceof Error
        ? `Could not fetch 3D model (${err.message}). Check network or CORS settings.`
        : 'Could not download 3D model file.',
    );
  }

  if (buffer.byteLength < 12) {
    throw new Error('Uploaded 3D file is empty or incomplete.');
  }

  // Detect JSON or HTML error payloads masquerading as a .glb/.gltf download
  const headerView = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 256));
  const isGlbBinary =
    headerView[0] === 0x67 && // 'g'
    headerView[1] === 0x6c && // 'l'
    headerView[2] === 0x54 && // 'T'
    headerView[3] === 0x46;   // 'F'

  if (!isGlbBinary) {
    const headText = new TextDecoder().decode(headerView).trimStart();
    if (headText.startsWith('<')) {
      throw new Error('The 3D link returned an HTML page instead of a .glb model file.');
    }
    if (headText.startsWith('{') && !headText.includes('"asset"')) {
      throw new Error('Storage returned an error instead of the .glb file. Check bucket public access.');
    }
  }

  let resourcePath = '';
  if (!trimmed.startsWith('data:')) {
    const slashIdx = trimmed.lastIndexOf('/');
    resourcePath = slashIdx >= 0 ? trimmed.slice(0, slashIdx + 1) : '';
  }

  const gltf = await loader.parseAsync(buffer, resourcePath);
  const model = gltf.scene;

  // Normalize scale (~0.82m showroom footprint) and anchor bottom-center at y = 0
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 0.82 / maxDim;
  model.scale.setScalar(scale);
  model.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale,
  );

  const root = new THREE.Group();
  root.add(model);

  const primaryMaterials: Array<{
    mat: THREE.MeshStandardMaterial;
    originalColor: THREE.Color;
  }> = [];

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = m as THREE.MeshStandardMaterial;
        std.envMapIntensity = 1.05;
        if (!std.transparent && !std.map && primaryMaterials.length < 12) {
          primaryMaterials.push({ mat: std, originalColor: std.color.clone() });
        }
      }
    });
  });

  const layers: ExplodableLayer[] = [];
  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => {
      const action = mixer!.clipAction(clip);
      action.play();
      action.paused = true;
    });
  }

  let spinPhase = 0;

  return {
    root,
    boundsSize: size.multiplyScalar(scale),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (_elapsed, delta, demoActive) => {
      if (mixer) {
        gltf.animations.forEach((clip) => {
          const action = mixer!.clipAction(clip);
          action.paused = !demoActive;
        });
        if (demoActive) mixer.update(delta);
      } else if (demoActive) {
        spinPhase += delta * 0.6;
        model.rotation.y = spinPhase;
      } else if (spinPhase !== 0) {
        spinPhase = THREE.MathUtils.damp(spinPhase, 0, 5, delta);
        model.rotation.y = spinPhase;
      }
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
    },
    applyFinish: (finish: FinishPreset) => {
      // Preserve authentic scanned colors when a custom GLB has baked textures;
      // only apply subtle tint when materials are untextured.
      if (primaryMaterials.length === 0) return;
      const tint = new THREE.Color(finish.primaryHex);
      primaryMaterials.forEach(({ mat, originalColor }) => {
        mat.color.copy(originalColor).lerp(tint, 0.35);
        mat.roughness = finish.roughness;
      });
    },
    dispose: () => {
      if (mixer) mixer.stopAllAction();
      root.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
