import * as THREE from 'three';
import type { Product, ProductCategory } from '../../types';
import {
  createAcousticMeshTextures,
  createLcdScreenController,
  createSolarCellTextures,
} from './textures';
import type { FinishPreset } from './variantFinish';

export interface ExplodableLayer {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  label: string;
}

export interface HardwareAssembly {
  root: THREE.Group;
  boundsSize: THREE.Vector3;
  layers: ExplodableLayer[];
  layerLabels: string[];
  updateDemo: (elapsed: number, delta: number, demoActive: boolean, isDark: boolean) => void;
  setExplode: (t: number) => void;
  applyFinish: (finish: FinishPreset) => void;
  dispose: () => void;
}

export interface SharedHardwareResources {
  solarMap: THREE.CanvasTexture;
  solarRoughnessMap: THREE.CanvasTexture;
  acousticMap: THREE.CanvasTexture;
  acousticBumpMap: THREE.CanvasTexture;
  maxAniso: number;
  isSoftwareGl: boolean;
  dispose: () => void;
}

export function createSharedHardwareResources(
  maxAniso: number,
  isSoftwareGl: boolean,
): SharedHardwareResources {
  const { map: solarMap, roughnessMap: solarRoughnessMap } = createSolarCellTextures(maxAniso);
  const { map: acousticMap, bumpMap: acousticBumpMap } = createAcousticMeshTextures(maxAniso);

  return {
    solarMap,
    solarRoughnessMap,
    acousticMap,
    acousticBumpMap,
    maxAniso,
    isSoftwareGl,
    dispose: () => {
      solarMap.dispose();
      solarRoughnessMap.dispose();
      acousticMap.dispose();
      acousticBumpMap.dispose();
    },
  };
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function createSolarPanelSubAssembly(
  width: number,
  height: number,
  thickness: number,
  res: SharedHardwareResources,
  frameMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  const frameShape = createRoundedRectShape(width, height, 0.025);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
  frameGeo.center();
  const frame = new THREE.Mesh(frameGeo, frameMat);
  group.add(frame);

  const cellMat = new THREE.MeshPhysicalMaterial({
    map: res.solarMap,
    roughnessMap: res.solarRoughnessMap,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  const cellGeo = new THREE.BoxGeometry(width - 0.05, height - 0.05, 0.008);
  const cells = new THREE.Mesh(cellGeo, cellMat);
  cells.position.z = thickness / 2 + 0.008;
  group.add(cells);

  return group;
}

function createBatteryPackCore(
  cellCount: number,
  accentMat: THREE.Material,
  pcbMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const cellGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.14, 14);
  const cellMat = new THREE.MeshStandardMaterial({
    color: 0x1a7f64,
    roughness: 0.32,
    metalness: 0.45,
  });

  const cols = Math.min(cellCount, 4);
  const spacing = 0.054;
  for (let i = 0; i < cellCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cell = new THREE.Mesh(cellGeo, cellMat);
    cell.position.set(
      (col - (cols - 1) / 2) * spacing,
      row * 0.052,
      0,
    );
    cell.rotation.z = Math.PI / 2;
    group.add(cell);
  }

  // MPPT / BMS controller PCB
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.16, cols * spacing), 0.012, 0.11),
    pcbMat,
  );
  pcb.position.set(0, -0.045, 0);
  group.add(pcb);

  // Copper inductor coil
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.008, 10, 18), accentMat);
  coil.position.set(0.03, -0.03, 0.02);
  coil.rotation.x = Math.PI / 2;
  group.add(coil);

  return group;
}

