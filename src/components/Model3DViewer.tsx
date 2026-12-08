import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js';
import {
  createBuildPlateTexture,
  createContactShadowTexture,
} from '../utils/procedural3dModels';
import {
  DEFAULT_3D_MODELS,
  Managed3DModelItem,
} from '../data/adminBackofficeStore';
import { loadLocal3DFile } from '../utils/model3dStorage';

type MaterialPresetId = 'original' | 'petg-sky' | 'pla-sand' | 'steel' | 'brass' | 'clay';
type CameraPresetId = 'iso' | 'front' | 'top' | 'side';

interface ModelStats {
  name: string;
  format: string;
  meshes: number;
  triangles: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  hasOwnMaterials: boolean;
  animationCount: number;
}

const MATERIAL_PRESETS: {
  id: MaterialPresetId;
  label: string;
  swatch: string;
  color?: number;
  roughness?: number;
  metalness?: number;
}[] = [
  { id: 'original', label: 'Original', swatch: '#0284C7' },
  { id: 'petg-sky', label: 'PETG Bleu', swatch: '#0284C7', color: 0x0284c7, roughness: 0.34, metalness: 0.08 },
  { id: 'pla-sand', label: 'PLA Sable', swatch: '#D4A373', color: 0xd4a373, roughness: 0.56, metalness: 0.04 },
  { id: 'steel', label: 'Acier', swatch: '#94A3B8', color: 0x94a3b8, roughness: 0.24, metalness: 0.88 },
  { id: 'brass', label: 'Laiton', swatch: '#D4A353', color: 0xd4a353, roughness: 0.22, metalness: 0.9 },
  { id: 'clay', label: 'Argile', swatch: '#CBD5D0', color: 0xcfd8d3, roughness: 0.82, metalness: 0.02 },
];

// Reusable math scratch objects (zero per-frame GC allocation)
const _box3 = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

const detectSoftwareWebGL = (): boolean => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
};

const disposeObject3D = (root: THREE.Object3D | null) => {
  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (!mat) return;
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.aoMap?.dispose();
        std.emissiveMap?.dispose();
        mat.dispose();
      });
    }
  });
};

const computeModelStats = (
  root: THREE.Object3D,
  name: string,
  format: string,
  hasOwnMaterials: boolean,
  animationCount = 0
): ModelStats => {
  _box3.setFromObject(root);
  _box3.getSize(_size);

  let meshes = 0;
  let triangles = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      meshes += 1;
      const geo = mesh.geometry;
      if (geo.index) {
        triangles += Math.round(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangles += Math.round(geo.attributes.position.count / 3);
      }
    }
  });

  return {
    name,
    format,
    meshes,
    triangles,
    sizeX: Number(_size.x.toFixed(1)),
    sizeY: Number(_size.y.toFixed(1)),
    sizeZ: Number(_size.z.toFixed(1)),
    hasOwnMaterials,
    animationCount,
  };
};

interface Model3DViewerProps {
  models3d?: Managed3DModelItem[];
  onDiscussTopic?: (topic: string) => void;
}

