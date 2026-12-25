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
const WORKER_DRACO_PARSE_TIMEOUT_MS = 10_000;
const MAIN_THREAD_PARSE_TIMEOUT_MS = 30_000;

interface GlbMetadata {
  isGlbBinary: boolean;
  needsDraco: boolean;
  needsMeshopt: boolean;
  hasWebp: boolean;
  hasAvif: boolean;
}

interface DracoModuleInstance {
  Decoder: new () => DracoDecoder;
  Mesh: new () => DracoGeometry;
  PointCloud: new () => DracoGeometry;
  TRIANGULAR_MESH: number;
  POINT_CLOUD: number;
  DT_FLOAT32: number;
  DT_INT8: number;
  DT_INT16: number;
  DT_INT32: number;
  DT_UINT8: number;
  DT_UINT16: number;
  DT_UINT32: number;
  HEAPF32: { buffer: ArrayBuffer };
  _malloc: (bytes: number) => number;
  _free: (ptr: number) => void;
  destroy: (obj: unknown) => void;
  [key: string]: unknown;
}

interface DracoGeometry {
  ptr: number;
  num_faces: () => number;
  num_points: () => number;
}

interface DracoAttribute {
  num_components: () => number;
}

interface DracoStatus {
  ok: () => boolean;
  error_msg: () => string;
}

interface DracoDecoder {
  GetEncodedGeometryType: (arr: Int8Array) => number;
  DecodeArrayToMesh: (arr: Int8Array, byteLength: number, mesh: DracoGeometry) => DracoStatus;
  DecodeArrayToPointCloud: (arr: Int8Array, byteLength: number, cloud: DracoGeometry) => DracoStatus;
  GetAttributeByUniqueId: (geo: DracoGeometry, uniqueId: number) => DracoAttribute;
  GetAttributeId: (geo: DracoGeometry, attrType: unknown) => number;
  GetAttribute: (geo: DracoGeometry, attrId: number) => DracoAttribute;
  GetTrianglesUInt32Array: (geo: DracoGeometry, byteLength: number, ptr: number) => void;
  GetAttributeDataArrayForAllPoints: (
    geo: DracoGeometry,
    attr: DracoAttribute,
    dataType: number,
    byteLength: number,
    ptr: number,
  ) => void;
}

type TypedArrayCtor =
  | Float32ArrayConstructor
  | Int8ArrayConstructor
  | Int16ArrayConstructor
  | Int32ArrayConstructor
  | Uint8ArrayConstructor
  | Uint16ArrayConstructor
  | Uint32ArrayConstructor;

const TYPED_ARRAY_CTORS: Record<string, TypedArrayCtor> = {
  Float32Array,
  Int8Array,
  Int16Array,
  Int32Array,
  Uint8Array,
  Uint16Array,
  Uint32Array,
};

let wasmSupportChecked = false;
let wasmSupported = false;
let mainThreadDracoPromise: Promise<DracoModuleInstance> | null = null;
let dracoScriptPromise: Promise<void> | null = null;

// Prevent unhandled rejection noise when CSP blocks WebAssembly on older iOS Safari
try {
  if (MeshoptDecoder?.ready && typeof MeshoptDecoder.ready.catch === 'function') {
    MeshoptDecoder.ready.catch(() => {});
  }
} catch {
  // Ignore synchronous access errors
}

function isIosOrOlderSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports MacIntel with touch points
  if (
    typeof document !== 'undefined' &&
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1
  ) {
    return true;
  }
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  if (isSafari) {
    const match = ua.match(/Version\/(\d+)/);
    const ver = match ? parseInt(match[1], 10) : 0;
    if (ver > 0 && ver < 17) return true;
  }
  return false;
}

