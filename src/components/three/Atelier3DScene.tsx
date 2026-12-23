import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

interface FinishOption {
  id: string;
  label: string;
  leatherColor: number;
  roughness: number;
  sheen: number;
  metalColor: number;
  swatch: string;
}

const FINISH_OPTIONS: FinishOption[] = [
  {
    id: 'espresso',
    label: 'Espresso Calfskin',
    leatherColor: 0x3b271e,
    roughness: 0.42,
    sheen: 0.25,
    metalColor: 0xd4b98a,
    swatch: '#3B271E',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Grain',
    leatherColor: 0x1a1918,
    roughness: 0.36,
    sheen: 0.3,
    metalColor: 0xc9c2b5,
    swatch: '#1A1918',
  },
  {
    id: 'ivory',
    label: 'Alabaster Suede',
    leatherColor: 0xe6ddd0,
    roughness: 0.72,
    sheen: 0.65,
    metalColor: 0xc2a16b,
    swatch: '#E6DDD0',
  },
  {
    id: 'champagne',
    label: 'Champagne Silk',
    leatherColor: 0xd8c6aa,
    roughness: 0.28,
    sheen: 0.85,
    metalColor: 0xb08f56,
    swatch: '#D8C6AA',
  },
];

type CameraPreset = 'hero' | 'clasp' | 'profile' | 'top';

const CAMERA_TARGETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [2.75, 1.85, 3.15], target: [0, 0.92, 0] },
  clasp: { pos: [0.35, 1.15, 2.15], target: [0, 0.95, 0.35] },
  profile: { pos: [3.2, 1.15, 0.25], target: [0, 0.88, 0] },
  top: { pos: [0.1, 3.45, 1.35], target: [0, 0.85, 0] },
};

