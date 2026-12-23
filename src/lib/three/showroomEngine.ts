import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { Product, ProductCategory } from '../../types';
import { CATEGORY_LABELS } from '../format';
import {
  buildHardwareAssemblyForCategory,
  createSharedHardwareResources,
  type HardwareAssembly,
  type SharedHardwareResources,
} from './hardwareBuilders';
import { loadCustomGlbAssembly } from './glbLoader';
import {
  createArchitecturalFloorTexture,
  createContactShadowTexture,
  createZonePlacardTexture,
} from './textures';
import { getProductFinishes, type FinishPreset } from './variantFinish';

export type CameraPreset = 'hero' | 'front' | 'side' | 'top' | 'back';

export interface ShowroomCallbacks {
  onHoverProduct: (product: Product | null, screenPos?: { x: number; y: number }) => void;
  onSelectProduct: (product: Product) => void;
  onCustomModelState?: (state: 'idle' | 'loading' | 'loaded' | 'fallback') => void;
  onCustomModelError?: (message: string | null) => void;
  onWebglLost?: (lost: boolean) => void;
  onInspectLabels?: (labels: string[]) => void;
}

interface ProductDisplaySlot {
  product: Product;
  category: ProductCategory;
  group: THREE.Group;
  plinthTopY: number;
  ringMat: THREE.MeshStandardMaterial;
  hitProxy: THREE.Mesh;
  assembly: HardwareAssembly;
  activeFinish: FinishPreset;
  worldCenter: THREE.Vector3;
  facingYaw: number;
  customGlbLoaded: boolean;
}

interface BayConfig {
  category: ProductCategory;
  angle: number; // angle around arc center
  title: string;
  subtitle: string;
}

const BAYS: BayConfig[] = [
  { category: 'solar_fans', angle: -0.96, title: 'Solar Fans', subtitle: 'DC Brushless Cooling' },
  { category: 'routers', angle: -0.48, title: '4G Routers', subtitle: 'All-Weather LTE' },
  { category: 'power_banks', angle: 0, title: 'Power Banks', subtitle: 'LiFePO4 & MPPT Hubs' },
  { category: 'speakers', angle: 0.48, title: 'Speakers', subtitle: 'Solar Acoustic Audio' },
  { category: 'lighting', angle: 0.96, title: 'Lighting', subtitle: 'High-CRI Solar Lamps' },
];

const ARC_RADIUS = 6.2;
const ARC_CENTER_Z = 0.6;
const PLINTH_HEIGHT = 0.56;

// Reusable module-scope math objects (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareWebgl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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

export class ShowroomEngine {
  private container: HTMLElement;
  private callbacks: ShowroomCallbacks;
  private isSoftwareGl: boolean;
  private isMobileGpu: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster: THREE.Raycaster;
  private clock: THREE.Clock;
  private sharedRes: SharedHardwareResources;
  private contactShadowTex: THREE.CanvasTexture;
  private floorTexLight: THREE.CanvasTexture;
  private floorTexDark: THREE.CanvasTexture;
  private envTexture: THREE.Texture;

  // Architecture references for theme switching
  private floorMat!: THREE.MeshStandardMaterial;
  private wallMat!: THREE.MeshStandardMaterial;
  private plinthMat!: THREE.MeshStandardMaterial;
  private ribMat!: THREE.MeshStandardMaterial;
  private rimRingMat!: THREE.MeshStandardMaterial;
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private rectLightLeft: THREE.RectAreaLight | null = null;
  private rectLightRight: THREE.RectAreaLight | null = null;
  private placardMeshes: Array<{
    mesh: THREE.Mesh;
    bay: BayConfig;
    texLight: THREE.CanvasTexture;
    texDark: THREE.CanvasTexture;
  }> = [];

  private showcaseGroup = new THREE.Group();
  private slots: ProductDisplaySlot[] = [];
  private bayFocusOffsets = new Map<ProductCategory, { camPos: THREE.Vector3; target: THREE.Vector3 }>();
  private categoryRowCount = 1;

  // Dynamic states
  private isDark = false;
  private activeCategory: 'all' | ProductCategory = 'all';
  private hoveredProductId: string | null = null;
  private inspectedProductId: string | null = null;
  private demoActive = false;
  private targetExplode = 0;
  private currentExplode = 0;