function canUseWasm(): boolean {
  if (wasmSupportChecked) return wasmSupported;
  wasmSupportChecked = true;
  try {
    if (typeof WebAssembly !== 'object' || typeof WebAssembly.Module !== 'function') {
      wasmSupported = false;
      return false;
    }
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

function inspectGlbMetadata(buffer: ArrayBuffer): GlbMetadata {
  const result: GlbMetadata = {
    isGlbBinary: false,
    needsDraco: false,
    needsMeshopt: false,
    hasWebp: false,
    hasAvif: false,
  };

  if (buffer.byteLength < 12) return result;
  const headerView = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 256));
  const isGlbBinary =
    headerView[0] === 0x67 && // 'g'
    headerView[1] === 0x6c && // 'l'
    headerView[2] === 0x54 && // 'T'
    headerView[3] === 0x46;   // 'F'
  result.isGlbBinary = isGlbBinary;

  let jsonText = '';
  try {
    if (isGlbBinary && buffer.byteLength >= 20) {
      const view = new DataView(buffer);
      const chunkLength = view.getUint32(12, true);
      const chunkType = view.getUint32(16, true);
      // 0x4e4f534a === "JSON"
      if (chunkType === 0x4e4f534a && 20 + chunkLength <= buffer.byteLength) {
        const jsonBytes = new Uint8Array(buffer, 20, chunkLength);
        jsonText = new TextDecoder().decode(jsonBytes);
      }
    } else {
      jsonText = new TextDecoder().decode(buffer);
    }

    if (jsonText) {
      const parsed = JSON.parse(jsonText) as {
        extensionsUsed?: string[];
        extensionsRequired?: string[];
      };
      const exts = new Set<string>([
        ...(Array.isArray(parsed.extensionsUsed) ? parsed.extensionsUsed : []),
        ...(Array.isArray(parsed.extensionsRequired) ? parsed.extensionsRequired : []),
      ]);
      result.needsDraco = exts.has('KHR_draco_mesh_compression');
      result.needsMeshopt =
        exts.has('EXT_meshopt_compression') || exts.has('KHR_meshopt_compression');
      result.hasWebp = exts.has('EXT_texture_webp');
      result.hasAvif = exts.has('EXT_texture_avif');
    }
  } catch {
    // Non-fatal: let GLTFLoader parse normally
  }

  return result;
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
  return new TextEncoder().encode(decoded).buffer;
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
        fail('3D model download timed out.');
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
      reject(new Error(`3D model download failed (HTTP ${xhr.status || 'network'}).`));
    };

    xhr.onerror = () => {
      fail('Network error while downloading 3D model.');
    };

    xhr.onabort = () => {
      fail('3D model download was cancelled.');
    };

    resetStallTimer();
    try {
      xhr.send();
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Could not start 3D model download.');
    }
  });
}

function loadClassicDracoScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window environment for Draco decoder.'));
  }
  const win = window as unknown as Record<string, unknown>;
  if (typeof win.DracoDecoderModule === 'function') {
    return Promise.resolve();
  }
  if (dracoScriptPromise) return dracoScriptPromise;

  dracoScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-draco-js="true"]');
    if (existing) {
      if (typeof win.DracoDecoderModule === 'function') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          dracoScriptPromise = null;
          reject(new Error('Failed to load Draco JS script.'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = '/draco/draco_decoder.js';
    script.async = true;
    script.setAttribute('data-draco-js', 'true');
    script.onload = () => resolve();
    script.onerror = () => {
      dracoScriptPromise = null;
      script.remove();
      reject(new Error('Failed to load /draco/draco_decoder.js.'));
    };
    document.head.appendChild(script);
  });

  return withTimeout(dracoScriptPromise, 15_000, 'Draco JS script timed out.');
}

function getMainThreadDracoModule(): Promise<DracoModuleInstance> {
  if (mainThreadDracoPromise) return mainThreadDracoPromise;

  mainThreadDracoPromise = loadClassicDracoScript().then(
    () =>
      new Promise<DracoModuleInstance>((resolve, reject) => {
        const win = window as unknown as Record<string, unknown>;
        const factory = win.DracoDecoderModule as
          | ((config: Record<string, unknown>) => unknown)
          | undefined;
        if (typeof factory !== 'function') {
          mainThreadDracoPromise = null;
          reject(new Error('DracoDecoderModule unavailable.'));
          return;
        }
        try {
          factory({
            onModuleLoaded: (draco: DracoModuleInstance) => {
              resolve(draco);
            },
          });
        } catch (err) {
          mainThreadDracoPromise = null;
          reject(err);
        }
      }),
  );

  return withTimeout(mainThreadDracoPromise, 15_000, 'Draco decoder initialization timed out.');
}