export const Model3DViewer: React.FC<Model3DViewerProps> = ({
  models3d = DEFAULT_3D_MODELS,
  onDiscussTopic,
}) => {
  const visibleCatalogModels = React.useMemo(
    () => models3d.filter((m) => m.visible),
    [models3d]
  );

  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeModelId, setActiveModelId] = useState<string>(
    () => visibleCatalogModels[0]?.id || 'feu-tricolore-train'
  );
  const [materialPreset, setMaterialPreset] = useState<MaterialPresetId>('original');
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<ModelStats>({
    name: visibleCatalogModels[0]?.label || 'Aucun objet 3D configuré',
    format: visibleCatalogModels[0]?.format || '3MF',
    meshes: 0,
    triangles: 0,
    sizeX: 0,
    sizeY: 0,
    sizeZ: 0,
    hasOwnMaterials: true,
    animationCount: 0,
  });

  const bufferCacheRef = useRef<Map<string, ArrayBuffer>>(new Map());
  const loadRequestIdRef = useRef(0);

  // Mutable Three.js references kept outside React re-render cycle
  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    controls: OrbitControls | null;
    modelHolder: THREE.Group | null;
    currentModel: THREE.Object3D | null;
    plateGroup: THREE.Group | null;
    mixer: THREE.AnimationMixer | null;
    originalMaterials: WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>;
    overrideMaterial: THREE.MeshStandardMaterial | null;
    isSoftwareGl: boolean;
    camTargetPos: THREE.Vector3 | null;
    camTargetLook: THREE.Vector3 | null;
    modelRadius: number;
    requestRender: () => void;
  }>({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    modelHolder: null,
    currentModel: null,
    plateGroup: null,
    mixer: null,
    originalMaterials: new WeakMap(),
    overrideMaterial: null,
    isSoftwareGl: false,
    camTargetPos: null,
    camTargetLook: null,
    modelRadius: 2.2,
    requestRender: () => {},
  });

  // Sync material finish & wireframe onto currently loaded model
  const applyMaterialAppearance = useCallback(
    (preset: MaterialPresetId, isWire: boolean) => {
      const state = threeRef.current;
      const model = state.currentModel;
      if (!model) return;

      const presetDef = MATERIAL_PRESETS.find((p) => p.id === preset);

      if (preset === 'original') {
        model.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          const orig = state.originalMaterials.get(mesh);
          if (orig) {
            mesh.material = orig;
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if ('wireframe' in m) {
              (m as THREE.MeshStandardMaterial).wireframe = isWire;
            }
          });
        });
      } else if (presetDef && presetDef.color !== undefined) {
        if (!state.overrideMaterial) {
          state.overrideMaterial = new THREE.MeshStandardMaterial({
            color: presetDef.color,
            roughness: presetDef.roughness ?? 0.4,
            metalness: presetDef.metalness ?? 0.1,
            wireframe: isWire,
          });
        } else {
          state.overrideMaterial.color.setHex(presetDef.color);
          state.overrideMaterial.roughness = presetDef.roughness ?? 0.4;
          state.overrideMaterial.metalness = presetDef.metalness ?? 0.1;
          state.overrideMaterial.wireframe = isWire;
          state.overrideMaterial.needsUpdate = true;
        }
        const overrideMat = state.overrideMaterial;
        model.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.material = overrideMat;
        });
      }

      state.requestRender();
    },
    []
  );

  // Mount a loaded/procedural Object3D centered and grounded cleanly on y = 0
  const mountModel = useCallback(
    (
      object: THREE.Object3D,
      meta: {
        name: string;
        format: string;
        hasOwnMaterials: boolean;
        animations?: THREE.AnimationClip[];
      }
    ) => {
      const state = threeRef.current;
      if (!state.modelHolder || !state.camera || !state.controls) return;

      // Clean previous model & mixer
      if (state.mixer) {
        state.mixer.stopAllAction();
        state.mixer = null;
      }
      if (state.currentModel) {
        state.modelHolder.remove(state.currentModel);
        disposeObject3D(state.currentModel);
        state.currentModel = null;
      }

      // Compute raw stats BEFORE normalization so dimensions match real CAD units (mm/m)
      object.updateMatrixWorld(true);
      const rawStats = computeModelStats(
        object,
        meta.name,
        meta.format,
        meta.hasOwnMaterials,
        meta.animations?.length || 0
      );

      // Normalize scale to fit cleanly (~3.6 units max span) and rest bottom flush at y = 0
      _box3.setFromObject(object);
      _box3.getSize(_size);
      _box3.getCenter(_center);

      const maxDim = Math.max(_size.x, _size.y, _size.z, 0.001);
      const targetSpan = 3.6;
      const scaleFactor = targetSpan / maxDim;

      const wrapper = new THREE.Group();
      object.position.set(
        -_center.x * scaleFactor,
        -_box3.min.y * scaleFactor,
        -_center.z * scaleFactor
      );
      object.scale.multiplyScalar(scaleFactor);
      wrapper.add(object);

      // Enable shadows & cache original materials
      const origMap = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
      wrapper.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = !state.isSoftwareGl;
          mesh.receiveShadow = !state.isSoftwareGl;
          if (mesh.geometry && !mesh.geometry.attributes.normal) {
            mesh.geometry.computeVertexNormals();
          }
          origMap.set(mesh, mesh.material);
        }
      });
      state.originalMaterials = origMap;

      state.modelHolder.add(wrapper);
      state.currentModel = wrapper;

      // Bounding height for framing target
      _box3.setFromObject(wrapper);
      _box3.getSize(_size);
      const centerY = Math.max(0.35, _size.y * 0.45);
      state.modelRadius = Math.max(1.8, Math.max(_size.x, _size.y, _size.z) * 0.72);

      // Smoothly frame camera
      const dist = state.modelRadius * 2.55;
      state.camTargetLook = new THREE.Vector3(0, centerY, 0);
      state.camTargetPos = new THREE.Vector3(dist * 0.85, centerY + dist * 0.56, dist * 0.92);

      // Optional GLTF animations
      if (meta.animations && meta.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(wrapper);
        meta.animations.forEach((clip) => mixer.clipAction(clip).play());
        state.mixer = mixer;
      }

      setStats(rawStats);
      setErrorMsg(null);

      // Keep user's selected material preset or reset to Original for textured GLB/sample
      const nextPreset: MaterialPresetId = meta.hasOwnMaterials ? 'original' : 'petg-sky';
      setMaterialPreset(nextPreset);
      applyMaterialAppearance(nextPreset, wireframe);
      state.requestRender();
    },
    [applyMaterialAppearance, wireframe]
  );

  // Move camera smoothly to preset view
  const setCameraPreset = useCallback((preset: CameraPresetId) => {
    const state = threeRef.current;
    if (!state.currentModel) return;
    _box3.setFromObject(state.currentModel);
    _box3.getSize(_size);
    const cy = Math.max(0.35, _size.y * 0.45);
    const d = state.modelRadius * 2.55;

    state.camTargetLook = new THREE.Vector3(0, cy, 0);
    if (preset === 'front') {
      state.camTargetPos = new THREE.Vector3(0, cy + d * 0.14, d * 1.15);
    } else if (preset === 'top') {
      state.camTargetPos = new THREE.Vector3(0.01, cy + d * 1.35, 0.01);
    } else if (preset === 'side') {
      state.camTargetPos = new THREE.Vector3(d * 1.15, cy + d * 0.14, 0);
    } else {
      state.camTargetPos = new THREE.Vector3(d * 0.85, cy + d * 0.56, d * 0.92);
    }
    state.requestRender();
  }, []);

  // Parse a 3MF ArrayBuffer with Z-up correction and studio PBR material upgrade
  const parse3mfBuffer = useCallback((buffer: ArrayBuffer) => {
    const manager = new THREE.LoadingManager();
    manager.onLoad = () => {
      threeRef.current.requestRender();
    };
    const loader = new ThreeMFLoader(manager);
    const group = loader.parse(buffer);
    // 3MF uses Z-up coordinates; convert to Three.js Y-up so parts rest flat on the plate
    group.rotation.set(-Math.PI / 2, 0, 0);

    let meshCount = 0;
    let hasCustomColorsOrTextures = false;
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshCount += 1;

      const upgradeMat = (m: THREE.Material): THREE.Material => {
        if (m instanceof THREE.MeshPhongMaterial) {
          if (m.map || m.vertexColors || (m.color && m.color.getHex() !== 0xffffff)) {
            hasCustomColorsOrTextures = true;
          }
          const std = new THREE.MeshStandardMaterial({
            color: m.color ? m.color.clone() : new THREE.Color(0xb0b8be),
            map: m.map || null,
            vertexColors: m.vertexColors,
            flatShading: m.flatShading,
            roughness: 0.44,
            metalness: 0.14,
          });
          m.dispose();
          return std;
        }
        const std = m as THREE.MeshStandardMaterial;
        if (std.map || std.vertexColors || (std.color && std.color.getHex() !== 0xffffff)) {
          hasCustomColorsOrTextures = true;
        }
        return m;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => (m ? upgradeMat(m) : m));
      } else if (mesh.material) {
        mesh.material = upgradeMat(mesh.material);
      }
    });

    if (meshCount === 0) {
      throw new Error('Aucun maillage trouvé dans le fichier 3MF');
    }

    return { group, hasCustomColorsOrTextures };
  }, []);

  // Parse any supported 3D ArrayBuffer and mount it into the studio scene
  const mountFromBuffer = useCallback(
    async (buffer: ArrayBuffer, ext: string, displayName: string, reqId: number) => {
      if (ext === 'stl') {
        const geometry = new STLLoader().parse(buffer);
        geometry.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          roughness: 0.36,
          metalness: 0.08,
        });
        const mesh = new THREE.Mesh(geometry, mat);
        mountModel(mesh, {
          name: displayName,
          format: 'STL',
          hasOwnMaterials: false,
        });
      } else if (ext === 'obj') {
        const text = new TextDecoder().decode(buffer);
        const obj = new OBJLoader().parse(text);
        const defaultMat = new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          roughness: 0.4,
          metalness: 0.08,
        });
        obj.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.material = defaultMat.clone();
          }
        });
        mountModel(obj, {
          name: displayName,
          format: 'OBJ',
          hasOwnMaterials: false,
        });
      } else if (ext === 'ply') {
        const geometry = new PLYLoader().parse(buffer);
        geometry.computeVertexNormals();
        const hasVertexColors = Boolean(geometry.attributes.color);
        const mat = new THREE.MeshStandardMaterial({
          color: hasVertexColors ? 0xffffff : 0x0284c7,
          vertexColors: hasVertexColors,
          roughness: 0.44,
          metalness: 0.06,
        });
        const mesh = new THREE.Mesh(geometry, mat);
        mountModel(mesh, {
          name: displayName,
          format: 'PLY',
          hasOwnMaterials: hasVertexColors,
        });
      } else if (ext === 'glb' || ext === 'gltf') {
        const gltf = await new Promise<{
          scene: THREE.Group;
          animations: THREE.AnimationClip[];
        }>((resolve, reject) => {
          new GLTFLoader().parse(buffer, '', resolve, reject);
        });
        if (reqId !== loadRequestIdRef.current) return;
        mountModel(gltf.scene, {
          name: displayName,
          format: ext.toUpperCase(),
          hasOwnMaterials: true,
          animations: gltf.animations,
        });
      } else if (ext === '3mf') {
        const { group, hasCustomColorsOrTextures } = parse3mfBuffer(buffer);
        mountModel(group, {
          name: displayName,
          format: '3MF',
          hasOwnMaterials: hasCustomColorsOrTextures,
        });
      }
    },
    [mountModel, parse3mfBuffer]
  );

  // Load a local 3D file from file picker or drag-and-drop
  const handleLoadFile = useCallback(
    async (file: File) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const supported = ['3mf', 'stl', 'obj', 'glb', 'gltf', 'ply'];
      if (!supported.includes(ext)) {
        setErrorMsg(
          `Format « .${ext || '?'} » non pris en charge. Utilisez un fichier 3MF, STL, OBJ, GLB, GLTF ou PLY.`
        );
        return;
      }

      const reqId = ++loadRequestIdRef.current;
      setIsLoadingFile(true);
      setErrorMsg(null);

      try {
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
        if (reqId !== loadRequestIdRef.current) return;

        const buffer = await file.arrayBuffer();
        if (reqId !== loadRequestIdRef.current) return;
        setActiveModelId('custom');
        await mountFromBuffer(buffer, ext, file.name, reqId);
      } catch {
        if (reqId === loadRequestIdRef.current) {
          setErrorMsg(
            `Impossible de lire « ${file.name} ». Vérifiez que le fichier 3D n’est pas corrompu (pour un GLTF avec textures séparées, préférez le format .glb autonome).`
          );
        }
      } finally {
        if (reqId === loadRequestIdRef.current) {
          setIsLoadingFile(false);
        }
      }
    },
    [mountFromBuffer]
  );

  // Load any model from the managed catalog (bundled .3mf, IndexedDB local upload, or external URL)
  const handleSelectCatalogModel = useCallback(
    async (item: Managed3DModelItem) => {
      const reqId = ++loadRequestIdRef.current;
      setActiveModelId(item.id);
      setIsLoadingFile(true);
      setErrorMsg(null);

      try {
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
        if (reqId !== loadRequestIdRef.current) return;

        let buffer: ArrayBuffer | undefined;
        const ext =
          item.fileName.split('.').pop()?.toLowerCase() || item.format.toLowerCase() || '3mf';

        if (item.sourceType === 'idb') {
          buffer = (await loadLocal3DFile(item.id)) || undefined;
          if (!buffer) {
            throw new Error('Fichier local introuvable dans le stockage navigateur.');
          }
        } else if (item.url) {
          buffer = bufferCacheRef.current.get(item.url);
          if (!buffer) {
            const resp = await fetch(item.url);
            if (!resp.ok) {
              throw new Error(`HTTP ${resp.status}`);
            }
            buffer = await resp.arrayBuffer();
            bufferCacheRef.current.set(item.url, buffer);
          }
        } else {
          throw new Error('Source 3D manquante.');
        }

        if (reqId !== loadRequestIdRef.current) return;
        await mountFromBuffer(buffer, ext, item.label, reqId);
      } catch (err: unknown) {
        if (reqId === loadRequestIdRef.current) {
          const detail = err instanceof Error ? err.message : '';
          if (item.sourceType === 'idb') {
            setErrorMsg(
              `Fichier local introuvable pour « ${item.label} ». Réimportez ce modèle 3D dans cet appareil ou choisissez un fichier depuis le disque.`
            );
          } else if (detail.startsWith('HTTP ')) {
            setErrorMsg(
              `Le serveur a renvoyé une erreur (${detail}) pour « ${item.label} ». Vérifiez le lien du modèle.`
            );
          } else if (item.sourceType === 'url' && detail.toLowerCase().includes('fetch')) {
            setErrorMsg(
              `Impossible de télécharger « ${item.label} » depuis cette adresse externe (le site distant bloque peut-être le partage direct). Téléchargez le fichier puis ouvrez-le localement.`
            );
          } else {
            setErrorMsg(
              `Impossible d’afficher l’objet 3D « ${item.label} » (${detail || 'fichier inaccessible ou format non reconnu'}).`
            );
          }
        }
      } finally {
        if (reqId === loadRequestIdRef.current) {
          setIsLoadingFile(false);
        }
      }
    },
    [mountFromBuffer]
  );

  // Export snapshot PNG from current 3D view
  const handleScreenshot = useCallback(() => {
    const state = threeRef.current;
    if (!state.renderer || !state.scene || !state.camera) return;
    state.renderer.render(state.scene, state.camera);
    const url = state.renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = `apercu-3d-${stats.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [stats.name]);

  // Toggle fullscreen on viewer container
  const handleToggleFullscreen = useCallback(() => {
    const el = viewportContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  // One-time WebGL & Three.js scene initialization (stable container ref)
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const state = threeRef.current;
    state.isSoftwareGl = isSoftwareGl;

    const scene = new THREE.Scene();
    const bgHex = 0xeff6f2;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 14, 34);

    const width = Math.max(1, mountEl.clientWidth);
    const height = Math.max(1, mountEl.clientHeight);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 120);
    camera.position.set(4.5, 3.2, 4.9);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.appendChild(renderer.domElement);

    // Studio RoomEnvironment reflection map on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // Balanced 3-point warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(0xeef7ff, 0xc7bba8, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.55);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    // Build plate + radial contact shadow grounding
    const plateGroup = new THREE.Group();
    const plateTex = createBuildPlateTexture(renderer.capabilities.getMaxAnisotropy());
    const plateGeo = new THREE.PlaneGeometry(11, 11);
    plateGeo.rotateX(-Math.PI / 2);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.position.y = -0.02;
    plateMesh.receiveShadow = !isSoftwareGl;
    plateGroup.add(plateMesh);
    scene.add(plateGroup);

    const contactTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(5.6, 5.6);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = -0.005;
    scene.add(shadowPlane);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.8;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 0.7, 0);
    controls.update();

    state.renderer = renderer;
    state.scene = scene;
    state.camera = camera;
    state.controls = controls;
    state.modelHolder = modelHolder;
    state.plateGroup = plateGroup;

    // On-demand render scheduler with software WebGL fence pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth camera preset damping
        if (state.camTargetPos && state.camTargetLook) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, state.camTargetPos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, state.camTargetPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, state.camTargetPos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, state.camTargetLook.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, state.camTargetLook.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, state.camTargetLook.z, 7, dt);

          const posDist = camera.position.distanceTo(state.camTargetPos);
          const lookDist = controls.target.distanceTo(state.camTargetLook);
          if (posDist < 0.015 && lookDist < 0.015) {
            camera.position.copy(state.camTargetPos);
            controls.target.copy(state.camTargetLook);
            state.camTargetPos = null;
            state.camTargetLook = null;
          } else {
            needsMoreFrames = true;
          }
        }

        if (state.mixer) {
          state.mixer.update(dt);
          needsMoreFrames = true;
        }

        if (controls.autoRotate && !isSoftwareGl) {
          needsMoreFrames = true;
        }

        const didDamp = controls.update();
        if (didDamp && controls.enableDamping) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || needsMoreFrames)) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    state.requestRender = requestRender;

    // Cancel scripted camera transition if user grabs OrbitControls
    const onControlStart = () => {
      state.camTargetPos = null;
      state.camTargetLook = null;
      lastTime = performance.now();
      requestRender();
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Mount first visible catalog model on startup
    const initialModel = visibleCatalogModels[0];
    if (initialModel) {
      handleSelectCatalogModel(initialModel).catch(() => {});
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !mountEl) return;
      const w = Math.max(1, mountEl.clientWidth);
      const h = Math.max(1, mountEl.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(mountEl);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      if (state.mixer) {
        state.mixer.stopAllAction();
      }
      disposeObject3D(state.currentModel);
      state.overrideMaterial?.dispose();
      plateGeo.dispose();
      plateMat.dispose();
      plateTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      contactTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
      state.renderer = null;
      state.scene = null;
      state.camera = null;
      state.controls = null;
      state.currentModel = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply material preset & wireframe updates without rebuilding canvas
  useEffect(() => {
    applyMaterialAppearance(materialPreset, wireframe);
  }, [materialPreset, wireframe, applyMaterialAppearance]);

  // Toggle build plate grid visibility
  useEffect(() => {
    const state = threeRef.current;
    if (state.plateGroup) {
      state.plateGroup.visible = showGrid;
      state.requestRender();
    }
  }, [showGrid]);

  // Toggle auto-rotate (disabled on software WebGL)
  useEffect(() => {
    const state = threeRef.current;
    if (state.controls) {
      state.controls.autoRotate = !state.isSoftwareGl && autoRotate;
      state.controls.autoRotateSpeed = 1.4;
      state.requestRender();
    }
  }, [autoRotate]);

  // Synchronize active 3D model when Admin adds, renames, hides, or removes catalog models
  useEffect(() => {
    if (!threeRef.current.scene) return;
    if (activeModelId === 'custom') return;

    const currentVisible = visibleCatalogModels.find((m) => m.id === activeModelId);
    if (!currentVisible) {
      const nextFallback = visibleCatalogModels[0];
      if (nextFallback) {
        handleSelectCatalogModel(nextFallback).catch(() => {});
      }
      return;
    }

    if (currentVisible.label && currentVisible.label !== stats.name) {
      setStats((prev) => ({ ...prev, name: currentVisible.label }));
    }
  }, [visibleCatalogModels, activeModelId, handleSelectCatalogModel, stats.name]);

  // Keyboard shortcut 'H' to collapse/expand bottom HUD
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setControlsCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div id="lecteur-3d" className="space-y-5">
      {/* En-tête + Import fichier 3D */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono font-semibold text-[#0369A1]">
            Visionneuse 3D interactive · 3MF · STL · OBJ · GLB · GLTF · PLY
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
            Lecteur d’objets 3D
          </h3>
          <p className="text-xs sm:text-sm text-[#355246] max-w-2xl">
            Ouvrez ou glissez-déposez un fichier 3D depuis votre ordinateur (projet 3MF d’impression
            3D, pièce FreeCAD, STL ou scène Blender) pour l’inspecter sous tous les angles,
            directement dans le navigateur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".3mf,.stl,.obj,.glb,.gltf,.ply"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleLoadFile(file);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs sm:text-sm font-semibold hover:bg-[#0284C7] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            + Ouvrir un fichier 3D
          </button>
          <button
            type="button"
            onClick={handleScreenshot}
            className="inline-flex items-center justify-center min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#163029]/18 text-[#11241E] text-xs font-semibold hover:border-[#0369A1] transition-colors whitespace-nowrap"
          >
            Capture PNG
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center justify-center min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#163029]/18 text-[#11241E] text-xs font-semibold hover:border-[#0369A1] transition-colors whitespace-nowrap"
          >
            Plein écran
          </button>
        </div>
      </div>

      {/* Sélecteur de modèles 3D (uniquement les fichiers réels et ceux ajoutés depuis l'admin) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] font-semibold text-[#355A6B] mr-1">
          Objets 3D disponibles :
        </span>
        {visibleCatalogModels.length === 0 ? (
          <span className="text-xs text-[#3D5E52]">
            Aucun objet configuré — glissez un fichier ou ajoutez-en dans le Backoffice Admin.
          </span>
        ) : (
          visibleCatalogModels.map((item) => {
            const isCurrent = activeModelId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectCatalogModel(item)}
                title={item.subtitle}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  isCurrent
                    ? 'bg-[#0369A1] text-white'
                    : 'bg-[#E0F2FE]/80 border border-[#0284C7]/35 text-[#0F2734] hover:border-[#0369A1]'
                }`}
              >
                {item.label}
              </button>
            );
          })
        )}
        {activeModelId === 'custom' && (
          <span className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-xl bg-[#E0F2FE] border border-[#0284C7]/35 text-xs font-semibold text-[#0369A1]">
            Fichier ouvert : {stats.name}
          </span>
        )}
      </div>

      {/* Viewport 3D isolé + Dock de contrôle pliable en bas (zéro occlusion centrale, zéro backdrop-blur sur WebGL) */}
      <div
        ref={viewportContainerRef}
        data-no-page-swipe="true"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerCancel={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleLoadFile(file);
        }}
        className={`relative w-full h-[460px] sm:h-[540px] rounded-3xl overflow-hidden border transition-colors bg-[#EFF6F2] select-none touch-none overscroll-contain ${
          isDraggingOver ? 'border-[#0369A1] ring-2 ring-[#0284C7]/40' : 'border-[#163029]/18'
        }`}
      >
        {/* Dedicated isolated WebGL canvas mount */}
        <div
          ref={canvasMountRef}
          className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing touch-none"
        />

        {/* Minimal top-left model spec badge (solid rgba surface, no backdrop-blur) */}
        <div className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-1.5rem)] rounded-2xl bg-[#F7FCF9]/92 border border-[#163029]/15 px-3.5 py-2 shadow-xs">
          <p className="font-mono text-[10px] font-semibold text-[#0369A1] truncate">
            {stats.format} · {stats.triangles.toLocaleString('fr-FR')} triangles · {stats.meshes}{' '}
            {stats.meshes > 1 ? 'maillages' : 'maillage'}
          </p>
          <p className="font-display text-sm font-semibold text-[#11241E] truncate">
            {stats.name}
          </p>
          <p className="font-mono text-[10px] text-[#3D5E52] tabular-nums">
            Cotes : {stats.sizeX} × {stats.sizeY} × {stats.sizeZ} · Glisser pour tourner · Molette
            pour zoomer
          </p>
        </div>

        {/* Drag-and-drop overlay */}
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-dashed border-[#0369A1] bg-[#E0F2FE]/85 flex items-center justify-center z-20">
            <div className="text-center space-y-1 px-4">
              <p className="font-display text-lg font-semibold text-[#0F2734]">
                Déposez votre fichier 3D ici
              </p>
              <p className="font-mono text-xs text-[#0369A1]">
                Formats acceptés : .3MF · .STL · .OBJ · .GLB · .GLTF · .PLY
              </p>
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {isLoadingFile && (
          <div className="pointer-events-none absolute inset-0 bg-[#EFF6F2]/80 flex items-center justify-center z-20">
            <div className="rounded-2xl bg-white border border-[#0284C7]/30 px-4 py-2.5 text-xs font-semibold text-[#0F2734] shadow-sm">
              Chargement du modèle 3D…
            </div>
          </div>
        )}

        {/* Unified collapsible bottom control dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(94%,860px)] z-10 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="mb-1.5 px-3 py-1 rounded-t-xl rounded-b-lg bg-[#163029]/92 text-[#F4FAF6] font-mono text-[11px] font-semibold hover:bg-[#1E4339] transition-colors shadow-xs"
          >
            {controlsCollapsed ? '▴ Afficher les contrôles 3D' : '▾ Masquer les contrôles'}
          </button>

          {!controlsCollapsed && (
            <div className="w-full rounded-2xl bg-[#F7FCF9]/95 border border-[#163029]/18 shadow-lg px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              {/* Vues caméra */}
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'iso', label: 'Iso' },
                    { id: 'front', label: 'Face' },
                    { id: 'top', label: 'Dessus' },
                    { id: 'side', label: 'Profil' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setCameraPreset(cam.id)}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EEF6FA] border border-[#0284C7]/20 text-[11px] font-semibold text-[#0F2734] hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              {/* Finitions / Matières */}
              <div className="flex flex-wrap items-center gap-1">
                {MATERIAL_PRESETS.map((mat) => {
                  const active = materialPreset === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => setMaterialPreset(mat.id)}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                        active
                          ? 'bg-[#163029] border-[#163029] text-[#F4FAF6]'
                          : 'bg-white border-[#163029]/15 text-[#11241E] hover:border-[#0369A1]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: mat.swatch }}
                      />
                      <span>{mat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Bascules affichage */}
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setWireframe((v) => !v)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    wireframe
                      ? 'bg-[#0369A1] border-[#0369A1] text-white'
                      : 'bg-white border-[#163029]/15 text-[#11241E] hover:border-[#0369A1]'
                  }`}
                >
                  Filaire
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    showGrid
                      ? 'bg-[#0369A1] border-[#0369A1] text-white'
                      : 'bg-white border-[#163029]/15 text-[#11241E] hover:border-[#0369A1]'
                  }`}
                >
                  Plateau
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    autoRotate
                      ? 'bg-[#0369A1] border-[#0369A1] text-white'
                      : 'bg-white border-[#163029]/15 text-[#11241E] hover:border-[#0369A1]'
                  }`}
                >
                  Tourner
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Message d'erreur clair ou note de confidentialité locale */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        {errorMsg ? (
          <p role="alert" className="font-semibold text-[#9F1239]">
            {errorMsg}
          </p>
        ) : (
          <p className="text-[#355A6B]">
            Traitement 100 % local dans votre navigateur : vos fichiers 3MF, STL, OBJ, GLB, GLTF ou
            PLY ne quittent jamais votre appareil.
          </p>
        )}
        {onDiscussTopic && (
          <button
            type="button"
            onClick={() =>
              onDiscussTopic(`Impression 3D / Modélisation — objet : ${stats.name}`)
            }
            className="font-semibold text-[#0369A1] hover:underline shrink-0 self-start sm:self-auto"
          >
            Discuter d’une pièce 3D →
          </button>
        )}
      </div>
    </div>
  );
};