function createProceduralLeatherTextures(maxAnisotropy: number) {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const ctx = bumpCanvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle fine pebble grain
  for (let i = 0; i < 3200; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    const r = 0.8 + (i % 3) * 0.65;
    const shade = 112 + (i % 32);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(4, 4);
  bumpTex.anisotropy = maxAnisotropy;
  return bumpTex;
}

function createProceduralTravertineTextures(maxAnisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E4DDD0';
  ctx.fillRect(0, 0, size, size);

  // Layered travertine sedimentary veining
  for (let y = 0; y < size; y += 3) {
    const wave = Math.sin(y * 0.045) * 8 + Math.cos(y * 0.09) * 4;
    const tone = 216 + Math.round(wave);
    ctx.fillStyle = `rgba(${tone}, ${tone - 8}, ${tone - 21}, 0.55)`;
    ctx.fillRect(0, y, size, 3);
  }
  for (let i = 0; i < 180; i++) {
    const px = Math.abs((Math.sin(i * 91.7) * 9817.3) % 1) * size;
    const py = Math.abs((Math.sin(i * 45.3) * 4512.1) % 1) * size;
    const w = 10 + (i % 24);
    ctx.fillStyle = 'rgba(175, 163, 146, 0.35)';
    ctx.fillRect(px, py, w, 2);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAnisotropy;
  return albedo;
}

function createRadialContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 16, 12, 0.42)');
  grad.addColorStop(0.55, 'rgba(20, 16, 12, 0.16)');
  grad.addColorStop(1, 'rgba(20, 16, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export const Atelier3DScene: React.FC<{
  heightClass?: string;
  backgroundHex?: string;
}> = ({ heightClass = 'h-[560px]', backgroundHex = '#F3EFE7' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [finishId, setFinishId] = useState<string>('espresso');
  const [exploded, setExploded] = useState<number>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const stateRef = useRef({
    finishId: 'espresso',
    exploded: 0,
    desiredCamPos: new THREE.Vector3(...CAMERA_TARGETS.hero.pos),
    desiredTarget: new THREE.Vector3(...CAMERA_TARGETS.hero.target),
    animatingCamera: false,
    requestRender: () => {},
  });

  useEffect(() => {
    stateRef.current.finishId = finishId;
    stateRef.current.requestRender();
  }, [finishId]);

  useEffect(() => {
    stateRef.current.exploded = exploded;
    stateRef.current.requestRender();
  }, [exploded]);

  const applyCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.desiredCamPos.set(...CAMERA_TARGETS[preset].pos);
    stateRef.current.desiredTarget.set(...CAMERA_TARGETS[preset].target);
    stateRef.current.animatingCamera = true;
    stateRef.current.requestRender();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(backgroundHex);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.065);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(...CAMERA_TARGETS.hero.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Studio RoomEnvironment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Warm key + Cool Hemisphere fill + Rim backlight (<= 3 shadow casters)
    const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0xcabfae, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.2);
    keyLight.position.set(3.8, 5.2, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2.6;
    keyLight.shadow.camera.right = 2.6;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0e8f5, 0.95);
    rimLight.position.set(-3.4, 2.8, -3.2);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const leatherBump = createProceduralLeatherTextures(maxAniso);
    const travertineTex = createProceduralTravertineTextures(maxAniso);
    const contactShadowTex = createRadialContactShadowTexture();

    // Floor studio sweep plane
    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: bgColor,
      roughness: 0.94,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Soft radial contact shadow directly beneath the plinth
    const shadowPlaneGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    // =========================================================================
    // COMPOSITE 11-PART PROCEDURAL HERO SUBJECT:
    // Maison Valen Architectural Top-Handle on Stepped Travertine Plinth
    // =========================================================================
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Part 1 & 2: Stepped Sculptural Travertine Plinth (bottom-center flush at y=0)
    const plinthGroup = new THREE.Group();
    const travertineMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.84,
      metalness: 0.02,
    });
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 1.24), travertineMat);
    plinthLower.position.y = 0.07;
    plinthLower.castShadow = true;
    plinthLower.receiveShadow = true;
    plinthGroup.add(plinthLower);

    const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 1.02), travertineMat);
    plinthUpper.position.y = 0.26;
    plinthUpper.castShadow = true;
    plinthUpper.receiveShadow = true;
    plinthGroup.add(plinthUpper);

    // Subtle brass inlay bezel along plinth crown
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4b98a,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.7,
      clearcoat: 0.25,
    });
    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.015, 1.04), brassMat);
    plinthTrim.position.y = 0.382;
    plinthGroup.add(plinthTrim);
    rootGroup.add(plinthGroup);

    // Handbag assembly pivoted at bottom-center flush with plinth top (y = 0.39)
    const bagGroup = new THREE.Group();
    bagGroup.position.y = 0.39;
    rootGroup.add(bagGroup);

    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: FINISH_OPTIONS[0].leatherColor,
      roughness: FINISH_OPTIONS[0].roughness,
      metalness: 0.04,
      bumpMap: leatherBump,
      bumpScale: 0.008,
      sheen: FINISH_OPTIONS[0].sheen,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0x6e5446),
    });

    const edgePaintMat = new THREE.MeshStandardMaterial({
      color: 0x16110e,
      roughness: 0.22,
      metalness: 0.08,
    });

    // Part 3: Primary Trapezoidal Architectural Body (Beveled ExtrudeGeometry)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.56, 0.03);
    bodyShape.lineTo(0.56, 0.03);
    bodyShape.lineTo(0.46, 0.82);
    bodyShape.lineTo(-0.46, 0.82);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.025,
      bevelSegments: 4,
    });
    bodyGeo.center();
    const bodyMesh = new THREE.Mesh(bodyGeo, leatherMat);
    bodyMesh.position.set(0, 0.44, 0);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bagGroup.add(bodyMesh);

    // Part 4 & 5: Sculpted Side Gusset Panels (Left & Right)
    const gussetGeo = new THREE.BoxGeometry(0.055, 0.64, 0.32);
    const leftGusset = new THREE.Mesh(gussetGeo, edgePaintMat);
    leftGusset.position.set(-0.51, 0.42, 0);
    leftGusset.rotation.z = -0.11;
    bagGroup.add(leftGusset);

    const rightGusset = new THREE.Mesh(gussetGeo, edgePaintMat);
    rightGusset.position.set(0.51, 0.42, 0);
    rightGusset.rotation.z = 0.11;
    bagGroup.add(rightGusset);

    // Part 6: Fold-Over Front Flap (Beveled ExtrudeGeometry)
    const flapGroup = new THREE.Group();
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.48, 0);
    flapShape.lineTo(0.48, 0);
    flapShape.lineTo(0.45, 0.36);
    flapShape.lineTo(-0.45, 0.36);
    flapShape.closePath();
    const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    flapGeo.center();
    const flapMesh = new THREE.Mesh(flapGeo, leatherMat);
    flapMesh.position.set(0, 0.66, 0.215);
    flapMesh.castShadow = true;
    flapGroup.add(flapMesh);

    // Top crown bridge of flap
    const crownMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.42), leatherMat);
    crownMesh.position.set(0, 0.845, 0.01);
    crownMesh.castShadow = true;
    flapGroup.add(crownMesh);
    bagGroup.add(flapGroup);

    // Part 7, 8, 9: Signature Brushed Champagne Brass 3-Piece Architectural Clasp
    const claspGroup = new THREE.Group();
    const claspBackplate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.032), brassMat);
    claspBackplate.position.set(0, 0.52, 0.245);
    claspBackplate.castShadow = true;
    claspGroup.add(claspBackplate);

    const claspBridge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.055), brassMat);
    claspBridge.position.set(0, 0.50, 0.258);
    claspGroup.add(claspBridge);

    const claspPin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.075, 20), brassMat);
    claspPin.rotation.x = Math.PI / 2;
    claspPin.position.set(0, 0.50, 0.268);
    claspGroup.add(claspPin);
    bagGroup.add(claspGroup);

    // Part 10: Arched Rolled Leather Top Handle (TubeGeometry) + Brass D-Rings
    const handleGroup = new THREE.Group();
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.29, 0.87, 0),
      new THREE.Vector3(-0.27, 1.15, 0),
      new THREE.Vector3(0, 1.29, 0),
      new THREE.Vector3(0.27, 1.15, 0),
      new THREE.Vector3(0.29, 0.87, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 44, 0.036, 16, false);
    const handleMesh = new THREE.Mesh(handleGeo, leatherMat);
    handleMesh.castShadow = true;
    handleGroup.add(handleMesh);

    const ringGeo = new THREE.TorusGeometry(0.042, 0.011, 14, 28);
    const leftRing = new THREE.Mesh(ringGeo, brassMat);
    leftRing.position.set(-0.29, 0.875, 0);
    leftRing.rotation.y = Math.PI / 2;
    handleGroup.add(leftRing);

    const rightRing = new THREE.Mesh(ringGeo, brassMat);
    rightRing.position.set(0.29, 0.875, 0);
    rightRing.rotation.y = Math.PI / 2;
    handleGroup.add(rightRing);
    bagGroup.add(handleGroup);

    // Part 11: 4 Protective Brass Bottom Feet
    const footGeo = new THREE.CylinderGeometry(0.024, 0.03, 0.025, 16);
    const footOffsets: [number, number][] = [
      [-0.42, -0.14],
      [0.42, -0.14],
      [-0.42, 0.14],
      [0.42, 0.14],
    ];
    footOffsets.forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, brassMat);
      foot.position.set(fx, 0.012, fz);
      bagGroup.add(foot);
    });

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_TARGETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI * 0.49;

    controls.addEventListener('start', () => {
      stateRef.current.animatingCamera = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Damped on-demand + active-transition render loop (Software WebGL safe via afterDraw)
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let currentExploded = 0;
    const clock = new THREE.Clock();
    const _targetColor = new THREE.Color();
    const _targetMetal = new THREE.Color();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.05) || 0.016;
        const dampAlpha = 1 - Math.exp(-8 * dt);
        let needsAnotherFrame = false;

        // Smooth finish transitions
        const activeFinish =
          FINISH_OPTIONS.find((f) => f.id === stateRef.current.finishId) || FINISH_OPTIONS[0];
        _targetColor.setHex(activeFinish.leatherColor);
        _targetMetal.setHex(activeFinish.metalColor);
        if (
          Math.abs(leatherMat.color.r - _targetColor.r) > 0.002 ||
          Math.abs(leatherMat.color.g - _targetColor.g) > 0.002 ||
          Math.abs(leatherMat.color.b - _targetColor.b) > 0.002 ||
          Math.abs(leatherMat.roughness - activeFinish.roughness) > 0.005
        ) {
          leatherMat.color.lerp(_targetColor, isSoftwareGl ? 1 : dampAlpha);
          brassMat.color.lerp(_targetMetal, isSoftwareGl ? 1 : dampAlpha);
          leatherMat.roughness = THREE.MathUtils.lerp(
            leatherMat.roughness,
            activeFinish.roughness,
            isSoftwareGl ? 1 : dampAlpha
          );
          leatherMat.sheen = THREE.MathUtils.lerp(
            leatherMat.sheen,
            activeFinish.sheen,
            isSoftwareGl ? 1 : dampAlpha
          );
          needsAnotherFrame = !isSoftwareGl;
        }

        // Smooth exploded assembly separation
        const targetExp = stateRef.current.exploded;
        if (Math.abs(currentExploded - targetExp) > 0.002) {
          currentExploded = isSoftwareGl
            ? targetExp
            : THREE.MathUtils.damp(currentExploded, targetExp, 7, dt);
          needsAnotherFrame = !isSoftwareGl;
        } else {
          currentExploded = targetExp;
        }

        handleGroup.position.y = currentExploded * 0.42;
        flapGroup.position.y = currentExploded * 0.16;
        flapGroup.position.z = currentExploded * 0.18;
        claspGroup.position.z = currentExploded * 0.36;
        leftGusset.position.x = -0.51 - currentExploded * 0.24;
        rightGusset.position.x = 0.51 + currentExploded * 0.24;
        bagGroup.position.y = 0.39 + currentExploded * 0.18;

        // Smooth camera preset glide
        if (stateRef.current.animatingCamera) {
          if (isSoftwareGl) {
            camera.position.copy(stateRef.current.desiredCamPos);
            controls.target.copy(stateRef.current.desiredTarget);
            stateRef.current.animatingCamera = false;
          } else {
            camera.position.lerp(stateRef.current.desiredCamPos, dampAlpha);
            controls.target.lerp(stateRef.current.desiredTarget, dampAlpha);
            if (
              camera.position.distanceTo(stateRef.current.desiredCamPos) < 0.015 &&
              controls.target.distanceTo(stateRef.current.desiredTarget) < 0.015
            ) {
              stateRef.current.animatingCamera = false;
            } else {
              needsAnotherFrame = true;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsAnotherFrame) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    stateRef.current.requestRender = requestRender;
    requestRender();

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      envTexture.dispose();
      leatherBump.dispose();
      travertineTex.dispose();
      contactShadowTex.dispose();
      renderer.dispose();
    };
  }, [backgroundHex]);

  return (
    <div
      id="atelier-3d"
      className={`relative w-full ${heightClass} overflow-hidden border`}
      style={{
        borderColor: 'var(--mv-border)',
        backgroundColor: backgroundHex,
        borderRadius: 'var(--mv-radius)',
      }}
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F3EFE7] text-[#1C1917] p-6 text-center">
          <div>
            <p className="font-editorial text-2xl">3D Atelier View Paused</p>
            <p className="text-sm text-[#6B655E] mt-1">
              WebGL context was temporarily suspended. Reload or adjust view to resume.
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Spec Label (Zero Viewport Occlusion) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 px-3.5 py-2 bg-[#141210]/85 text-[#FBF9F5] border border-white/10">
        <p className="text-[11px] tracking-widest uppercase text-[#C4A775]">
          Interactive 3D Atelier
        </p>
        <p className="font-editorial text-lg leading-tight">
          Valen Architectural Top-Handle · Drag to Orbit
        </p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Solid/RGBA Surface, NO backdrop-filter over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(860px,94%)]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#141210] text-[#FBF9F5] border border-b-0 border-white/15 hover:bg-[#26221E] transition-colors whitespace-nowrap"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Atelier Controls'}
        </button>

        {dockOpen && (
          <div className="w-full bg-[#141210]/94 text-[#FBF9F5] border border-white/15 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
            {/* Material Finish Swatches */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider text-[#B6ACA0] mr-1">
                Material
              </span>
              {FINISH_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFinishId(f.id)}
                  title={f.label}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs transition-colors border whitespace-nowrap ${
                    finishId === f.id
                      ? 'border-[#C4A775] bg-white/15 text-white'
                      : 'border-white/15 text-[#CFC7BC] hover:border-white/35'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                    style={{ backgroundColor: f.swatch }}
                  />
                  <span className="hidden sm:inline">{f.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>

            {/* Exploded Construction Slider */}
            <div className="flex items-center gap-2.5 min-w-[165px]">
              <label htmlFor="exploded-range" className="text-[11px] uppercase tracking-wider text-[#B6ACA0] whitespace-nowrap">
                Exploded
              </label>
              <input
                id="exploded-range"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={exploded}
                onChange={(e) => setExploded(Number(e.target.value))}
                className="w-24 accent-[#C4A775] cursor-pointer"
              />
              <span className="font-data text-xs w-8 text-right text-[#E5D5B7]">
                {Math.round(exploded * 100)}%
              </span>
            </div>

            {/* Camera Angle Presets */}
            <div className="flex items-center gap-1.5">
              {(['hero', 'clasp', 'profile', 'top'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyCameraPreset(preset)}
                  className={`px-2.5 py-1 text-xs capitalize transition-colors border whitespace-nowrap ${
                    cameraPreset === preset
                      ? 'bg-[#C4A775] text-[#141210] border-[#C4A775] font-medium'
                      : 'border-white/15 text-[#CFC7BC] hover:border-white/40'
                  }`}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setExploded(0);
                  setFinishId('espresso');
                  applyCameraPreset('hero');
                }}
                title="Reset Atelier View"
                className="p-1.5 border border-white/15 text-[#CFC7BC] hover:text-white hover:border-white/40 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