// ─── 1A. PORTABLE U-YOKE SOLAR DESK FAN KIT (arched crescent LED yoke + 4W PV panel + twin wired LED bulbs) ───
function buildPortableDeskSolarFanAssembly(
  _product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f1,
    roughness: 0.3,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.36,
    metalness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb87314,
    roughness: 0.28,
    metalness: 0.68,
  });
  const panelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e2229,
    roughness: 0.6,
    metalness: 0.18,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x171a20,
    roughness: 0.72,
    metalness: 0.12,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x4b515c,
    roughness: 0.36,
    metalness: 0.18,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x165b3d,
    roughness: 0.45,
    metalness: 0.25,
  });
  const crescentLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffd18a,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const bulbGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe2a6,
    emissiveIntensity: 0.25,
    roughness: 0.22,
  });
  const rockerRedMat = new THREE.MeshStandardMaterial({
    color: 0xc8232c,
    roughness: 0.35,
    metalness: 0.1,
  });
  const ledIndicatorGreen = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.85,
  });

  // 1. Wide Sculpted Desktop Plinth Foot + U-Yoke Arch + Front Control Console (grounded y = 0)
  const yokeChassisGroup = new THREE.Group();

  const footShape = createRoundedRectShape(0.38, 0.21, 0.095);
  const footGeo = new THREE.ExtrudeGeometry(footShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.01,
    bevelSegments: 3,
  });
  footGeo.center();
  const footMesh = new THREE.Mesh(footGeo, primaryMat);
  footMesh.rotation.x = Math.PI / 2;
  footMesh.position.set(0, 0.028, 0.01);
  yokeChassisGroup.add(footMesh);

  // Lower U-yoke saddle body
  const saddleGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.34, 0.14, 0.045), {
    depth: 0.095,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelThickness: 0.01,
    bevelSegments: 3,
  });
  saddleGeo.center();
  const saddleMesh = new THREE.Mesh(saddleGeo, primaryMat);
  saddleMesh.position.set(0, 0.115, 0);
  yokeChassisGroup.add(saddleMesh);

  // Left & Right sweeping U-Yoke arms cradling the fan head at y = 0.34
  for (const side of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.125, 0.065, 0),
      new THREE.Vector3(side * 0.185, 0.165, 0),
      new THREE.Vector3(side * 0.205, 0.27, 0),
      new THREE.Vector3(side * 0.202, 0.355, 0),
    ]);
    const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 22, 0.025, 14, false), primaryMat);
    yokeChassisGroup.add(armMesh);

    const pivotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.044, 18), primaryMat);
    pivotCap.rotation.z = Math.PI / 2;
    pivotCap.position.set(side * 0.195, 0.355, 0);
    yokeChassisGroup.add(pivotCap);

    // Sweeping front crescent glowing LED night lamp strip along lower wing
    const crescentCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.078, 0.056),
      new THREE.Vector3(side * 0.155, 0.125, 0.05),
      new THREE.Vector3(side * 0.19, 0.205, 0.036),
    ]);
    const crescentLight = new THREE.Mesh(
      new THREE.TubeGeometry(crescentCurve, 18, 0.017, 10, false),
      crescentLedMat,
    );
    yokeChassisGroup.add(crescentLight);
  }
  root.add(yokeChassisGroup);

  // Warm point light emitted by crescent LEDs & bulbs during Live Demo
  const deskLampLight = new THREE.PointLight(0xffcf88, 0, 3.6, 1.8);
  deskLampLight.position.set(0.08, 0.2, 0.34);
  root.add(deskLampLight);

  // 2. Recessed Charcoal Front Control Console + Internal LiFePO4 Pack
  const batteryControlGroup = new THREE.Group();
  const controlFace = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.105, 0.024), darkMat);
  controlFace.position.set(0, 0.115, 0.05);
  controlFace.rotation.x = -0.14;
  // 5V USB-A Out port
  const usbPort = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.017, 0.008), trimMat);
  usbPort.position.set(-0.05, 0.132, 0.062);
  // Twin DC 5V Out barrel sockets
  for (let d = 0; d < 2; d++) {
    const dcJack = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12), trimMat);
    dcJack.rotation.x = Math.PI / 2;
    dcJack.position.set(0.035 + d * 0.028, 0.132, 0.062);
    batteryControlGroup.add(dcJack);
  }
  // Twin rotary control dials (FAN left, LED right)
  for (const sx of [-0.044, 0.044]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 20), primaryMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(sx, 0.088, 0.065);
    batteryControlGroup.add(dial);
  }
  const powerLedPip = new THREE.Mesh(new THREE.SphereGeometry(0.004, 10, 8), ledIndicatorGreen);
  powerLedPip.position.set(0, 0.104, 0.063);

  const batteryPack = createBatteryPackCore(2, accentMat, pcbMat);
  batteryPack.scale.setScalar(0.65);
  batteryPack.position.set(0, 0.095, -0.005);
  batteryControlGroup.add(controlFace, usbPort, powerLedPip, batteryPack);
  root.add(batteryControlGroup);

  // 3. Fan Head Pivot centered inside U-Yoke arms (y = 0.355)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.355, 0);
  root.add(headPivot);

  // Motor Housing & Brushless DC Core
  const motorCoreGroup = new THREE.Group();
  const motorRearShell = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.11, 24), bladeMat);
  motorRearShell.rotation.x = Math.PI / 2;
  motorRearShell.position.z = -0.045;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.11, 14), trimMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.015;
  motorCoreGroup.add(motorRearShell, shaft);
  headPivot.add(motorCoreGroup);

  // 5-Blade Charcoal Rotor
  const bladeGroup = new THREE.Group();
  bladeGroup.position.z = 0.035;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.026, 24), bladeMat);
  hub.rotation.x = Math.PI / 2;
  bladeGroup.add(hub);

  const bladeShape = createRoundedRectShape(0.056, 0.115, 0.024);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelSize: 0.0015,
    bevelThickness: 0.0015,
    bevelSegments: 1,
  });
  for (let i = 0; i < 5; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i * Math.PI * 2) / 5;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, 0.082, 0);
    blade.rotation.y = 0.36;
    holder.add(blade);
    bladeGroup.add(holder);
  }
  headPivot.add(bladeGroup);

  // Protective Slatted Radial Cage & Front Grille Medallion
  const grilleGroup = new THREE.Group();
  grilleGroup.position.z = 0.035;
  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.01, 12, 42), bladeMat);
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.004, 8, 36), trimMat);
  midRing.position.z = 0.02;
  const backRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.007, 10, 36), bladeMat);
  backRim.position.z = -0.028;
  grilleGroup.add(outerRim, midRing, backRim);

  for (let s = 0; s < 18; s++) {
    const angle = (s * Math.PI * 2) / 18;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.168, 6), trimMat);
    spoke.position.set(Math.cos(angle) * 0.088, Math.sin(angle) * 0.088, 0.018);
    spoke.rotation.z = angle + Math.PI / 2;
    grilleGroup.add(spoke);
  }
  const centerHubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 24), bladeMat);
  centerHubCap.rotation.x = Math.PI / 2;
  centerHubCap.position.z = 0.028;
  grilleGroup.add(centerHubCap);
  headPivot.add(grilleGroup);

  // 4. Black-Framed 4W Monocrystalline Solar Panel Standing Left-Rear
  const panelHolder = new THREE.Group();
  panelHolder.position.set(-0.26, 0.22, -0.14);
  const pvPanel = createSolarPanelSubAssembly(0.29, 0.42, 0.018, res, panelFrameMat);
  pvPanel.rotation.x = -0.18;
  pvPanel.rotation.y = 0.22;
  // Protective rubber corner bumpers matching kit photo
  for (const cx of [-0.138, 0.138]) {
    for (const cy of [-0.202, 0.202]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.026), darkMat);
      bumper.position.set(cx, cy, 0);
      pvPanel.add(bumper);
    }
  }
  const panelLeg = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.012), darkMat);
  panelLeg.position.set(0, -0.09, -0.075);
  panelLeg.rotation.x = 0.42;
  panelHolder.add(pvPanel, panelLeg);
  root.add(panelHolder);

  // 5. Twin Wired Solar LED Bulbs with Red Switches resting foreground right
  const bulbsKitGroup = new THREE.Group();
  for (let b = 0; b < 2; b++) {
    const bulb = new THREE.Group();
    const bx = 0.22 + b * 0.095;
    const bz = 0.14 - b * 0.02;
    bulb.position.set(bx, 0, bz);
    bulb.rotation.y = -0.25;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.038, 20, 14), bulbGlowMat);
    dome.position.y = 0.038;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.032, 0.044, 18), primaryMat);
    collar.position.y = 0.072;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.019, 0.02, 16), primaryMat);
    cap.position.y = 0.1;
    // Signature red inline rocker switch housing on collar face
    const switchFace = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.01), rockerRedMat);
    switchFace.position.set(0, 0.056, 0.028);
    bulb.add(dome, collar, cap, switchFace);

    // Coiled wire loop leading toward DC 5V ports
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, 0.11, bz),
      new THREE.Vector3(bx + 0.01, 0.145, bz - 0.04),
      new THREE.Vector3(bx - 0.04, 0.02, bz - 0.06),
      new THREE.Vector3(0.045, 0.125, 0.055),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 20, 0.0032, 6, false), darkMat);
    bulbsKitGroup.add(bulb, cord);
  }
  root.add(bulbsKitGroup);

  enableShadows(root);

  const layers: ExplodableLayer[] = [
    {
      object: grilleGroup,
      basePos: grilleGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.04, 0.24),
      label: 'Radial Safety Grille',
    },
    {
      object: bladeGroup,
      basePos: bladeGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.02, 0.13),
      label: '5-Blade Rotor',
    },
    {
      object: motorCoreGroup,
      basePos: motorCoreGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.06, -0.14),
      label: 'Brushless DC Motor',
    },
    {
      object: batteryControlGroup,
      basePos: batteryControlGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, -0.02, 0.18),
      label: 'Battery & 5V Control PCB',
    },
    {
      object: panelHolder,
      basePos: panelHolder.position.clone(),
      explodeOffset: new THREE.Vector3(-0.18, 0.12, -0.1),
      label: '4W 6V Solar Panel',
    },
    {
      object: bulbsKitGroup,
      basePos: bulbsKitGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0.16, 0.08, 0.12),
      label: 'Twin Wired LED Bulbs',
    },
  ];

  let spinSpeed = 0;

  return {
    root,
    boundsSize: new THREE.Vector3(0.76, 0.62, 0.46),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (elapsed, delta, demoActive, isDark) => {
      const targetSpeed = demoActive ? 15.5 : 0;
      spinSpeed = THREE.MathUtils.damp(spinSpeed, targetSpeed, 4.5, delta);
      bladeGroup.rotation.z -= spinSpeed * delta;

      const targetCrescentGlow = demoActive ? (isDark ? 2.4 : 1.55) : isDark ? 0.55 : 0.25;
      const targetBulbGlow = demoActive ? (isDark ? 2.8 : 1.75) : 0.15;
      const targetFill = demoActive ? (isDark ? 2.4 : 0.9) : 0;

      crescentLedMat.emissiveIntensity = THREE.MathUtils.damp(
        crescentLedMat.emissiveIntensity,
        targetCrescentGlow,
        5,
        delta,
      );
      bulbGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        bulbGlowMat.emissiveIntensity,
        targetBulbGlow,
        5,
        delta,
      );
      deskLampLight.intensity = THREE.MathUtils.damp(deskLampLight.intensity, targetFill, 5, delta);

      if (demoActive) {
        headPivot.rotation.x = Math.sin(elapsed * 1.1) * 0.14;
      } else {
        headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, 0, 5, delta);
      }
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
    },
    applyFinish: (finish) => {
      primaryMat.color.setHex(finish.primaryHex);
      primaryMat.roughness = finish.roughness;
      primaryMat.metalness = finish.metalness;
      trimMat.color.setHex(finish.trimHex);
      accentMat.color.setHex(finish.accentHex);
      panelHolder.scale.setScalar(finish.panelScale);
    },
    dispose: () => {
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

// ─── 1B. SOLAR FAN (9-part architectural stand cooling fan + detached PV panel) ───
function buildStandSolarFanAssembly(
  product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xeaeced,
    roughness: 0.34,
    metalness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x7b828d,
    roughness: 0.24,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb87314,
    roughness: 0.28,
    metalness: 0.65,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f26,
    roughness: 0.72,
    metalness: 0.1,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb86628,
    roughness: 0.26,
    metalness: 0.88,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x165b3d,
    roughness: 0.45,
    metalness: 0.25,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x303640,
    roughness: 0.38,
    metalness: 0.18,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x22c55e,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  // 1. Weighted Lathe Base (grounded at y = 0)
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.245, 0.018),
    new THREE.Vector2(0.21, 0.048),
    new THREE.Vector2(0.06, 0.065),
    new THREE.Vector2(0, 0.065),
  ];
  const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 36), primaryMat);
  const baseControl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.06), darkMat);
  baseControl.position.set(0, 0.058, 0.12);
  const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, 0.014), ledMat);
  statusLed.position.set(0, 0.067, 0.13);
  const baseGroup = new THREE.Group();
  baseGroup.add(baseMesh, baseControl, statusLed);
  root.add(baseGroup);

  // 2. Internal Battery Core inside Base
  const batteryGroup = createBatteryPackCore(4, accentMat, pcbMat);
  batteryGroup.position.set(0, 0.028, 0);
  batteryGroup.scale.setScalar(0.85);
  root.add(batteryGroup);

  // 3. Telescoping Column
  const columnGroup = new THREE.Group();
  const outerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.38, 24), primaryMat);
  outerPole.position.y = 0.255;
  const innerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.26, 24), trimMat);
  innerPole.position.y = 0.50;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 24), accentMat);
  collar.position.y = 0.44;
  columnGroup.add(outerPole, innerPole, collar);
  root.add(columnGroup);

  // Head assembly pivot (y = 0.72)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0);
  root.add(headPivot);

  // 4. Motor Housing & Neck
  const motorShellGroup = new THREE.Group();
  const neckJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 20), darkMat);
  neckJoint.position.set(0, -0.08, 0);
  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.18, 28), primaryMat);
  motorBody.rotation.x = Math.PI / 2;
  motorBody.position.z = -0.06;
  const motorCap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 24, 16), primaryMat);
  motorCap.position.z = -0.15;
  motorShellGroup.add(neckJoint, motorBody, motorCap);
  headPivot.add(motorShellGroup);

  // 5. Internal Brushless Copper Stator Motor Core
  const motorCoreGroup = new THREE.Group();
  const copperStator = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.014, 12, 20), copperMat);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 16), trimMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.02;
  motorCoreGroup.add(copperStator, shaft);
  motorCoreGroup.position.z = -0.05;
  headPivot.add(motorCoreGroup);

  // 6. 5-Blade Aerodynamic Impeller
  const bladeGroup = new THREE.Group();
  bladeGroup.position.z = 0.055;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.04, 24), primaryMat);
  hub.rotation.x = Math.PI / 2;
  bladeGroup.add(hub);

  const bladeShape = createRoundedRectShape(0.068, 0.175, 0.028);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 1,
  });
  for (let i = 0; i < 5; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i * Math.PI * 2) / 5;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, 0.115, 0);
    blade.rotation.y = 0.34;
    holder.add(blade);
    bladeGroup.add(holder);
  }
  headPivot.add(bladeGroup);

  // 7. Protective Slatted Radial Grille + Brand Emblem
  const grilleGroup = new THREE.Group();
  grilleGroup.position.z = 0.055;
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.011, 14, 48), trimMat);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.005, 10, 40), trimMat);
  innerRing.position.z = 0.032;
  const backRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.005, 10, 36), trimMat);
  backRing.position.z = -0.038;
  grilleGroup.add(outerRing, innerRing, backRing);

  for (let s = 0; s < 16; s++) {
    const angle = (s * Math.PI * 2) / 16;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.24, 6), trimMat);
    spoke.position.set(Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, 0.028);
    spoke.rotation.z = angle + Math.PI / 2;
    grilleGroup.add(spoke);
  }

  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 24), accentMat);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.z = 0.042;
  grilleGroup.add(medallion);
  headPivot.add(grilleGroup);

  // 8. Detached Monocrystalline Solar Collector Panel alongside base
  const panelHolder = new THREE.Group();
  panelHolder.position.set(0.36, 0.21, -0.05);
  const panelMesh = createSolarPanelSubAssembly(0.34, 0.42, 0.018, res, trimMat);
  panelMesh.rotation.x = -0.45;
  panelMesh.rotation.y = -0.25;
  const kickstand = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.26, 0.014), darkMat);
  kickstand.position.set(0, -0.06, -0.09);
  kickstand.rotation.x = 0.45;
  panelHolder.add(panelMesh, kickstand);
  root.add(panelHolder);

  // Power cord curve connecting panel to base
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, 0.12, -0.05),
    new THREE.Vector3(0.24, 0.02, 0.02),
    new THREE.Vector3(0.18, 0.025, 0.02),
  ]);
  const cordMesh = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.005, 8, false), darkMat);
  root.add(cordMesh);

  enableShadows(root);

  const layers: ExplodableLayer[] = [
    {
      object: grilleGroup,
      basePos: grilleGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.28),
      label: 'Safety Grille',
    },
    {
      object: bladeGroup,
      basePos: bladeGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.15),
      label: '5-Blade Impeller',
    },
    {
      object: motorCoreGroup,
      basePos: motorCoreGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.04),
      label: 'Brushless DC Motor',
    },
    {
      object: motorShellGroup,
      basePos: motorShellGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.22),
      label: 'Motor Housing',
    },
    {
      object: batteryGroup,
      basePos: batteryGroup.position.clone(),
      explodeOffset: new THREE.Vector3(-0.26, 0.12, 0.08),
      label: 'LiFePO4 Battery Pack',
    },
    {
      object: panelHolder,
      basePos: panelHolder.position.clone(),
      explodeOffset: new THREE.Vector3(0.2, 0.1, 0.08),
      label: 'Monocrystalline PV Panel',
    },
  ];

  // Subtle model seed variation by product title length
  let spinSpeed = 0;

  return {
    root,
    boundsSize: new THREE.Vector3(0.85, 1.0, 0.56),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (elapsed, delta, demoActive) => {
      const targetSpeed = demoActive ? (product.title.includes('18') ? 16 : 13.5) : 0;
      spinSpeed = THREE.MathUtils.damp(spinSpeed, targetSpeed, 4.5, delta);
      bladeGroup.rotation.z -= spinSpeed * delta;
      if (demoActive) {
        headPivot.rotation.y = Math.sin(elapsed * 0.9) * 0.42;
        ledMat.emissiveIntensity = 1.4;
      } else {
        headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, 0, 5, delta);
        ledMat.emissiveIntensity = 0.25;
      }
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
    },
    applyFinish: (finish) => {
      primaryMat.color.setHex(finish.primaryHex);
      primaryMat.roughness = finish.roughness;
      primaryMat.metalness = finish.metalness;
      trimMat.color.setHex(finish.trimHex);
      accentMat.color.setHex(finish.accentHex);
      panelHolder.scale.setScalar(finish.panelScale);
    },
    dispose: () => {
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

function buildSolarFanAssembly(
  product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const hay = `${product.title} ${product.shortTagline}`.toLowerCase();
  if (/(mini|desk|portable|table|6\s*inch|8\s*inch|6″|8″)/i.test(hay)) {
    return buildPortableDeskSolarFanAssembly(product, res);
  }
  return buildStandSolarFanAssembly(product, res);
}

// ─── 2. OUTDOOR 4G SOLAR ROUTER (IP66 beveled body + dual antennas + solar wing + signal LEDs) ───
function buildSolarRouterAssembly(
  _product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xeaeced,
    roughness: 0.36,
    metalness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x6f7682,
    roughness: 0.25,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb87314,
    roughness: 0.3,
    metalness: 0.65,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.78,
    metalness: 0.12,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x114f3d,
    roughness: 0.42,
    metalness: 0.35,
  });

  // 1. Mounting Pedestal Foot (grounded at y = 0)
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.032, 32), darkMat);
  standBase.position.y = 0.016;
  const standNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.2, 20), trimMat);
  standNeck.position.y = 0.12;
  root.add(standBase, standNeck);

  // 2. Main IP66 Router Enclosure
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.38;
  root.add(bodyPivot);

  const shellShape = createRoundedRectShape(0.36, 0.28, 0.038);
  const backShellGeo = new THREE.ExtrudeGeometry(shellShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 3,
  });
  backShellGeo.center();
  const backShell = new THREE.Mesh(backShellGeo, primaryMat);
  backShell.position.z = -0.02;

  const frontFaceGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.34, 0.26, 0.034), {
    depth: 0.024,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
  frontFaceGeo.center();
  const frontFaceGroup = new THREE.Group();
  const frontFaceMesh = new THREE.Mesh(frontFaceGeo, primaryMat);
  const bezelTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.01), darkMat);
  bezelTrim.position.set(0, -0.02, 0.018);

  // 4 LED status indicator bars (Power, 4G, WiFi, Solar)
  const ledMaterials: THREE.MeshStandardMaterial[] = [];
  const ledColors = [0x22c55e, 0x38bdf8, 0x38bdf8, 0xf59e0b];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.MeshStandardMaterial({
      color: ledColors[i],
      emissive: ledColors[i],
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    ledMaterials.push(m);
    const pip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.008), m);
    pip.position.set(-0.072 + i * 0.048, -0.02, 0.024);
    frontFaceGroup.add(pip);
  }
  frontFaceGroup.add(frontFaceMesh, bezelTrim);
  frontFaceGroup.position.z = 0.042;
  bodyPivot.add(backShell, frontFaceGroup);

  // 3. Internal RF Board + LiFePO4 Cell Core
  const internalGroup = createBatteryPackCore(3, accentMat, pcbMat);
  const simSlot = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.01, 0.035), trimMat);
  simSlot.position.set(-0.05, 0.015, 0);
  internalGroup.add(simSlot);
  internalGroup.position.z = 0;
  bodyPivot.add(internalGroup);

  // 4. Dual High-Gain RP-SMA Antennas
  const antennasGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const brassNut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.026, 6), accentMat);
    brassNut.position.set(side * 0.14, 0.165, -0.01);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.28, 16), darkMat);
    mast.position.set(side * 0.14, 0.31, -0.01);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), accentMat);
    tip.position.set(side * 0.14, 0.45, -0.01);
    antennasGroup.add(brassNut, mast, tip);
  }
  bodyPivot.add(antennasGroup);

  // 5. Integrated Articulated Top Solar Collector Wing
  const solarWingGroup = new THREE.Group();
  solarWingGroup.position.set(0, 0.21, -0.08);
  const pv = createSolarPanelSubAssembly(0.42, 0.28, 0.016, res, trimMat);
  pv.rotation.x = -0.95;
  solarWingGroup.add(pv);
  bodyPivot.add(solarWingGroup);

  // 6. Bottom Waterproof Port Bay (LAN + Dual SIM + USB-C)
  const portBay = new THREE.Group();
  const portBlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.045), darkMat);
  portBlock.position.set(0, -0.155, 0);
  for (let p = -1; p <= 1; p++) {
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.032, 12), trimMat);
    gland.position.set(p * 0.052, -0.175, 0);
    portBay.add(gland);
  }
  portBay.add(portBlock);
  bodyPivot.add(portBay);

  enableShadows(root);

  const layers: ExplodableLayer[] = [
    {
      object: frontFaceGroup,
      basePos: frontFaceGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.22),
      label: 'Telemetry LED Faceplate',
    },
    {
      object: internalGroup,
      basePos: internalGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.09),
      label: '4G LTE RF Board & Cells',
    },
    {
      object: antennasGroup,
      basePos: antennasGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.18, 0),
      label: 'Dual RP-SMA Antennas',
    },
    {
      object: solarWingGroup,
      basePos: solarWingGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.22, -0.16),
      label: 'Solar Charging Wing',
    },
    {
      object: portBay,
      basePos: portBay.position.clone(),
      explodeOffset: new THREE.Vector3(0, -0.14, 0),
      label: 'LAN & SIM I/O Bay',
    },
  ];

  return {
    root,
    boundsSize: new THREE.Vector3(0.55, 0.9, 0.45),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (elapsed, _delta, demoActive) => {
      if (demoActive) {
        ledMaterials.forEach((mat, idx) => {
          const wave = Math.max(0.25, Math.sin(elapsed * 5.2 - idx * 1.1) * 0.5 + 0.5);
          mat.emissiveIntensity = 0.4 + wave * 2.1;
        });
        solarWingGroup.rotation.x = Math.sin(elapsed * 1.2) * 0.08;
      } else {
        ledMaterials.forEach((mat, idx) => {
          mat.emissiveIntensity = idx === 0 ? 0.5 : 0.18;
        });
        solarWingGroup.rotation.x = 0;
      }
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
    },
    applyFinish: (finish) => {
      primaryMat.color.setHex(finish.primaryHex);
      primaryMat.roughness = finish.roughness;
      primaryMat.metalness = finish.metalness;
      trimMat.color.setHex(finish.trimHex);
      accentMat.color.setHex(finish.accentHex);
      solarWingGroup.scale.setScalar(finish.panelScale);
    },
    dispose: () => {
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

// ─── 3. SOLAR POWER BANK / STATION (Unibody + folding dual solar wings + live LCD + cell stack) ───
function buildPowerBankAssembly(
  product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0x252930,
    roughness: 0.44,
    metalness: 0.28,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ad,
    roughness: 0.24,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb87314,
    roughness: 0.28,
    metalness: 0.68,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x13161a,
    roughness: 0.88,
    metalness: 0.05,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x13533d,
    roughness: 0.44,
    metalness: 0.3,
  });

  // Main chassis grounded at y = 0 (total box height ~0.34, half=0.17)
  const mainBody = new THREE.Group();
  mainBody.position.y = 0.21;
  root.add(mainBody);

  // 1. Rubberized bottom skid pads (touching y = 0)
  for (const sx of [-0.15, 0.15]) {
    for (const sz of [-0.08, 0.08]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.045), rubberMat);
      foot.position.set(sx, -0.2, sz);
      mainBody.add(foot);
    }
  }

  // 2. Reinforced Unibody Chassis
  const bodyShape = createRoundedRectShape(0.42, 0.36, 0.042);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 3,
  });
  bodyGeo.center();
  const chassisMesh = new THREE.Mesh(bodyGeo, primaryMat);
  mainBody.add(chassisMesh);

  // Corner bumper rails
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.24), rubberMat);
  bumper.position.y = -0.14;
  mainBody.add(bumper);

  // 3. Top Carry Handle
  const handleGroup = new THREE.Group();
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.19, 0),
    new THREE.Vector3(-0.11, 0.29, 0),
    new THREE.Vector3(0.11, 0.29, 0),
    new THREE.Vector3(0.14, 0.19, 0),
  ]);
  const handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.018, 12, false), accentMat);
  handleGroup.add(handleMesh);
  mainBody.add(handleGroup);

  // 4. Front Smart MPPT Display + Inverter Port Bay
  const faceplateGroup = new THREE.Group();
  faceplateGroup.position.z = 0.128;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.29, 0.014), rubberMat);
  const lcdController = createLcdScreenController(res.maxAniso, product.sku);
  const screenMat = new THREE.MeshStandardMaterial({
    map: lcdController.texture,
    emissive: 0xffffff,
    emissiveMap: lcdController.texture,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.08,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.135), screenMat);
  screenMesh.position.set(0, 0.055, 0.009);

  // AC Universal Socket + Dual USB-C + USB-A ports
  const acSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.016, 24), darkSlotMat());
  acSocket.rotation.x = Math.PI / 2;
  acSocket.position.set(-0.085, -0.072, 0.005);
  const acRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.005, 8, 24), accentMat);
  acRing.position.set(-0.085, -0.072, 0.011);

  for (let u = 0; u < 3; u++) {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.012), trimMat);
    port.position.set(0.02 + u * 0.052, -0.072, 0.008);
    faceplateGroup.add(port);
  }
  faceplateGroup.add(bezel, screenMesh, acSocket, acRing);
  mainBody.add(faceplateGroup);

  // 5. Internal Dual-Row LiFePO4 Cell Stack & MPPT
  const internalGroup = createBatteryPackCore(6, accentMat, pcbMat);
  internalGroup.position.set(0, -0.02, 0);
  mainBody.add(internalGroup);

  // 6. Articulated Folding Dual Solar Booster Wings on Top/Side Hinges
  const solarWingRoot = new THREE.Group();
  solarWingRoot.position.set(0, 0.195, 0);
  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.18, 0, 0);
  const leftPanel = createSolarPanelSubAssembly(0.32, 0.21, 0.014, res, trimMat);
  leftPanel.rotation.x = -Math.PI / 2;
  leftPanel.position.set(-0.16, 0.01, 0);
  leftWingPivot.add(leftPanel);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.18, 0, 0);
  const rightPanel = createSolarPanelSubAssembly(0.32, 0.21, 0.014, res, trimMat);
  rightPanel.rotation.x = -Math.PI / 2;
  rightPanel.position.set(0.16, 0.01, 0);
  rightWingPivot.add(rightPanel);

  leftWingPivot.rotation.z = 2.85; // folded onto sides/top cleanly
  rightWingPivot.rotation.z = -2.85;
  solarWingRoot.add(leftWingPivot, rightWingPivot);
  mainBody.add(solarWingRoot);

  enableShadows(root);

  const layers: ExplodableLayer[] = [
    {
      object: faceplateGroup,
      basePos: faceplateGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.22),
      label: 'MPPT LCD & AC Inverter Bay',
    },
    {
      object: internalGroup,
      basePos: internalGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.18, 0.12),
      label: 'LiFePO4 Cell Stack',
    },
    {
      object: handleGroup,
      basePos: handleGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.2, 0),
      label: 'Reinforced Carry Handle',
    },
    {
      object: solarWingRoot,
      basePos: solarWingRoot.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.14, -0.14),
      label: 'Folding Solar Wings',
    },
  ];

  let wingOpenAngle = 0;

  return {
    root,
    boundsSize: new THREE.Vector3(0.68, 0.56, 0.42),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (elapsed, delta, demoActive) => {
      lcdController.draw(demoActive, elapsed);
      screenMat.emissiveIntensity = demoActive ? 1.15 : 0.4;
      const targetWing = demoActive ? 1 : 0;
      wingOpenAngle = THREE.MathUtils.damp(wingOpenAngle, targetWing, 4.5, delta);
      // Unfold cleanly from folded (2.85 rad) to sun-tracking flat (~0.25 rad)
      leftWingPivot.rotation.z = THREE.MathUtils.lerp(2.78, 0.22, wingOpenAngle);
      rightWingPivot.rotation.z = THREE.MathUtils.lerp(-2.78, -0.22, wingOpenAngle);
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
      if (t > 0.05) {
        leftWingPivot.rotation.z = THREE.MathUtils.lerp(2.78, 0.12, Math.min(1, t * 1.4));
        rightWingPivot.rotation.z = THREE.MathUtils.lerp(-2.78, -0.12, Math.min(1, t * 1.4));
      }
    },
    applyFinish: (finish) => {
      primaryMat.color.setHex(finish.primaryHex);
      primaryMat.roughness = finish.roughness;
      primaryMat.metalness = finish.metalness;
      trimMat.color.setHex(finish.trimHex);
      accentMat.color.setHex(finish.accentHex);
      solarWingRoot.scale.setScalar(finish.panelScale);
    },
    dispose: () => {
      lcdController.texture.dispose();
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

function darkSlotMat() {
  return new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.75, metalness: 0.1 });
}