function getDracoDataType(draco: DracoModuleInstance, Ctor: TypedArrayCtor): number {
  switch (Ctor) {
    case Float32Array:
      return draco.DT_FLOAT32;
    case Int8Array:
      return draco.DT_INT8;
    case Int16Array:
      return draco.DT_INT16;
    case Int32Array:
      return draco.DT_INT32;
    case Uint8Array:
      return draco.DT_UINT8;
    case Uint16Array:
      return draco.DT_UINT16;
    case Uint32Array:
      return draco.DT_UINT32;
    default:
      return draco.DT_FLOAT32;
  }
}

function decodeDracoBufferOnMainThread(
  draco: DracoModuleInstance,
  buffer: ArrayBuffer,
  attributeIDs: Record<string, number | string>,
  attributeTypes: Record<string, string>,
  useUniqueIDs: boolean,
  vertexColorSpace: THREE.ColorSpace,
): THREE.BufferGeometry {
  const decoder = new draco.Decoder();
  let dracoGeometry: DracoGeometry | null = null;

  try {
    const array = new Int8Array(buffer);
    const geometryType = decoder.GetEncodedGeometryType(array);
    let decodingStatus: DracoStatus;

    if (geometryType === draco.TRIANGULAR_MESH) {
      dracoGeometry = new draco.Mesh();
      decodingStatus = decoder.DecodeArrayToMesh(array, array.byteLength, dracoGeometry);
    } else if (geometryType === draco.POINT_CLOUD) {
      dracoGeometry = new draco.PointCloud();
      decodingStatus = decoder.DecodeArrayToPointCloud(array, array.byteLength, dracoGeometry);
    } else {
      throw new Error('Unexpected Draco geometry type.');
    }

    if (!decodingStatus.ok() || dracoGeometry.ptr === 0) {
      throw new Error(`Draco decoding failed: ${decodingStatus.error_msg()}`);
    }

    const geometry = new THREE.BufferGeometry();
    const count = dracoGeometry.num_points();

    for (const attributeName of Object.keys(attributeIDs)) {
      const ctorName = attributeTypes[attributeName];
      const Ctor = TYPED_ARRAY_CTORS[ctorName] || Float32Array;
      let attribute: DracoAttribute | null = null;

      if (useUniqueIDs) {
        attribute = decoder.GetAttributeByUniqueId(
          dracoGeometry,
          attributeIDs[attributeName] as number,
        );
      } else {
        const key = attributeIDs[attributeName] as string;
        const attrId = decoder.GetAttributeId(dracoGeometry, draco[key]);
        if (attrId === -1) continue;
        attribute = decoder.GetAttribute(dracoGeometry, attrId);
      }

      if (!attribute) continue;

      const itemSize = attribute.num_components();
      const dracoDataType = getDracoDataType(draco, Ctor);
      const srcByteStride = itemSize * Ctor.BYTES_PER_ELEMENT;
      const dstByteStride = Math.ceil(srcByteStride / 4) * 4;
      const dstStride = dstByteStride / Ctor.BYTES_PER_ELEMENT;
      const srcByteLength = count * srcByteStride;
      const dstByteLength = count * dstByteStride;

      const ptr = draco._malloc(srcByteLength);
      decoder.GetAttributeDataArrayForAllPoints(
        dracoGeometry,
        attribute,
        dracoDataType,
        srcByteLength,
        ptr,
      );

      const srcArray = new Ctor(
        draco.HEAPF32.buffer,
        ptr,
        srcByteLength / Ctor.BYTES_PER_ELEMENT,
      );

      let dstArray: InstanceType<TypedArrayCtor>;
      if (srcByteStride === dstByteStride) {
        dstArray = srcArray.slice();
      } else {
        dstArray = new Ctor(dstByteLength / Ctor.BYTES_PER_ELEMENT);
        let dstOffset = 0;
        for (let i = 0; i < count; i += 1) {
          for (let j = 0; j < itemSize; j += 1) {
            dstArray[dstOffset + j] = srcArray[i * itemSize + j];
          }
          dstOffset += dstStride;
        }
      }
      draco._free(ptr);

      let bufferAttr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
      if (itemSize === dstStride) {
        bufferAttr = new THREE.BufferAttribute(dstArray, itemSize);
      } else {
        const interleaved = new THREE.InterleavedBuffer(dstArray, dstStride);
        bufferAttr = new THREE.InterleavedBufferAttribute(interleaved, itemSize, 0);
      }

      if (attributeName === 'color') {
        if (vertexColorSpace === THREE.SRGBColorSpace) {
          const color = new THREE.Color();
          for (let i = 0; i < bufferAttr.count; i += 1) {
            color.fromBufferAttribute(bufferAttr, i);
            THREE.ColorManagement.colorSpaceToWorking(color, THREE.SRGBColorSpace);
            bufferAttr.setXYZ(i, color.r, color.g, color.b);
          }
        }
        bufferAttr.normalized = !(dstArray instanceof Float32Array);
      }

      geometry.setAttribute(attributeName, bufferAttr);
    }

    if (geometryType === draco.TRIANGULAR_MESH) {
      const numIndices = dracoGeometry.num_faces() * 3;
      const byteLength = numIndices * 4;
      const ptr = draco._malloc(byteLength);
      decoder.GetTrianglesUInt32Array(dracoGeometry, byteLength, ptr);
      const index = new Uint32Array(draco.HEAPF32.buffer, ptr, numIndices).slice();
      draco._free(ptr);
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
    }

    return geometry;
  } finally {
    if (dracoGeometry) draco.destroy(dracoGeometry);
    draco.destroy(decoder);
  }
}

