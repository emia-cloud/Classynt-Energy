import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Layers, Play, RotateCcw, Square } from 'lucide-react';
import type { Product, ProductCategory } from '../../types';
import {
  buildHardwareAssemblyForCategory,
  createSharedHardwareResources,
  type HardwareAssembly,
} from '../../lib/three/hardwareBuilders';
import { loadCustomGlbAssembly } from '../../lib/three/glbLoader';
import { createContactShadowTexture } from '../../lib/three/textures';
import { getProductFinishes, type FinishPreset } from '../../lib/three/variantFinish';

type AnglePreset = 'hero' | 'front' | 'side' | 'top' | 'back';

const ANGLE_PRESETS: Array<{ id: AnglePreset; label: string }> = [
  { id: 'hero', label: '3/4' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
  { id: 'back', label: 'Back' },
];

const DEMO_LABELS: Record<ProductCategory, string> = {
  solar_fans: 'Run Fan',
  routers: 'Test Signal',
  power_banks: 'Demo Wings',
  speakers: 'Pulse Audio',
  lighting: 'Light On',
};

const _camDir = new THREE.Vector3();

function detectSoftwareWebgl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getPresetPosition(preset: AnglePreset, centerY: number, dist: number): THREE.Vector3 {
  switch (preset) {
    case 'front':
      return new THREE.Vector3(0, centerY + dist * 0.14, dist);
    case 'side':
      return new THREE.Vector3(dist, centerY + dist * 0.16, dist * 0.08);
    case 'top':
      return new THREE.Vector3(0, centerY + dist * 1.15, dist * 0.34);
    case 'back':
      return new THREE.Vector3(0, centerY + dist * 0.18, -dist);
    default:
      return new THREE.Vector3(dist * 0.62, centerY + dist * 0.32, dist * 0.82);
  }
}

interface Product3DViewerProps {
  product: Product;
  activeVariantId?: string | null;
}

export function Product3DViewer({ product, activeVariantId }: Product3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [anglePreset, setAnglePreset] = useState<AnglePreset>('hero');
  const [demoActive, setDemoActive] = useState(false);
  const [explodeValue, setExplodeValue] = useState(0);
  const [modelStatus, setModelStatus] = useState<'procedural' | 'loading_glb' | 'custom_glb'>(
    product.model3dUrl?.trim() ? 'loading_glb' : 'procedural',
  );
  const [customModelError, setCustomModelError] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  const finishes = useMemo(() => getProductFinishes(product), [product]);
  const [selectedFinish, setSelectedFinish] = useState<FinishPreset | null>(
    () => finishes[0] ?? null,
  );

  useEffect(() => {
    const matched = activeVariantId
      ? finishes.find((f) => f.variant?.id === activeVariantId)
      : undefined;
    setSelectedFinish(matched ?? finishes[0] ?? null);
  }, [activeVariantId, finishes]);

  useEffect(() => {
    setAnglePreset('hero');
    setDemoActive(false);
    setExplodeValue(0);
    setModelStatus(product.model3dUrl?.trim() ? 'loading_glb' : 'procedural');
    setCustomModelError(null);
  }, [product.id, product.model3dUrl]);

  // Live state refs consumed by WebGL engine without rebuilding canvas
  const stateRef = useRef<{
    demoActive: boolean;
    targetExplode: number;
    finish: FinishPreset | null;
    angleRequest: AnglePreset | null;
  }>({
    demoActive: false,
    targetExplode: 0,
    finish: finishes[0] ?? null,
    angleRequest: 'hero',
  });

  const controllerRef = useRef<{
    triggerCamera: (preset: AnglePreset) => void;
    applyFinish: (finish: FinishPreset | null) => void;
    requestDraw: () => void;
  } | null>(null);

  useEffect(() => {
    stateRef.current.demoActive = demoActive;
    controllerRef.current?.requestDraw();
  }, [demoActive]);

  useEffect(() => {
    stateRef.current.targetExplode = explodeValue;
    controllerRef.current?.requestDraw();
  }, [explodeValue]);

  useEffect(() => {
    stateRef.current.finish = selectedFinish;
    controllerRef.current?.applyFinish(selectedFinish);
  }, [selectedFinish]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let controls: OrbitControls | null = null;
    let sharedRes: ReturnType<typeof createSharedHardwareResources> | null = null;
    let assembly: HardwareAssembly | null = null;
    let envTex: THREE.Texture | null = null;
    let contactShadowTex: THREE.CanvasTexture | null = null;
    let plinthMat: THREE.MeshStandardMaterial | null = null;
    let plinthGeo: THREE.CylinderGeometry | null = null;
    let shadowGeo: THREE.PlaneGeometry | null = null;
    let shadowMat: THREE.MeshBasicMaterial | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let themeObserver: MutationObserver | null = null;
    let onContextLost: ((e: Event) => void) | null = null;
    let onContextRestored: (() => void) | null = null;
    let handleControlStart: (() => void) | null = null;
    let handleControlChange: (() => void) | null = null;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let currentExplode = 0;
    let cameraGliding = false;
    let centerY = 0.34;
    let fitDistance = 1.45;
    const desiredCamPos = new THREE.Vector3(0.9, 0.8, 1.2);
    const desiredTarget = new THREE.Vector3(0, 0.34, 0);
    const clock = new THREE.Clock();

    const cleanup = () => {
      disposed = true;
      controllerRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
      if (controls) {
        if (handleControlStart) controls.removeEventListener('start', handleControlStart);
        if (handleControlChange) controls.removeEventListener('change', handleControlChange);
        controls.dispose();
      }
      if (renderer) {
        if (onContextLost) renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        if (onContextRestored) renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      }
      assembly?.dispose();
      sharedRes?.dispose();
      envTex?.dispose();
      contactShadowTex?.dispose();
      plinthGeo?.dispose();
      plinthMat?.dispose();
      shadowGeo?.dispose();
      shadowMat?.dispose();
      renderer?.dispose();
      if (renderer && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };

    const isSoftwareGl = detectSoftwareWebgl();
    const width = Math.max(container.clientWidth || container.offsetWidth || window.innerWidth || 300, 280);
    const height = Math.max(container.clientHeight || container.offsetHeight || 380, 320);
    const isMobileGpu = Math.min(window.innerWidth || width, width) < 768;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileGpu,
        powerPreference: isMobileGpu ? 'default' : 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      const maxDpr = isMobileGpu ? 1.5 : 2;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, width / Math.max(height, 1), 0.08, 40);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.minPolarAngle = 0.12;
      controls.minDistance = 0.6;
      controls.maxDistance = 4.2;

      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.3);
      keyLight.position.set(2.4, 3.8, 2.8);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(isMobileGpu ? 512 : 1024, isMobileGpu ? 512 : 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -1.5;
      keyLight.shadow.camera.right = 1.5;
      keyLight.shadow.camera.top = 1.5;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x262930, 0.88);
      scene.add(hemiLight);

      const rimLight = new THREE.DirectionalLight(0xbfd8ff, 0.95);
      rimLight.position.set(-2.5, 2.1, -2.6);
      scene.add(rimLight);

      // Pedestal stage
      plinthGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.06, 48);
      plinthMat = new THREE.MeshStandardMaterial({
        color: 0xe6e7e3,
        roughness: 0.72,
        metalness: 0.06,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = -0.03;
      plinth.receiveShadow = true;
      scene.add(plinth);

      contactShadowTex = createContactShadowTexture();
      shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
      shadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      });
      const contactPlane = new THREE.Mesh(shadowGeo, shadowMat);
      contactPlane.rotation.x = -Math.PI / 2;
      contactPlane.position.y = 0.002;
      scene.add(contactPlane);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      sharedRes = createSharedHardwareResources(maxAniso, isSoftwareGl);
      const holder = new THREE.Group();
      scene.add(holder);

      const applyThemeColors = () => {
        const dark = document.documentElement.classList.contains('dark');
        const bgColor = dark ? 0x15181c : 0xf2f3f0;
        scene.background = new THREE.Color(bgColor);
        scene.fog = new THREE.Fog(bgColor, 5.5, 14);
        if (plinthMat) {
          plinthMat.color.setHex(dark ? 0x20242a : 0xe4e6e1);
        }
        if (shadowMat) {
          shadowMat.opacity = dark ? 0.56 : 0.36;
        }
        hemiLight.groundColor.setHex(dark ? 0x14171c : 0xd0d4dc);
        hemiLight.intensity = dark ? 0.85 : 1.05;
      };
      applyThemeColors();

      const frameBounds = (boundsSize: THREE.Vector3) => {
        const maxSpan = Math.max(boundsSize.x, boundsSize.y, boundsSize.z, 0.55);
        centerY = Math.max(0.22, boundsSize.y * 0.48);
        fitDistance = Math.max(1.25, maxSpan * 1.95);
        desiredTarget.set(0, centerY, 0);
        desiredCamPos.copy(getPresetPosition('hero', centerY, fitDistance));
        controls!.target.copy(desiredTarget);
        camera.position.copy(desiredCamPos);
        controls!.update();
      };

      const mountAssembly = (next: HardwareAssembly) => {
        if (assembly) {
          holder.remove(assembly.root);
          assembly.dispose();
        }
        assembly = next;
        holder.add(next.root);
        if (stateRef.current.finish) {
          next.applyFinish(stateRef.current.finish);
        }
        next.setExplode(currentExplode);
        frameBounds(next.boundsSize);
      };

      const initialAsm = buildHardwareAssemblyForCategory(product.category, product, sharedRes);
      mountAssembly(initialAsm);
      if (!isSoftwareGl) {
        try {
          renderer.compile(scene, camera);
        } catch {
          // Compile lazily on first frame if mobile driver rejects pre-warm
        }
      }

      setWebglError(false);

      const afterDraw = (cb: () => void) => {
        const gl = renderer?.getContext() as WebGL2RenderingContext | null;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const stepFrame = () => {
        if (disposed || !renderer || !controls) return;
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        const dark = document.documentElement.classList.contains('dark');

        let keepAnimating = stateRef.current.demoActive;

        if (Math.abs(currentExplode - stateRef.current.targetExplode) > 0.002) {
          currentExplode = THREE.MathUtils.damp(
            currentExplode,
            stateRef.current.targetExplode,
            8,
            delta,
          );
          assembly?.setExplode(currentExplode);
          keepAnimating = true;
        } else if (currentExplode !== stateRef.current.targetExplode) {
          currentExplode = stateRef.current.targetExplode;
          assembly?.setExplode(currentExplode);
        }

        if (cameraGliding) {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, lambda, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, lambda, delta);
          if (
            camera.position.distanceTo(desiredCamPos) < 0.015 &&
            controls.target.distanceTo(desiredTarget) < 0.01
          ) {
            cameraGliding = false;
          } else {
            keepAnimating = true;
          }
        }

        assembly?.updateDemo(elapsed, delta, stateRef.current.demoActive, dark);

        const dampingChanged = controls.update();
        if (dampingChanged && controls.enableDamping) {
          const dist = _camDir.subVectors(camera.position, desiredCamPos).lengthSq();
          if (cameraGliding || dist > 0.0001) {
            // OrbitControls update returns true during active damping
          }
        }

        renderer.render(scene, camera);

        const finishTick = () => {
          renderBusy = false;
          if (disposed) return;
          if (keepAnimating || renderDirty) {
            requestDraw();
          }
        };

        if (isSoftwareGl) {
          afterDraw(finishTick);
        } else {
          finishTick();
        }
      };

      function requestDraw() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(stepFrame);
      }

      if (product.model3dUrl?.trim()) {
        setModelStatus('loading_glb');
        setCustomModelError(null);
        void loadCustomGlbAssembly(product.model3dUrl)
          .then((glbAsm) => {
            if (disposed) {
              glbAsm.dispose();
              return;
            }
            mountAssembly(glbAsm);
            setModelStatus('custom_glb');
            setCustomModelError(null);
            requestDraw();
          })
          .catch((err) => {
            if (!disposed) {
              setModelStatus('procedural');
              const msg = err instanceof Error ? err.message : 'Unable to decode custom 3D model.';
              setCustomModelError(msg.slice(0, 140));
            }
          });
      } else {
        setModelStatus('procedural');
        setCustomModelError(null);
      }

      controllerRef.current = {
        triggerCamera: (preset) => {
          desiredTarget.set(0, centerY, 0);
          desiredCamPos.copy(getPresetPosition(preset, centerY, fitDistance));
          cameraGliding = true;
          requestDraw();
        },
        applyFinish: (finish) => {
          if (finish && assembly) {
            assembly.applyFinish(finish);
            requestDraw();
          }
        },
        requestDraw,
      };

      handleControlStart = () => {
        cameraGliding = false;
      };
      handleControlChange = () => {
        requestDraw();
      };
      controls.addEventListener('start', handleControlStart);
      controls.addEventListener('change', handleControlChange);

      onContextLost = (e: Event) => {
        e.preventDefault();
        if (!disposed) setWebglError(true);
      };
      onContextRestored = () => {
        if (!disposed) {
          setWebglError(false);
          requestDraw();
        }
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      resizeObserver = new ResizeObserver(() => {
        if (disposed || !renderer) return;
        const w = Math.max(container.clientWidth || container.offsetWidth || 300, 280);
        const h = Math.max(container.clientHeight || container.offsetHeight || 380, 320);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestDraw();
      });
      resizeObserver.observe(container);

      themeObserver = new MutationObserver(() => {
        applyThemeColors();
        requestDraw();
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });

      requestDraw();
    } catch {
      cleanup();
      setWebglError(true);
      return;
    }

    return cleanup;
  }, [product]);

  if (webglError) {
    return (
      <div className="flex h-[420px] flex-col items-center justify-center rounded-3xl border border-line bg-well px-6 text-center">
        <p className="font-display text-base font-semibold text-ink">3D preview unavailable</p>
        <p className="mt-1 max-w-sm text-xs text-muted">
          Your browser does not support WebGL acceleration right now. Switch back to Photos above to inspect all product angles.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-well">
      <div className="relative h-[380px] w-full sm:h-[460px]">
        <div ref={mountRef} className="h-full w-full" />

        <div className="pointer-events-none absolute left-3.5 top-3.5 flex max-w-[70%] flex-col items-start gap-1.5">
          <span className="rounded-full border border-line bg-surface/90 px-3 py-1 text-[11px] font-medium text-ink">
            {modelStatus === 'loading_glb'
              ? 'Loading 3D scan...'
              : modelStatus === 'custom_glb'
                ? 'Exact 3D Scan · Drag to orbit'
                : 'Interactive 3D · Drag to orbit'}
          </span>
          {customModelError && (
            <span className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-1 text-[10px] leading-snug text-[#92400E] shadow-sm dark:border-[#78350F] dark:bg-[#2B1F0A] dark:text-[#FCD34D]">
              Showing standard model — custom 3D file failed: {customModelError}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setAnglePreset('hero');
            controllerRef.current?.triggerCamera('hero');
          }}
          aria-label="Reset 3D camera"
          className="absolute right-3.5 top-3.5 inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3 text-xs font-medium text-ink hover:border-ink cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Unified non-occluding control bar below canvas */}
      <div className="flex flex-col gap-3 border-t border-line bg-surface p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto">
            {ANGLE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setAnglePreset(p.id);
                  controllerRef.current?.triggerCamera(p.id);
                }}
                className={`min-h-[32px] rounded-full px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  anglePreset === p.id
                    ? 'bg-ink text-canvas'
                    : 'border border-line bg-well text-ink-secondary hover:text-ink'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoActive((prev) => !prev)}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                demoActive
                  ? 'bg-accent text-white'
                  : 'border border-line bg-well text-ink hover:border-ink'
              }`}
            >
              {demoActive ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{demoActive ? 'Stop Demo' : DEMO_LABELS[product.category]}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex flex-1 items-center gap-2.5 text-xs text-ink-secondary">
            <Layers className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="shrink-0 font-medium text-ink">Explode</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={explodeValue}
              onChange={(e) => setExplodeValue(Number(e.target.value))}
              aria-label="Explode hardware layers"
              className="h-1.5 w-full cursor-pointer accent-ink"
            />
            <span className="w-8 text-right font-mono text-[11px] text-muted tabular-nums">
              {Math.round(explodeValue * 100)}%
            </span>
          </label>

          {finishes.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {finishes.map((finish) => {
                const active = selectedFinish?.id === finish.id;
                return (
                  <button
                    key={finish.id}
                    type="button"
                    onClick={() => setSelectedFinish(finish)}
                    title={finish.label}
                    className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-accent bg-well text-ink'
                        : 'border-line bg-surface text-muted hover:text-ink'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: finish.swatchHex }}
                    />
                    <span className="max-w-[110px] truncate">{finish.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
