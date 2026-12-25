import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw } from 'lucide-react';
import type { Product } from '../../types';
import {
  buildHardwareAssemblyForCategory,
  createSharedHardwareResources,
  type HardwareAssembly,
} from '../../lib/three/hardwareBuilders';
import { loadCustomGlbAssembly } from '../../lib/three/glbLoader';
import { createContactShadowTexture } from '../../lib/three/textures';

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

function getHeroPosition(centerY: number, dist: number): THREE.Vector3 {
  return new THREE.Vector3(dist * 0.62, centerY + dist * 0.32, dist * 0.82);
}

interface Product3DViewerProps {
  product: Product;
  activeVariantId?: string | null;
  onBackToPhotos?: () => void;
}

export function Product3DViewer({ product, onBackToPhotos }: Product3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const customUrl = (product.model3dUrl ?? '').trim();
  const hasCustomModel = customUrl.length > 0;

  const [modelStatus, setModelStatus] = useState<'procedural' | 'loading_glb' | 'custom_glb' | 'error'>(
    hasCustomModel ? 'loading_glb' : 'procedural',
  );
  const [loadingLabel, setLoadingLabel] = useState('Loading 3D model...');
  const [customModelError, setCustomModelError] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const controllerRef = useRef<{
    resetCamera: () => void;
    requestDraw: () => void;
  } | null>(null);

  useEffect(() => {
    setModelStatus(hasCustomModel ? 'loading_glb' : 'procedural');
    setLoadingLabel('Loading 3D model...');
    setCustomModelError(null);
  }, [product.id, customUrl, hasCustomModel, retryCount]);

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
      controls.minDistance = 0.55;
      controls.maxDistance = 4.2;

      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        pmrem.dispose();
      } catch {
        // Low-memory / Low Power Mode GPUs can still render with directional + hemisphere lights
        envTex = null;
      }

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
        desiredCamPos.copy(getHeroPosition(centerY, fitDistance));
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
        frameBounds(next.boundsSize);
        if (!isSoftwareGl) {
          try {
            renderer?.compile(scene, camera);
          } catch {
            // Lazy compile on render if driver rejects pre-warm
          }
        }
      };

      // Frame stage initially while model loads
      frameBounds(new THREE.Vector3(0.6, 0.65, 0.6));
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
        let keepAnimating = false;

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

        controls.update();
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

      if (hasCustomModel) {
        // Never mount fallback standing fan when a custom .glb URL is configured
        setModelStatus('loading_glb');
        setLoadingLabel('Loading 3D model...');
        setCustomModelError(null);
        void loadCustomGlbAssembly(customUrl, (stage) => {
          if (!disposed) setLoadingLabel(stage);
        })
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
              console.warn('[3D Viewer] Failed to load model:', err);
              setModelStatus('error');
              setCustomModelError(
                'Switch back to Photos to inspect every angle, or tap Try Again.',
              );
            }
          });
      } else {
        const maxAniso = renderer.capabilities.getMaxAnisotropy();
        sharedRes = createSharedHardwareResources(maxAniso, isSoftwareGl);
        const fallbackAsm = buildHardwareAssemblyForCategory(product.category, product, sharedRes);
        mountAssembly(fallbackAsm);
        setModelStatus('procedural');
        setCustomModelError(null);
      }

      controllerRef.current = {
        resetCamera: () => {
          desiredTarget.set(0, centerY, 0);
          desiredCamPos.copy(getHeroPosition(centerY, fitDistance));
          cameraGliding = true;
          requestDraw();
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
  }, [product.id, product.category, customUrl, hasCustomModel, retryCount]);

  if (webglError) {
    return (
      <div className="flex h-[380px] flex-col items-center justify-center rounded-3xl border border-line bg-well px-6 text-center sm:h-[460px]">
        <p className="font-display text-base font-semibold text-ink">3D preview unavailable</p>
        <p className="mt-1 max-w-sm text-xs text-muted">
          Your browser does not support WebGL acceleration right now. Switch back to Photos above to inspect all product angles.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-3xl border border-line bg-well sm:h-[460px]">
      <div ref={mountRef} className="h-full w-full" />

      {modelStatus === 'loading_glb' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[rgba(242,243,242,0.82)] px-6 text-center dark:bg-[rgba(21,24,28,0.84)]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#cdd1cc] border-t-[#121417] dark:border-[#373f4c] dark:border-t-[#f3f5f7]" />
          <p className="mt-3 text-xs font-medium text-[#121417] dark:text-[#f3f5f7]">
            {loadingLabel}
          </p>
        </div>
      )}

      {modelStatus === 'error' && customModelError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f2f3f2] px-6 text-center dark:bg-[#1c2027]">
          <p className="font-display text-base font-semibold text-[#121417] dark:text-[#f3f5f7]">
            3D preview unavailable right now
          </p>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#5c6268] dark:text-[#919aa8]">
            {customModelError}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {onBackToPhotos && (
              <button
                type="button"
                onClick={onBackToPhotos}
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#121417] px-4 text-xs font-medium text-[#f8f9f8] hover:opacity-90 dark:bg-[#f3f5f7] dark:text-[#0c0e11] cursor-pointer"
              >
                Back to Photos
              </button>
            )}
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-medium cursor-pointer ${
                onBackToPhotos
                  ? 'border border-[#cdd1cc] bg-white text-[#121417] hover:border-[#121417] dark:border-[#373f4c] dark:bg-[#14171c] dark:text-[#f3f5f7] dark:hover:border-[#f3f5f7]'
                  : 'bg-[#121417] text-[#f8f9f8] hover:opacity-90 dark:bg-[#f3f5f7] dark:text-[#0c0e11]'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      )}

      {modelStatus !== 'error' && (
        <>
          <div className="pointer-events-none absolute left-3.5 top-3.5">
            <span className="inline-block rounded-full border border-[#e4e6e3] bg-white px-3 py-1 text-[11px] font-medium text-[#121417] shadow-sm dark:border-[#272c35] dark:bg-[#14171c] dark:text-[#f3f5f7]">
              {modelStatus === 'loading_glb' ? 'Loading 3D...' : 'Drag to rotate · Pinch/scroll to zoom'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => controllerRef.current?.resetCamera()}
            aria-label="Reset 3D camera"
            className="absolute right-3.5 top-3.5 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e4e6e3] bg-white px-3 text-xs font-medium text-[#121417] shadow-sm hover:border-[#121417] dark:border-[#272c35] dark:bg-[#14171c] dark:text-[#f3f5f7] dark:hover:border-[#f3f5f7] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </>
      )}
    </div>
  );
}