function createMainThreadDracoAdapter() {
  return {
    preload: () => {
      void getMainThreadDracoModule().catch(() => {});
    },
    decodeDracoFile: (
      buffer: ArrayBuffer,
      callback: (geometry: THREE.BufferGeometry) => void,
      attributeIDs?: Record<string, number | string>,
      attributeTypes?: Record<string, string>,
      vertexColorSpace: THREE.ColorSpace = THREE.LinearSRGBColorSpace,
      onError?: (err: unknown) => void,
    ) => {
      const ids = attributeIDs || {
        position: 'POSITION',
        normal: 'NORMAL',
        color: 'COLOR',
        uv: 'TEX_COORD',
      };
      const types = attributeTypes || {
        position: 'Float32Array',
        normal: 'Float32Array',
        color: 'Float32Array',
        uv: 'Float32Array',
      };
      const useUniqueIDs = Boolean(attributeIDs);

      getMainThreadDracoModule()
        .then(
          (draco) =>
            new Promise<THREE.BufferGeometry>((resolve, reject) => {
              // Yield one tick so mobile Safari stays responsive between primitives
              window.setTimeout(() => {
                try {
                  resolve(
                    decodeDracoBufferOnMainThread(
                      draco,
                      buffer,
                      ids,
                      types,
                      useUniqueIDs,
                      vertexColorSpace,
                    ),
                  );
                } catch (err) {
                  reject(err);
                }
              }, 0);
            }),
        )
        .then(callback)
        .catch((err) => {
          onError?.(err);
        });
    },
    dispose: () => {},
  };
}

function createWorkerDracoLoader(): DRACOLoader {
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  if (!canUseWasm()) {
    draco.setDecoderConfig({ type: 'js' });
  }

  // Patch _getWorker to attach worker.onerror so silent worker crashes reject immediately
  const patched = draco as unknown as {
    _getWorker: (taskID: number, taskCost: number) => Promise<Worker & { _callbacks?: Record<number, { reject: (e: unknown) => void }> }>;
  };
  const originalGetWorker = patched._getWorker.bind(draco);
  patched._getWorker = (taskID: number, taskCost: number) =>
    originalGetWorker(taskID, taskCost).then((worker) => {
      if (!worker.onerror) {
        worker.onerror = (event) => {
          const callbacks = worker._callbacks;
          if (callbacks) {
            for (const id of Object.keys(callbacks)) {
              callbacks[Number(id)]?.reject(
                new Error(event.message || '3D geometry worker failed.'),
              );
            }
          }
        };
      }
      return worker;
    });

  return draco;
}

