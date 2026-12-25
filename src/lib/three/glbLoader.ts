import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { isSafeModel3dUrl } from '../format';
import type { ExplodableLayer, HardwareAssembly } from './hardwareBuilders';
import type { FinishPreset } from './variantFinish';

THREE.Cache.enabled = true;

const DOWNLOAD_STALL_TIMEOUT_MS = 35_000;
const MESHOPT_READY_TIMEOUT_MS = 1_500;
const PARSE_TIMEOUT_MS = 25_000;

let sharedLoader: GLTFLoader | null = null;
let sharedDraco: DRACOLoader | null = null;
let wasmSupportChecked = false;
let wasmSupported = false;

// Prevent unhandled rejection noise when CSP blocks WebAssembly on older iOS Safari
try {
  if (MeshoptDecoder?.ready && typeof MeshoptDecoder.ready.catch === 'function') {
    MeshoptDecoder.ready.catch(() => {});
  }
} catch {
  // Ignore synchronous access errors
}

function canUseWasm(): boolean {
  if (wasmSupportChecked) return wasmSupported;
  wasmSupportChecked = true;
  try {
    if (typeof WebAssembly !== 'object' || typeof WebAssembly.Module !== 'function') {
      wasmSupported = false;
      return false;
    }
    // Minimal valid 8-byte WASM binary header ("\0asm\x01\0\0\0")
    new WebAssembly.Module(new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]));
    wasmSupported = true;
  } catch {
    wasmSupported = false;
  }
  return wasmSupported;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(message));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

function decodeDataUrlToBuffer(dataUrl: string): ArrayBuffer {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    throw new Error('Invalid embedded 3D model data URL.');
  }
  const meta = dataUrl.slice(0, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  if (/;base64$/i.test(meta)) {
    const binary = window.atob(payload.replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const decoded = decodeURIComponent(payload);
  const encoder = new TextEncoder();
  return encoder.encode(decoded).buffer;
}

function downloadArrayBuffer(
  url: string,
  onProgress?: (stage: string) => void,
): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let stallTimer = 0;

    const clearStall = () => {
      if (stallTimer) {
        window.clearTimeout(stallTimer);
        stallTimer = 0;
      }
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      clearStall();
      try {
        xhr.abort();
      } catch {
        // Ignore abort errors
      }
      reject(new Error(message));
    };

    const resetStallTimer = () => {
      clearStall();
      stallTimer = window.setTimeout(() => {
        fail('3D model download timed out. Your mobile connection may be slow — tap Retry to try again.');
      }, DOWNLOAD_STALL_TIMEOUT_MS);
    };

    xhr.open('GET', url, true);
    xhr.responseType = 'arraybuffer';

    xhr.onprogress = (event) => {
      resetStallTimer();
      if (!onProgress) return;
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(`Downloading ${formatMb(event.loaded)} / ${formatMb(event.total)} MB (${pct}%)...`);
      } else if (event.loaded > 0) {
        onProgress(`Downloading ${formatMb(event.loaded)} MB...`);
      }
    };

    xhr.onload = () => {
      if (settled) return;
      settled = true;
      clearStall();
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response instanceof ArrayBuffer) {
        resolve(xhr.response);
        return;
      }
      if (xhr.status === 0 && xhr.response instanceof ArrayBuffer && xhr.response.byteLength > 0) {
        resolve(xhr.response);
        return;
      }
      reject(
        new Error(
          `3D model download failed (HTTP ${xhr.status || 'network'}). Verify the Storage bucket is public.`,
        ),
      );
    };

    xhr.onerror = () => {
      fail('Could not download 3D model. Check your internet connection or Storage CORS settings.');
    };

    xhr.onabort = () => {
      fail('3D model download was cancelled.');
    };

    resetStallTimer();
    try {
      xhr.send();
    } catch (err) {
      fail(
        err instanceof Error
          ? `Could not start 3D model download (${err.message}).`
          : 'Could not start 3D model download.',
      );
    }
  });
}

async function getGltfLoader(): Promise<GLTFLoader> {
  const useWasm = canUseWasm();

  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    try {
      sharedDraco = new DRACOLoader();
      sharedDraco.setDecoderPath('/draco/');
      if (!useWasm) {
        sharedDraco.setDecoderConfig({ type: 'js' });
      }
      sharedLoader.setDRACOLoader(sharedDraco);
    } catch {
      // Proceed without Draco if unavailable
    }
  }

  if (useWasm && MeshoptDecoder && MeshoptDecoder.supported !== false) {
    try {
      await withTimeout(
        Promise.resolve(MeshoptDecoder.ready),
        MESHOPT_READY_TIMEOUT_MS,
        'Meshopt decoder init timed out',
      );
      sharedLoader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      // Proceed without Meshopt if WebAssembly is blocked or slow
    }
  }

  return sharedLoader;
}

export async function loadCustomGlbAssembly(
  url: string,
  onProgress?: (stage: string) => void,
): Promise<HardwareAssembly> {
  const trimmed = url.trim();
  if (!isSafeModel3dUrl(trimmed)) {
    throw new Error('Invalid 3D model URL. Use an https:// .glb link or upload a .glb file.');
  }

  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    /^http:\/\//i.test(trimmed)
  ) {
    throw new Error('This 3D model uses an insecure http:// link. Re-upload it or use an https:// URL.');
  }

  onProgress?.('Connecting to 3D file...');

  let buffer: ArrayBuffer;
  try {
    if (trimmed.startsWith('data:')) {
      buffer = decodeDataUrlToBuffer(trimmed);
    } else {
      buffer = await downloadArrayBuffer(trimmed, onProgress);
    }
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error('Could not download 3D model file.');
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

  onProgress?.('Preparing 3D model...');

  const loader = await getGltfLoader();

  let resourcePath = '';
  if (!trimmed.startsWith('data:')) {
    const slashIdx = trimmed.lastIndexOf('/');
    resourcePath = slashIdx >= 0 ? trimmed.slice(0, slashIdx + 1) : '';
  }

  let gltf;
  try {
    gltf = await withTimeout(
      loader.parseAsync(buffer, resourcePath),
      PARSE_TIMEOUT_MS,
      '3D model took too long to process on this device. Try a smaller or uncompressed .glb file.',
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to parse 3D model file.';
    throw new Error(msg);
  }

  const model = gltf.scene;

  // Normalize scale (~0.82m showroom footprint) and anchor bottom-center at y = 0
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawMax = Math.max(size.x, size.y, size.z);
  const validBounds =
    Number.isFinite(rawMax) &&
    rawMax > 0.0001 &&
    Number.isFinite(center.x) &&
    Number.isFinite(center.y) &&
    Number.isFinite(center.z) &&
    Number.isFinite(box.min.y);

  const scale = validBounds ? 0.82 / rawMax : 1;
  if (validBounds) {
    model.scale.setScalar(scale);
    model.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale,
    );
  } else {
    size.set(0.6, 0.65, 0.6);
  }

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
        try {
          std.envMapIntensity = 1.05;
        } catch {
          // Ignore immutable material properties
        }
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
    boundsSize: validBounds ? size.multiplyScalar(scale) : size,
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