  // Damped camera glide state
  private cameraGliding = false;
  private desiredCamPos = new THREE.Vector3(0, 3.3, 6.4);
  private desiredTarget = new THREE.Vector3(0, 0.9, -4.6);

  // Render pacing & cleanup
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private continuousRunning = false;
  private lastPointerRaycast = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialDark: boolean,
    callbacks: ShowroomCallbacks,
  ) {
    this.container = container;
    this.isDark = initialDark;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebgl();

    const width = Math.max(container.clientWidth || container.offsetWidth || window.innerWidth || 320, 300);
    const height = Math.max(container.clientHeight || container.offsetHeight || Math.round(window.innerHeight * 0.72) || 420, 320);
    this.isMobileGpu = Math.min(window.innerWidth || width, width) < 768;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileGpu,
      powerPreference: this.isMobileGpu ? 'default' : 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const maxDpr = this.isMobileGpu ? 1.5 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 65);
    this.camera.position.copy(this.desiredCamPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.15;
    this.controls.minDistance = 0.68;
    this.controls.maxDistance = 14.5;
    this.controls.target.copy(this.desiredTarget);
    this.controls.update();

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    this.clock = new THREE.Clock();

    // Procedural RoomEnvironment reflections on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.sharedRes = createSharedHardwareResources(maxAniso, this.isSoftwareGl);
    this.contactShadowTex = createContactShadowTexture();
    this.floorTexLight = createArchitecturalFloorTexture(maxAniso, false);
    this.floorTexDark = createArchitecturalFloorTexture(maxAniso, true);

    this.buildArchitectureAndLighting(maxAniso);
    this.scene.add(this.showcaseGroup);
    this.applyTheme(initialDark);

    // Pre-warm shaders once on GPU without crashing mobile drivers
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Fallback: shaders compile lazily on first draw
      }
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.requestRender();
  }

  private buildArchitectureAndLighting(maxAniso: number) {
    // Horizon fog & background color (synced cleanly in applyTheme)
    this.scene.background = new THREE.Color(0xf3f2ee);
    this.scene.fog = new THREE.FogExp2(0xf3f2ee, 0.032);

    // 3-Point Studio + Pavilion Lighting Rig (<= 1 shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0xd8cfc2, 0.85);
    this.hemiLight.position.set(0, 14, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    this.keyLight.position.set(6, 12, 7);
    this.keyLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isMobileGpu ? 1024 : 2048;
    this.keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 32;
    this.keyLight.shadow.camera.left = -11;
    this.keyLight.shadow.camera.right = 11;
    this.keyLight.shadow.camera.top = 11;
    this.keyLight.shadow.camera.bottom = -11;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd9e8ff, 0.75);
    this.rimLight.position.set(-7, 7, -10);
    this.scene.add(this.rimLight);

    // RectAreaLight LTC shaders can exhaust fragment uniforms on older mobile GPUs
    if (!this.isSoftwareGl && !this.isMobileGpu) {
      try {
        RectAreaLightUniformsLib.init();
        this.rectLightLeft = new THREE.RectAreaLight(0xfffaf0, 2.2, 6, 1.6);
        this.rectLightLeft.position.set(-4, 5.2, -1);
        this.rectLightLeft.lookAt(-2, 0, -4.5);
        this.scene.add(this.rectLightLeft);

        this.rectLightRight = new THREE.RectAreaLight(0xf2f6ff, 2.0, 6, 1.6);
        this.rectLightRight.position.set(4, 5.2, -1);
        this.rectLightRight.lookAt(2, 0, -4.5);
        this.scene.add(this.rectLightRight);
      } catch {
        this.rectLightLeft = null;
        this.rectLightRight = null;
      }
    }

    // Architectural Pavilion Floor
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.floorTexLight,
      roughness: 0.72,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(36, 64), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle Center Floor Inlay Ring
    this.rimRingMat = new THREE.MeshStandardMaterial({
      color: 0xb87314,
      roughness: 0.42,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const galleryArcInlay = new THREE.Mesh(
      new THREE.RingGeometry(ARC_RADIUS - 1.15, ARC_RADIUS - 1.09, 96, 1, Math.PI * 0.14, Math.PI * 0.72),
      this.rimRingMat,
    );
    galleryArcInlay.rotation.x = -Math.PI / 2;
    galleryArcInlay.rotation.z = Math.PI;
    galleryArcInlay.position.set(0, 0.008, ARC_CENTER_Z);
    this.scene.add(galleryArcInlay);

    // Curved Open Architectural Pavilion Columns & Skylight Arcade (no boxy cage)
    this.wallMat = new THREE.MeshStandardMaterial({
      color: 0xe6e4de,
      roughness: 0.85,
      metalness: 0.04,
    });
    this.ribMat = new THREE.MeshStandardMaterial({
      color: 0x9b7a52,
      roughness: 0.62,
      metalness: 0.15,
    });
    this.plinthMat = new THREE.MeshStandardMaterial({
      color: 0xf6f5f2,
      roughness: 0.48,
      metalness: 0.08,
    });

    const columnCount = 11;
    const colRadius = ARC_RADIUS + 2.45;
    for (let i = 0; i < columnCount; i++) {
      const t = i / (columnCount - 1);
      const angle = THREE.MathUtils.lerp(-1.28, 1.28, t);
      const cx = Math.sin(angle) * colRadius;
      const cz = ARC_CENTER_Z - Math.cos(angle) * colRadius;

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 0.75), this.wallMat);
      fin.position.set(cx, 2.2, cz);
      fin.rotation.y = -angle;
      fin.castShadow = !this.isSoftwareGl;
      fin.receiveShadow = true;
      this.scene.add(fin);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.4, 0.78), this.ribMat);
      trim.position.set(cx, 2.2, cz);
      trim.rotation.y = -angle;
      this.scene.add(trim);
    }

    // Overhead Architectural Curved Pergola Beam Ring
    const canopyArc = new THREE.Mesh(
      new THREE.TorusGeometry(colRadius - 0.15, 0.16, 12, 64, Math.PI * 0.84),
      this.ribMat,
    );
    canopyArc.rotation.x = Math.PI / 2;
    canopyArc.rotation.z = Math.PI + Math.PI * 0.08;
    canopyArc.position.set(0, 4.35, ARC_CENTER_Z);
    this.scene.add(canopyArc);

    // Architectural Zone Placards & Bay Camera Anchors
    BAYS.forEach((bay) => {
      const bx = Math.sin(bay.angle) * ARC_RADIUS;
      const bz = ARC_CENTER_Z - Math.cos(bay.angle) * ARC_RADIUS;

      const placardRadius = ARC_RADIUS + 1.85;
      const px = Math.sin(bay.angle) * placardRadius;
      const pz = ARC_CENTER_Z - Math.cos(bay.angle) * placardRadius;

      const texLight = createZonePlacardTexture(maxAniso, bay.title, bay.subtitle, false);
      const texDark = createZonePlacardTexture(maxAniso, bay.title, bay.subtitle, true);

      const placardMat = new THREE.MeshStandardMaterial({
        map: this.isDark ? texDark : texLight,
        roughness: 0.45,
        metalness: 0.08,
      });
      const placard = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.56, 0.06), placardMat);
      placard.position.set(px, 2.45, pz);
      placard.rotation.y = -bay.angle;
      this.scene.add(placard);
      this.placardMeshes.push({ mesh: placard, bay, texLight, texDark });

      // Camera anchor looking squarely into that zone
      const inX = Math.sin(bay.angle);
      const inZ = -Math.cos(bay.angle);
      const camPos = new THREE.Vector3(
        bx - inX * 3.15,
        1.78,
        bz - inZ * 3.15,
      );
      const target = new THREE.Vector3(bx, 0.85, bz);
      this.bayFocusOffsets.set(bay.category, { camPos, target });
    });
  }

  public applyTheme(dark: boolean) {
    this.isDark = dark;
    const bgColor = dark ? 0x0c0e11 : 0xf4f3ef;
    (this.scene.background as THREE.Color).setHex(bgColor);
    if (this.scene.fog) {
      this.scene.fog.color.setHex(bgColor);
    }

    this.floorMat.map = dark ? this.floorTexDark : this.floorTexLight;
    this.floorMat.roughness = dark ? 0.62 : 0.75;
    this.floorMat.needsUpdate = true;

    this.wallMat.color.setHex(dark ? 0x181c23 : 0xe6e4de);
    this.ribMat.color.setHex(dark ? 0x3b352d : 0xa58357);
    this.plinthMat.color.setHex(dark ? 0x1c2129 : 0xf7f6f2);

    this.hemiLight.color.setHex(dark ? 0x9ab0cf : 0xf6f8fc);
    this.hemiLight.groundColor.setHex(dark ? 0x1b1e24 : 0xd4cabd);
    this.hemiLight.intensity = dark ? 0.58 : 0.92;

    this.keyLight.color.setHex(dark ? 0xffdfa8 : 0xfff5e4);
    this.keyLight.intensity = dark ? 1.15 : 1.55;

    this.rimLight.color.setHex(dark ? 0x7cb0ff : 0xd9e8ff);
    this.rimLight.intensity = dark ? 1.1 : 0.72;

    if (this.rectLightLeft) this.rectLightLeft.intensity = dark ? 1.2 : 2.3;
    if (this.rectLightRight) this.rectLightRight.intensity = dark ? 1.1 : 2.1;

    this.placardMeshes.forEach(({ mesh, texLight, texDark }) => {
      const m = mesh.material as THREE.MeshStandardMaterial;
      m.map = dark ? texDark : texLight;
      m.needsUpdate = true;
    });

    this.requestRender();
  }

  private getOverviewPose(): { camPos: THREE.Vector3; target: THREE.Vector3 } {
    const aspect = this.camera.aspect || 1;
    const portraitExtraZ = aspect < 0.9 ? (0.9 - aspect) * 4.8 : 0;
    return {
      camPos: new THREE.Vector3(0, 3.35 + portraitExtraZ * 0.25, 6.75 + portraitExtraZ),
      target: new THREE.Vector3(0, 0.85, -4.4),
    };
  }

  private getCategoryFocusPose(category: ProductCategory): { camPos: THREE.Vector3; target: THREE.Vector3 } {
    const bay = BAYS.find((b) => b.category === category) ?? BAYS[2];
    const extraRows = Math.max(0, this.categoryRowCount - 1);
    const aspect = this.camera.aspect || 1;
    const portraitPullback = aspect < 0.95 ? (0.95 - aspect) * 2.3 : 0;

    const frontRadius = extraRows > 0 ? ARC_RADIUS - 0.55 : ARC_RADIUS;
    const centerRadius = frontRadius + extraRows * 0.72;
    const bx = Math.sin(bay.angle) * centerRadius;
    const bz = ARC_CENTER_Z - Math.cos(bay.angle) * centerRadius;

    const inX = Math.sin(bay.angle);
    const inZ = -Math.cos(bay.angle);
    const dist = 3.15 + extraRows * 1.45 + portraitPullback;

    return {
      camPos: new THREE.Vector3(
        bx - inX * dist,
        1.72 + extraRows * 0.62 + portraitPullback * 0.25,
        bz - inZ * dist,
      ),
      target: new THREE.Vector3(
        bx,
        0.78 + extraRows * 0.14 - (aspect < 1 ? 0.12 : 0),
        bz,
      ),
    };
  }

  public setCatalogLayout(
    products: Product[],
    category: 'all' | ProductCategory,
    _bayPage = 0,
  ) {
    this.activeCategory = category;

    // Dispose existing showcase slots cleanly
    this.clearSlots();

    const activeOnly = products.filter((p) => p.active);

    if (category === 'all') {
      this.categoryRowCount = 1;
      // Populate all 5 curved gallery bays cleanly
      BAYS.forEach((bay) => {
        const items = activeOnly.filter((p) => p.category === bay.category).slice(0, 3);
        if (items.length === 0) return;

        const spread = items.length === 1 ? [0] : items.length === 2 ? [-0.14, 0.14] : [-0.21, 0, 0.21];
        items.forEach((product, idx) => {
          const angle = bay.angle + spread[idx];
          const px = Math.sin(angle) * ARC_RADIUS;
          const pz = ARC_CENTER_Z - Math.cos(angle) * ARC_RADIUS;
          const facingYaw = Math.atan2(-px, -pz + ARC_CENTER_Z * 0.4);
          this.mountProductSlot(product, px, pz, facingYaw, PLINTH_HEIGHT);
        });
      });
    } else {
      // Display ALL active products under the selected category using a tiered amphitheater curve
      const bay = BAYS.find((b) => b.category === category) ?? BAYS[2];
      const catItems = activeOnly.filter((p) => p.category === category);
      const ROW_CAP = 5;
      const rowCount = Math.max(1, Math.ceil(catItems.length / ROW_CAP));
      this.categoryRowCount = rowCount;

      catItems.forEach((product, idx) => {
        const row = Math.floor(idx / ROW_CAP);
        const col = idx % ROW_CAP;
        const rowEnd = Math.min(catItems.length, (row + 1) * ROW_CAP);
        const itemsInRow = rowEnd - row * ROW_CAP;

        // Tiered radius & plinth height so back rows step up clearly behind front rows
        const rowRadius =
          rowCount === 1
            ? ARC_RADIUS
            : ARC_RADIUS - 0.55 + row * 1.48;
        const rowPlinthHeight =
          rowCount === 1
            ? PLINTH_HEIGHT
            : 0.46 + row * 0.26;

        const stepAngle = Math.max(0.18, 1.38 / Math.max(rowRadius, 4.5));
        const staggerOffset = row % 2 === 1 && itemsInRow % 2 === 0 ? 0 : row % 2 === 1 ? stepAngle * 0.35 : 0;
        const offsetIdx = col - (itemsInRow - 1) / 2;
        const angle = bay.angle + offsetIdx * stepAngle + staggerOffset;

        const px = Math.sin(angle) * rowRadius;
        const pz = ARC_CENTER_Z - Math.cos(angle) * rowRadius;
        const facingYaw = Math.atan2(-px, -pz + ARC_CENTER_Z * 0.4);
        this.mountProductSlot(product, px, pz, facingYaw, rowPlinthHeight);
      });
    }

    // Re-sync camera to overview or selected bay (unless inspecting a specific item)
    if (!this.inspectedProductId) {
      if (category === 'all') {
        const pose = this.getOverviewPose();
        this.glideCamera(pose.camPos, pose.target);
      } else {
        const pose = this.getCategoryFocusPose(category);
        this.glideCamera(pose.camPos, pose.target);
      }
    }

    this.requestRender();
  }

  private mountProductSlot(
    product: Product,
    x: number,
    z: number,
    facingYaw: number,
    plinthHeight = PLINTH_HEIGHT,
  ) {
    const slotGroup = new THREE.Group();
    slotGroup.position.set(x, 0, z);
    slotGroup.rotation.y = facingYaw;

    // Grounded Contact Shadow under plinth
    const plinthShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.18),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    plinthShadow.rotation.x = -Math.PI / 2;
    plinthShadow.position.y = 0.006;
    slotGroup.add(plinthShadow);

    // Sculpted Architectural Plinth
    const plinthMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.5, plinthHeight, 32),
      this.plinthMat,
    );
    plinthMesh.position.y = plinthHeight / 2;
    plinthMesh.castShadow = !this.isSoftwareGl;
    plinthMesh.receiveShadow = true;
    slotGroup.add(plinthMesh);

    // Accent Status Rim Ring around plinth cap
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xb87314,
      emissive: 0xb87314,
      emissiveIntensity: 0.06,
      roughness: 0.3,
      metalness: 0.7,
    });
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.448, 0.012, 10, 40), ringMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = plinthHeight - 0.018;
    slotGroup.add(rimMesh);

    // Hardware contact shadow on top of plinth
    const hwShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.76),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    hwShadow.rotation.x = -Math.PI / 2;
    hwShadow.position.y = plinthHeight + 0.004;
    slotGroup.add(hwShadow);

    // Build detailed composite solar hardware grounded right on plinthTopY
    const assembly = buildHardwareAssemblyForCategory(product.category, product, this.sharedRes);
    const finishes = getProductFinishes(product);
    const defaultFinish = finishes[0];
    assembly.applyFinish(defaultFinish);
    assembly.root.position.y = plinthHeight;
    slotGroup.add(assembly.root);

    // Dedicated Raycast Proxy Hitbox on layer 1 (zero heavy mesh traversal)
    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.5, 0.95),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitProxy.position.y = plinthHeight + 0.42;
    hitProxy.layers.set(1);
    hitProxy.userData.productId = product.id;
    slotGroup.add(hitProxy);

    this.showcaseGroup.add(slotGroup);

    const slot: ProductDisplaySlot = {
      product,
      category: product.category,
      group: slotGroup,
      plinthTopY: plinthHeight,
      ringMat,
      hitProxy,
      assembly,
      activeFinish: defaultFinish,
      worldCenter: new THREE.Vector3(x, plinthHeight + 0.34, z),
      facingYaw,
      customGlbLoaded: false,
    };
    this.slots.push(slot);

    // Attempt optional custom GLB load lazily if product defines model3dUrl
    if (product.model3dUrl && product.model3dUrl.trim()) {
      void this.tryUpgradeSlotWithGlb(slot, product.model3dUrl);
    }
  }

  private async tryUpgradeSlotWithGlb(slot: ProductDisplaySlot, url: string) {
    const isInspected = this.inspectedProductId === slot.product.id;
    if (isInspected) this.callbacks.onCustomModelState?.('loading');
    try {
      const customAssembly = await loadCustomGlbAssembly(url);
      if (this.disposed || !this.slots.includes(slot)) {
        customAssembly.dispose();
        return;
      }
      slot.group.remove(slot.assembly.root);
      slot.assembly.dispose();
      customAssembly.root.position.y = slot.plinthTopY;
      customAssembly.applyFinish(slot.activeFinish);
      customAssembly.setExplode(isInspected ? this.currentExplode : 0);
      slot.group.add(customAssembly.root);
      slot.assembly = customAssembly;
      slot.customGlbLoaded = true;
      if (this.inspectedProductId === slot.product.id) {
        this.callbacks.onCustomModelState?.('loaded');
        this.callbacks.onCustomModelError?.(null);
        this.callbacks.onInspectLabels?.(customAssembly.layerLabels);
      }
      this.requestRender();
    } catch (err) {
      if (this.inspectedProductId === slot.product.id) {
        this.callbacks.onCustomModelState?.('fallback');
        const msg = err instanceof Error ? err.message : 'Unable to decode custom 3D model.';
        this.callbacks.onCustomModelError?.(msg.slice(0, 140));
      }
    }
  }

  private clearSlots() {
    this.slots.forEach((s) => {
      this.showcaseGroup.remove(s.group);
      s.assembly.dispose();
      s.ringMat.dispose();
      s.hitProxy.geometry.dispose();
      (s.hitProxy.material as THREE.Material).dispose();
    });
    this.slots = [];
  }

  public inspectProduct(productId: string | null, preset: CameraPreset = 'hero') {
    this.inspectedProductId = productId;
    this.targetExplode = 0;

    if (!productId) {
      this.demoActive = false;
      this.callbacks.onInspectLabels?.([]);
      this.callbacks.onCustomModelState?.('idle');
      if (this.activeCategory === 'all') {
        const pose = this.getOverviewPose();
        this.glideCamera(pose.camPos, pose.target);
      } else {
        const pose = this.getCategoryFocusPose(this.activeCategory);
        this.glideCamera(pose.camPos, pose.target);
      }
      this.slots.forEach((s) => s.assembly.setExplode(0));
      this.requestRender();
      return;
    }

    const slot = this.slots.find((s) => s.product.id === productId);
    if (!slot) return;

    this.callbacks.onInspectLabels?.(slot.assembly.layerLabels);
    if (slot.product.model3dUrl?.trim()) {
      this.callbacks.onCustomModelState?.(slot.customGlbLoaded ? 'loaded' : 'loading');
    } else {
      this.callbacks.onCustomModelState?.('idle');
    }

    this.setCameraPreset(preset);
  }

  public setCameraPreset(preset: CameraPreset) {
    if (!this.inspectedProductId) return;
    const slot = this.slots.find((s) => s.product.id === this.inspectedProductId);
    if (!slot) return;

    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.92;
    const distScale = isPortrait ? THREE.MathUtils.clamp(1.08 / Math.max(aspect, 0.45), 1.05, 1.55) : 1;

    // On mobile portrait viewports, aim target slightly lower so hardware frames in the open top 65% above bottom dock
    const target = slot.worldCenter.clone();
    if (isPortrait) {
      target.y -= 0.14;
    }

    const fwdX = Math.sin(slot.facingYaw);
    const fwdZ = Math.cos(slot.facingYaw);
    const rightX = Math.cos(slot.facingYaw);
    const rightZ = -Math.sin(slot.facingYaw);

    const pos = target.clone();
    switch (preset) {
      case 'front':
        pos.x += fwdX * 1.36 * distScale;
        pos.z += fwdZ * 1.36 * distScale;
        pos.y += 0.14;
        break;
      case 'side':
        pos.x += rightX * 1.36 * distScale;
        pos.z += rightZ * 1.36 * distScale;
        pos.y += 0.18;
        break;
      case 'back':
        pos.x -= fwdX * 1.36 * distScale;
        pos.z -= fwdZ * 1.36 * distScale;
        pos.y += 0.18;
        break;
      case 'top':
        pos.x += fwdX * 0.28 * distScale;
        pos.z += fwdZ * 0.28 * distScale;
        pos.y += 1.38 * distScale;
        break;
      case 'hero':
      default:
        pos.x += (fwdX * 1.15 + rightX * 0.65) * distScale;
        pos.z += (fwdZ * 1.15 + rightZ * 0.65) * distScale;
        pos.y += 0.32;
        break;
    }

    this.glideCamera(pos, target);
  }

  public setFinishForInspected(finish: FinishPreset) {
    if (!this.inspectedProductId) return;
    const slot = this.slots.find((s) => s.product.id === this.inspectedProductId);
    if (!slot) return;
    slot.activeFinish = finish;
    slot.assembly.applyFinish(finish);
    this.requestRender();
  }

  public setDemoActive(active: boolean) {
    this.demoActive = active;
    if (active) {
      this.startLoop();
    } else {
      this.requestRender();
    }
  }

  public setExplodeTarget(val: number) {
    this.targetExplode = THREE.MathUtils.clamp(val, 0, 1);
    this.requestRender();
  }

  private glideCamera(pos: THREE.Vector3, target: THREE.Vector3) {
    this.desiredCamPos.copy(pos);
    this.desiredTarget.copy(target);
    this.cameraGliding = true;
    this.requestRender();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onControlStart = () => {
      // User manual drag/zoom immediately cancels scripted glide
      this.cameraGliding = false;
    };
    const onControlChange = () => {
      this.requestRender();
    };
    this.controls.addEventListener('start', onControlStart);
    this.controls.addEventListener('change', onControlChange);

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - this.lastPointerRaycast < 45) return;
      this.lastPointerRaycast = now;

      const rect = dom.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(_pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.showcaseGroup.children, true);
      const hitId = hits.length > 0 ? String(hits[0].object.userData.productId ?? '') : '';

      if (hitId !== (this.hoveredProductId ?? '')) {
        this.hoveredProductId = hitId || null;
        dom.style.cursor = this.hoveredProductId ? 'pointer' : 'grab';
        const matched = this.slots.find((s) => s.product.id === this.hoveredProductId)?.product ?? null;
        this.callbacks.onHoverProduct(
          matched,
          matched ? { x: e.clientX - rect.left, y: e.clientY - rect.top } : undefined,
        );
        this.requestRender();
      } else if (hitId) {
        const matched = this.slots.find((s) => s.product.id === hitId)?.product ?? null;
        this.callbacks.onHoverProduct(
          matched,
          matched ? { x: e.clientX - rect.left, y: e.clientY - rect.top } : undefined,
        );
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (!this.hoveredProductId) dom.style.cursor = 'grabbing';
    };

    const onPointerUp = (e: PointerEvent) => {
      dom.style.cursor = this.hoveredProductId ? 'pointer' : 'grab';
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) return; // Ignore drags

      const rect = dom.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.showcaseGroup.children, true);
      if (hits.length > 0) {
        const pid = String(hits[0].object.userData.productId ?? '');
        const slot = this.slots.find((s) => s.product.id === pid);
        if (slot) {
          this.callbacks.onSelectProduct(slot.product);
        }
      }
    };

    const onPointerLeave = () => {
      if (this.hoveredProductId) {
        this.hoveredProductId = null;
        this.callbacks.onHoverProduct(null);
        this.requestRender();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onWebglLost?.(true);
    };

    const onContextRestored = () => {
      this.callbacks.onWebglLost?.(false);
      this.requestRender();
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    (this as unknown as { _unbindEvents: () => void })._unbindEvents = () => {
      this.controls.removeEventListener('start', onControlStart);
      this.controls.removeEventListener('change', onControlChange);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth || this.container.offsetWidth || window.innerWidth || 320, 300);
    const height = Math.max(this.container.clientHeight || this.container.offsetHeight || 420, 320);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private stepScene(delta: number, elapsed: number): boolean {
    let keepAnimating = false;

    // 1. Damped camera glide
    if (this.cameraGliding) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desiredCamPos.x, 5.8, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desiredCamPos.y, 5.8, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredCamPos.z, 5.8, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.desiredTarget.x, 6.2, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.desiredTarget.y, 6.2, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.desiredTarget.z, 6.2, delta);

      const posDiff = _v1.copy(this.camera.position).distanceTo(this.desiredCamPos);
      const tgtDiff = _v2.copy(this.controls.target).distanceTo(this.desiredTarget);
      if (posDiff < 0.01 && tgtDiff < 0.01) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredTarget);
        this.cameraGliding = false;
      } else {
        keepAnimating = true;
      }
    }

    // 2. Damped exploded view interpolation
    const prevExplode = this.currentExplode;
    this.currentExplode = THREE.MathUtils.damp(this.currentExplode, this.targetExplode, 7.5, delta);
    if (Math.abs(this.currentExplode - this.targetExplode) > 0.002) {
      keepAnimating = true;
    } else {
      this.currentExplode = this.targetExplode;
    }

    // 3. Per-slot hover/inspect ring glow & hardware demo/explode animations
    for (const slot of this.slots) {
      const isInspected = slot.product.id === this.inspectedProductId;
      const isHovered = slot.product.id === this.hoveredProductId;

      const targetEmissive = isInspected ? 1.35 : isHovered ? 0.8 : 0.08;
      slot.ringMat.emissiveIntensity = THREE.MathUtils.damp(
        slot.ringMat.emissiveIntensity,
        targetEmissive,
        8,
        delta,
      );
      if (Math.abs(slot.ringMat.emissiveIntensity - targetEmissive) > 0.02) {
        keepAnimating = true;
      }

      if (isInspected && Math.abs(this.currentExplode - prevExplode) > 0.0001) {
        slot.assembly.setExplode(this.currentExplode);
      }

      // Live demo animation runs on inspected item when toggled OR subtly illuminates dark-mode lanterns
      const shouldRunDemo = isInspected && this.demoActive;
      slot.assembly.updateDemo(elapsed, delta, shouldRunDemo, this.isDark);
    }

    if (this.demoActive && this.inspectedProductId) {
      keepAnimating = true;
    }

    this.controls.update();
    return keepAnimating;
  }

  private startLoop() {
    if (this.continuousRunning || this.disposed) return;
    this.continuousRunning = true;
    this.clock.getDelta(); // reset spike

    const tick = () => {
      if (this.disposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.08);
      const elapsed = this.clock.getElapsedTime();
      const more = this.stepScene(delta, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (more || this.demoActive) {
        if (this.isSoftwareGl) {
          this.afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
      } else {
        this.continuousRunning = false;
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.continuousRunning) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.clock.getDelta();

    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const delta = Math.min(this.clock.getDelta(), 0.08) || 0.016;
      const elapsed = this.clock.getElapsedTime();
      const needsMore = this.stepScene(delta, elapsed);
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (this.disposed) return;
        if (needsMore || this.demoActive) {
          this.startLoop();
        } else if (this.renderDirty) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) this.afterDraw(done);
      else done();
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    (this as unknown as { _unbindEvents?: () => void })._unbindEvents?.();

    this.clearSlots();
    this.sharedRes.dispose();
    this.contactShadowTex.dispose();
    this.floorTexLight.dispose();
    this.floorTexDark.dispose();
    this.envTexture.dispose();
    this.placardMeshes.forEach(({ texLight, texDark }) => {
      texLight.dispose();
      texDark.dispose();
    });

    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });

    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export function getCategoryBayCount(products: Product[], category: 'all' | ProductCategory): number {
  const active = products.filter((p) => p.active);
  if (category === 'all') return active.length;
  return active.filter((p) => p.category === category).length;
}

export function getCategoryLabelForShowroom(category: 'all' | ProductCategory): string {
  return category === 'all' ? 'All Zones' : CATEGORY_LABELS[category];
}