async function parseWithConfiguredLoader(
  buffer: ArrayBuffer,
  resourcePath: string,
  meta: GlbMetadata,
  mode: 'worker' | 'main_thread',
) {
  const loader = new GLTFLoader();
  let dracoToDispose: { dispose: () => void } | null = null;

  if (meta.needsDraco) {
    if (mode === 'main_thread') {
      const adapter = createMainThreadDracoAdapter();
      loader.setDRACOLoader(adapter as unknown as DRACOLoader);
      dracoToDispose = adapter;
    } else {
      const workerDraco = createWorkerDracoLoader();
      loader.setDRACOLoader(workerDraco);
      dracoToDispose = workerDraco;
    }
  }

  if (meta.needsMeshopt && canUseWasm() && MeshoptDecoder && MeshoptDecoder.supported !== false) {
    try {
      await withTimeout(
        Promise.resolve(MeshoptDecoder.ready),
        MESHOPT_READY_TIMEOUT_MS,
        'Meshopt decoder init timed out',
      );
      loader.setMeshoptDecoder(MeshoptDecoder);
    } catch {
      // Proceed; GLTFLoader will reject clearly if compression requires it
    }
  }

  try {
    const timeoutMs =
      mode === 'worker' && meta.needsDraco
        ? WORKER_DRACO_PARSE_TIMEOUT_MS
        : MAIN_THREAD_PARSE_TIMEOUT_MS;
    return await withTimeout(
      loader.parseAsync(buffer, resourcePath),
      timeoutMs,
      '3D model processing timed out.',
    );
  } finally {
    dracoToDispose?.dispose();
  }
}

export async function loadCustomGlbAssembly(
  url: string,
  onProgress?: (stage: string) => void,
): Promise<HardwareAssembly> {
  const trimmed = url.trim();
  if (!isSafeModel3dUrl(trimmed)) {
    throw new Error('Invalid 3D model URL.');
  }

  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    /^http:\/\//i.test(trimmed)
  ) {
    throw new Error('Insecure 3D model URL blocked on HTTPS.');
  }

  onProgress?.('Connecting to 3D view...');

  let buffer: ArrayBuffer;
  if (trimmed.startsWith('data:')) {
    buffer = decodeDataUrlToBuffer(trimmed);
  } else {
    buffer = await downloadArrayBuffer(trimmed, onProgress);
  }

  if (buffer.byteLength < 12) {
    throw new Error('3D model file is empty or incomplete.');
  }

  const meta = inspectGlbMetadata(buffer);

  if (!meta.isGlbBinary) {
    const headerView = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 256));
    const headText = new TextDecoder().decode(headerView).trimStart();
    if (headText.startsWith('<')) {
      throw new Error('3D model URL returned HTML instead of a model file.');
    }
    if (headText.startsWith('{') && !headText.includes('"asset"')) {
      throw new Error('3D model storage returned an error payload.');
    }
  }

  onProgress?.('Preparing 3D view...');

  let resourcePath = '';
  if (!trimmed.startsWith('data:')) {
    const slashIdx = trimmed.lastIndexOf('/');
    resourcePath = slashIdx >= 0 ? trimmed.slice(0, slashIdx + 1) : '';
  }

  // On iOS / older Safari, skip blob Web Worker Draco decoding (CSP/worker hangs)
  // and decode directly on the main thread with the pure JS decoder.
  const preferMainThreadDraco = meta.needsDraco && isIosOrOlderSafari();

  let gltf;
  if (preferMainThreadDraco) {
    gltf = await parseWithConfiguredLoader(buffer.slice(0), resourcePath, meta, 'main_thread');
  } else {
    try {
      gltf = await parseWithConfiguredLoader(buffer.slice(0), resourcePath, meta, 'worker');
    } catch (firstErr) {
      if (!meta.needsDraco) {
        throw firstErr;
      }
      // Fallback automatically to worker-free main-thread JS Draco decoder
      onProgress?.('Finalizing 3D view...');
      gltf = await parseWithConfiguredLoader(buffer.slice(0), resourcePath, meta, 'main_thread');
    }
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