// ─── 4. SOLAR BLUETOOTH SPEAKER (Acoustic cabinet + punched grille + wool/copper driver + LED ring) ───
function buildSpeakerAssembly(
  _product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0x22262d,
    roughness: 0.45,
    metalness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ad,
    roughness: 0.24,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb87314,
    roughness: 0.26,
    metalness: 0.72,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: res.acousticMap,
    bumpMap: res.acousticBumpMap,
    bumpScale: 0.008,
    roughness: 0.55,
    metalness: 0.55,
  });
  const ringGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x165b3d,
    roughness: 0.45,
    metalness: 0.25,
  });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.23;
  root.add(bodyPivot);

  // 1. Acoustic Cabinet (grounded bottom pads touch y = 0)
  const footBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.14), darkSlotMat());
  footBar.position.y = -0.22;
  bodyPivot.add(footBar);

  const cabinetGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.44, 0.4, 0.055), {
    depth: 0.18,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 3,
  });
  cabinetGeo.center();
  const cabinet = new THREE.Mesh(cabinetGeo, primaryMat);
  bodyPivot.add(cabinet);

  // 2. Internal Neodymium Woofer Drivers + LED Halo
  const driversGroup = new THREE.Group();
  driversGroup.position.z = 0.095;
  const wooferCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.045, 0.04, 32),
    darkSlotMat(),
  );
  wooferCone.rotation.x = Math.PI / 2;
  wooferCone.position.y = -0.02;
  const dustCap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 24, 14), accentMat);
  dustCap.scale.z = 0.45;
  dustCap.position.set(0, -0.02, 0.012);
  const tweeterCone = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.02, 0.02, 24), trimMat);
  tweeterCone.rotation.x = Math.PI / 2;
  tweeterCone.position.set(0, 0.125, 0.005);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.007, 10, 40), ringGlowMat);
  haloRing.position.set(0, -0.02, 0.022);
  driversGroup.add(wooferCone, dustCap, tweeterCone, haloRing);
  bodyPivot.add(driversGroup);

  // 3. Perforated Front Acoustic Mesh Grille
  const grilleGroup = new THREE.Group();
  grilleGroup.position.z = 0.118;
  const grilleGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.39, 0.35, 0.042), {
    depth: 0.012,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
  });
  grilleGeo.center();
  const grilleMesh = new THREE.Mesh(grilleGeo, grilleMat);
  const brandStrip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.018), accentMat);
  brandStrip.position.set(0, -0.14, 0.006);
  grilleGroup.add(grilleMesh, brandStrip);
  bodyPivot.add(grilleGroup);

  // 4. Flush Top Solar Strip & Tactile Controls + Carry Strap
  const topSolarGroup = new THREE.Group();
  topSolarGroup.position.set(0, 0.215, 0);
  const topSolar = createSolarPanelSubAssembly(0.3, 0.13, 0.01, res, trimMat);
  topSolar.rotation.x = -Math.PI / 2;
  const volKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 24), accentMat);
  volKnob.position.set(0.15, 0.01, 0.03);
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, -0.02, 0),
    new THREE.Vector3(-0.28, 0.06, -0.02),
    new THREE.Vector3(-0.22, -0.14, 0),
  ]);
  const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 18, 0.01, 8, false), darkSlotMat());
  topSolarGroup.add(topSolar, volKnob, strap);
  bodyPivot.add(topSolarGroup);

  // 5. Internal DSP Amp & LiFePO4 Cell Core
  const internalGroup = createBatteryPackCore(3, accentMat, pcbMat);
  bodyPivot.add(internalGroup);

  enableShadows(root);

  const layers: ExplodableLayer[] = [
    {
      object: grilleGroup,
      basePos: grilleGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.24),
      label: 'Acoustic Metal Grille',
    },
    {
      object: driversGroup,
      basePos: driversGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.12),
      label: 'Neodymium Woofer & Halo',
    },
    {
      object: internalGroup,
      basePos: internalGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.16),
      label: 'DSP Amp & Li-Ion Core',
    },
    {
      object: topSolarGroup,
      basePos: topSolarGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.18, 0),
      label: 'Top Solar Charger',
    },
  ];

  return {
    root,
    boundsSize: new THREE.Vector3(0.54, 0.54, 0.34),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (elapsed, _delta, demoActive) => {
      if (demoActive) {
        const beat = Math.pow(Math.abs(Math.sin(elapsed * 5.6)), 2.2);
        driversGroup.position.z = 0.095 + beat * 0.012;
        ringGlowMat.emissiveIntensity = 0.75 + beat * 1.9;
      } else {
        driversGroup.position.z = 0.095;
        ringGlowMat.emissiveIntensity = 0.2;
      }
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
    },
    applyFinish: (finish) => {
      primaryMat.color.setHex(finish.primaryHex);
      primaryMat.roughness = finish.roughness;
      primaryMat.metalness = finish.metalness;
      trimMat.color.setHex(finish.trimHex);
      accentMat.color.setHex(finish.accentHex);
      ringGlowMat.color.setHex(finish.accentHex);
      ringGlowMat.emissive.setHex(finish.accentHex);
    },
    dispose: () => {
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

// ─── 5. SOLAR ARCHITECTURAL LANTERN / FLOODLIGHT (Fresnel optical glass + finned heatsink + real SpotLight) ───
function buildLightingAssembly(
  _product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  const root = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.36,
    metalness: 0.55,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xc89143,
    roughness: 0.26,
    metalness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xb87314,
    roughness: 0.25,
    metalness: 0.78,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x165b3d,
    roughness: 0.44,
    metalness: 0.28,
  });

  // 1. Weighted Oak-Accented Base Pedestal (grounded at y = 0)
  const baseGroup = new THREE.Group();
  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.045, 36), primaryMat);
  baseRing.position.y = 0.0225;
  const trimCollar = new THREE.Mesh(new THREE.TorusGeometry(0.164, 0.008, 10, 36), trimMat);
  trimCollar.rotation.x = Math.PI / 2;
  trimCollar.position.y = 0.045;
  baseGroup.add(baseRing, trimCollar);
  root.add(baseGroup);

  // 2. Internal Battery + High-CRI SMD Warm Emitter Matrix
  const emitterGroup = new THREE.Group();
  emitterGroup.position.y = 0.05;
  const batteryCore = createBatteryPackCore(2, accentMat, pcbMat);
  batteryCore.position.y = 0.06;
  const emitterGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffb347,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const emitterColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.19, 20),
    emitterGlowMat,
  );
  emitterColumn.position.y = 0.18;
  emitterGroup.add(batteryCore, emitterColumn);
  root.add(emitterGroup);

  // 3. Fluted Optical Fresnel Glass Shade (MeshPhysicalMaterial per skill spec)
  const lensGroup = new THREE.Group();
  lensGroup.position.y = 0.22;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8ed,
    metalness: 0,
    roughness: 0.08,
    transmission: res.isSoftwareGl ? 0 : 0.85,
    transparent: true,
    opacity: res.isSoftwareGl ? 0.36 : 1,
    ior: 1.52,
    thickness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });
  const shadeProfile = [
    new THREE.Vector2(0.135, -0.175),
    new THREE.Vector2(0.145, -0.05),
    new THREE.Vector2(0.142, 0.1),
    new THREE.Vector2(0.125, 0.175),
  ];
  const glassShade = new THREE.Mesh(new THREE.LatheGeometry(shadeProfile, 36), glassMat);
  glassShade.renderOrder = 2;
  lensGroup.add(glassShade);
  root.add(lensGroup);

  // 4. Die-Cast Finned Aluminum Heatsink + Integrated Top PV Solar Collector
  const topCapGroup = new THREE.Group();
  topCapGroup.position.y = 0.43;
  const capLid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.048, 36), primaryMat);
  for (let f = 0; f < 10; f++) {
    const angle = (f * Math.PI * 2) / 10;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.28), trimMat);
    fin.rotation.y = angle;
    fin.position.y = 0.016;
    topCapGroup.add(fin);
  }
  const topSolar = createSolarPanelSubAssembly(0.21, 0.21, 0.012, res, trimMat);
  topSolar.rotation.x = -Math.PI / 2;
  topSolar.position.y = 0.036;
  topCapGroup.add(capLid, topSolar);
  root.add(topCapGroup);

  // 5. Brushed Swivel Carry Bail Yoke
  const bailGroup = new THREE.Group();
  bailGroup.position.y = 0.3;
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.12, 0),
    new THREE.Vector3(-0.18, 0.32, 0),
    new THREE.Vector3(0, 0.37, 0),
    new THREE.Vector3(0.18, 0.32, 0),
    new THREE.Vector3(0.17, 0.12, 0),
  ]);
  const bailMesh = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 28, 0.011, 10, false), trimMat);
  bailGroup.add(bailMesh);
  root.add(bailGroup);

  // 6. Real Warm Lantern Light + Ground Illumination Cone Pool (shines vividly in Dark Mode!)
  const lanternLight = new THREE.PointLight(0xffb85c, 0, 5.5, 1.8);
  lanternLight.position.set(0, 0.24, 0);
  root.add(lanternLight);

  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xffc168,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const lightPool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), poolMat);
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.y = 0.005;
  root.add(lightPool);

  enableShadows(root);
  glassShade.castShadow = false;

  const layers: ExplodableLayer[] = [
    {
      object: bailGroup,
      basePos: bailGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.26, 0),
      label: 'Swivel Carry Yoke',
    },
    {
      object: topCapGroup,
      basePos: topCapGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.2, 0),
      label: 'Finned Heatsink & PV Top',
    },
    {
      object: lensGroup,
      basePos: lensGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.08, 0.18),
      label: 'Optical Fresnel Glass',
    },
    {
      object: emitterGroup,
      basePos: emitterGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.06, -0.14),
      label: 'CRI LED Matrix & Cell',
    },
  ];

  return {
    root,
    boundsSize: new THREE.Vector3(0.45, 0.72, 0.45),
    layers,
    layerLabels: layers.map((l) => l.label),
    updateDemo: (elapsed, delta, demoActive, isDark) => {
      const targetGlow = demoActive ? (isDark ? 3.4 : 2.1) : isDark ? 0.85 : 0.3;
      const targetLight = demoActive ? (isDark ? 4.2 : 1.6) : isDark ? 0.55 : 0;
      const targetPool = demoActive ? (isDark ? 0.28 : 0.1) : 0;

      emitterGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        emitterGlowMat.emissiveIntensity,
        targetGlow + (demoActive ? Math.sin(elapsed * 2.5) * 0.2 : 0),
        5,
        delta,
      );
      lanternLight.intensity = THREE.MathUtils.damp(lanternLight.intensity, targetLight, 5, delta);
      poolMat.opacity = THREE.MathUtils.damp(poolMat.opacity, targetPool, 5, delta);
    },
    setExplode: (t) => {
      for (const layer of layers) {
        layer.object.position.copy(layer.basePos).addScaledVector(layer.explodeOffset, t);
      }
    },
    applyFinish: (finish) => {
      primaryMat.color.setHex(finish.primaryHex);
      primaryMat.roughness = finish.roughness;
      primaryMat.metalness = finish.metalness;
      trimMat.color.setHex(finish.trimHex);
      accentMat.color.setHex(finish.accentHex);
    },
    dispose: () => {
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

export function buildHardwareAssemblyForCategory(
  category: ProductCategory,
  product: Product,
  res: SharedHardwareResources,
): HardwareAssembly {
  switch (category) {
    case 'solar_fans':
      return buildSolarFanAssembly(product, res);
    case 'routers':
      return buildSolarRouterAssembly(product, res);
    case 'power_banks':
      return buildPowerBankAssembly(product, res);
    case 'speakers':
      return buildSpeakerAssembly(product, res);
    case 'lighting':
    default:
      return buildLightingAssembly(product, res);
  }
}
