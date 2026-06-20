import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AnimatableProperty, Element, ImageElement, TextElement, Transform } from '../types';
import type { AnimatedValues } from '../animation/evaluate';
import { buildTextGeometry, loadFont } from './textGeometry';
import { buildAlphaGeometry, buildSvgGeometry } from '../image/extrude';
import { loadTexture } from './textures';
import { fontUrl } from '../fonts';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export type GizmoMode = 'translate' | 'rotate' | 'scale';

interface Entry {
  mesh: THREE.Mesh;
  signature: string;
  buildToken: number;
  texUrl?: string; // last-applied color map url
  normUrl?: string; // last-applied normal map url
}

function geomSignature(el: TextElement): string {
  const t = el.text;
  return [t.content, t.font, t.fontSize, t.lineHeight, t.align, el.depth.extrude, el.depth.bevel].join('|');
}

export class SceneManager {
  readonly scene = new THREE.Scene();
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private gizmo!: TransformControls;
  private gizmoHelper!: THREE.Object3D;
  private attachedId: string | null = null;
  private draggedDuringPointer = false;
  private entries = new Map<string, Entry>();
  private elementsById = new Map<string, Element>(); // base state from last sync
  private lastSelectedId: string | null = null;
  private animating = false;
  private recording = false;
  private recPrevPixelRatio = 1;
  private recPrevClearColor = new THREE.Color();
  private recPrevClearAlpha = 0;
  private raycaster = new THREE.Raycaster();
  private host: HTMLElement;
  private running = true;
  private resizeObserver: ResizeObserver;
  private onSelect: (id: string | null) => void;
  private onTransform: (id: string, patch: Partial<Transform>) => void;

  constructor(
    host: HTMLElement,
    onSelect: (id: string | null) => void,
    onTransform: (id: string, patch: Partial<Transform>) => void,
  ) {
    this.host = host;
    this.onSelect = onSelect;
    this.onTransform = onTransform;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0); // transparent
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    this.camera.position.set(0, 0, 6);

    // Image-based lighting so metalness reads as real reflections.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(3, 5, 6);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.6);
    fill.position.set(-4, -2, 2);
    this.scene.add(fill);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.3));

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    this.setupGizmo();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);

    const loop = () => {
      if (!this.running) return;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    loop();
  }

  private setupGizmo() {
    this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
    this.gizmo.setSpace('local');

    // Don't let the camera orbit while dragging a handle, and remember that a
    // drag happened so the pointerup doesn't also fire a click-select.
    this.gizmo.addEventListener('dragging-changed', (e) => {
      this.controls.enabled = !e.value;
      if (e.value) this.draggedDuringPointer = true;
    });

    // Push the gizmo's live transform back into the store as the user drags.
    this.gizmo.addEventListener('objectChange', () => this.writeBackTransform());

    // r166+ exposes the visual via getHelper(); older builds are Object3Ds.
    this.gizmoHelper = (
      typeof this.gizmo.getHelper === 'function' ? this.gizmo.getHelper() : this.gizmo
    ) as THREE.Object3D;
    this.scene.add(this.gizmoHelper);
  }

  setGizmoMode(mode: GizmoMode) {
    this.gizmo.setMode(mode);
  }

  /** The WebGL canvas — used by WebM capture. */
  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  setGizmoVisible(visible: boolean) {
    this.gizmoHelper.visible = visible;
  }

  // three r169's TransformControls.dispose() calls this.traverse(), which no
  // longer exists (it isn't an Object3D), so it throws. Disconnect listeners and
  // free the helper's GPU resources ourselves instead.
  private disposeGizmo() {
    this.gizmo.detach();
    this.gizmo.disconnect();
    this.gizmoHelper.traverse((child) => {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.scene.remove(this.gizmoHelper);
  }

  private writeBackTransform() {
    const obj = this.gizmo.object;
    if (!obj || !this.attachedId) return;
    // Model stores a single uniform scale; take the X axis as the source.
    this.onTransform(this.attachedId, {
      x: obj.position.x,
      y: obj.position.y,
      z: obj.position.z,
      rotX: obj.rotation.x * RAD,
      rotY: obj.rotation.y * RAD,
      rotZ: obj.rotation.z * RAD,
      scale: obj.scale.x,
    });
  }

  private pointerStart = { x: 0, y: 0 };
  private onPointerDown = (e: PointerEvent) => {
    this.pointerStart = { x: e.clientX, y: e.clientY };
    this.draggedDuringPointer = false;
    const up = (ue: PointerEvent) => {
      this.renderer.domElement.removeEventListener('pointerup', up);
      const dist = Math.hypot(ue.clientX - this.pointerStart.x, ue.clientY - this.pointerStart.y);
      // Skip selection if this pointer interaction was a gizmo drag.
      if (dist < 4 && !this.draggedDuringPointer) this.pickAt(ue);
    };
    this.renderer.domElement.addEventListener('pointerup', up);
  };

  private pickAt(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes = [...this.entries.values()].map((en) => en.mesh).filter((m) => m.visible);
    const hits = this.raycaster.intersectObjects(meshes, false);
    this.onSelect(hits.length ? (hits[0].object.userData.id as string) : null);
  }

  private resize() {
    if (this.recording) return; // don't let layout changes clobber capture size
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    // updateStyle=true so the canvas CSS size matches the container; the drawing
    // buffer is scaled by pixelRatio internally. (false here overflows at dpr>1.)
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Reconcile the Three scene with the element list from the store. */
  sync(elements: Element[], selectedId: string | null) {
    this.elementsById = new Map(elements.map((el) => [el.id, el]));
    this.lastSelectedId = selectedId;
    const seen = new Set<string>();

    for (const el of elements) {
      seen.add(el.id);
      let entry = this.entries.get(el.id);

      if (!entry) {
        const mesh = new THREE.Mesh(
          new THREE.BufferGeometry(),
          new THREE.MeshStandardMaterial(),
        );
        mesh.userData.id = el.id;
        this.scene.add(mesh);
        entry = { mesh, signature: '', buildToken: 0 };
        this.entries.set(el.id, entry);
      }

      this.applyTransform(entry.mesh, el);
      this.applyMaterial(entry.mesh, el, selectedId === el.id);
      this.applyTextures(entry, el);
      entry.mesh.visible = el.visible;
      entry.mesh.renderOrder = el.zOrder;

      if (el.type === 'text') {
        const sig = geomSignature(el);
        if (sig !== entry.signature) {
          entry.signature = sig;
          this.rebuildTextGeometry(el, entry);
        }
      } else {
        const sig = [el.image.mode, el.image.src, el.depth.extrude, el.depth.bevel].join('|');
        if (sig !== entry.signature) {
          entry.signature = sig;
          if (el.image.mode === 'extrude') this.rebuildImageExtrude(el, entry);
          else this.rebuildImagePlane(el, entry);
        }
      }
    }

    for (const [id, entry] of this.entries) {
      if (!seen.has(id)) {
        this.scene.remove(entry.mesh);
        entry.mesh.geometry.dispose();
        (entry.mesh.material as THREE.Material).dispose();
        this.entries.delete(id);
      }
    }

    this.syncGizmo(elements, selectedId);
  }

  /** Attach the gizmo to the selected, editable element; detach otherwise. */
  private syncGizmo(elements: Element[], selectedId: string | null) {
    const sel = selectedId ? elements.find((e) => e.id === selectedId) : undefined;
    const editable = sel && sel.visible && !sel.locked;
    const targetId = editable ? sel.id : null;

    if (targetId === this.attachedId) return;
    this.attachedId = targetId;

    if (targetId) {
      const entry = this.entries.get(targetId);
      if (entry) this.gizmo.attach(entry.mesh);
    } else {
      this.gizmo.detach();
    }
  }

  private async rebuildTextGeometry(el: TextElement, entry: Entry) {
    const token = ++entry.buildToken;
    try {
      const font = await loadFont(fontUrl(el.text.font));
      if (entry.buildToken !== token) return; // superseded by a newer edit
      const geom = buildTextGeometry(font, { text: el.text, depth: el.depth });
      const old = entry.mesh.geometry;
      entry.mesh.geometry = geom;
      old.dispose();
    } catch (err) {
      console.error('Text geometry build failed', err);
    }
  }

  /** Flat-on-plane: a lit, aspect-correct plane textured with the image. */
  private async rebuildImagePlane(el: ImageElement, entry: Entry) {
    const token = ++entry.buildToken;
    try {
      const tex = await loadTexture(el.image.src, true);
      if (entry.buildToken !== token) return; // superseded
      const aspect = el.image.aspect || 1;
      const old = entry.mesh.geometry;
      entry.mesh.geometry = new THREE.PlaneGeometry(aspect, 1);
      old.dispose();

      const mat = entry.mesh.material as THREE.MeshStandardMaterial;
      mat.map = tex;
      mat.transparent = true;
      mat.alphaTest = 0.01;
      mat.side = THREE.DoubleSide; // tilting should show the back face
      mat.needsUpdate = true;
    } catch (err) {
      console.error('Image plane build failed', err);
    }
  }

  /** True 3D extrusion of an SVG's paths or a PNG's traced alpha silhouette. */
  private async rebuildImageExtrude(el: ImageElement, entry: Entry) {
    const token = ++entry.buildToken;
    try {
      let geom: THREE.BufferGeometry;
      if (el.image.sourceType === 'svg') {
        const svg = await (await fetch(el.image.src)).text();
        geom = buildSvgGeometry(svg, el.depth);
      } else {
        geom = await buildAlphaGeometry(el.image.src, el.depth);
      }
      if (entry.buildToken !== token) return; // superseded

      const old = entry.mesh.geometry;
      entry.mesh.geometry = geom;
      old.dispose();

      // Extruded silhouette is a solid coloured form, not the image texture.
      const mat = entry.mesh.material as THREE.MeshStandardMaterial;
      mat.map = null;
      mat.transparent = false;
      mat.alphaTest = 0;
      mat.side = THREE.DoubleSide;
      mat.needsUpdate = true;
    } catch (err) {
      console.error('Image extrude build failed', err);
    }
  }

  private applyTransform(mesh: THREE.Mesh, el: Element) {
    const t = el.transform;
    mesh.position.set(t.x, t.y, t.z);
    mesh.rotation.set(t.rotX * DEG, t.rotY * DEG, t.rotZ * DEG);
    mesh.scale.setScalar(t.scale);
  }

  private applyMaterial(mesh: THREE.Mesh, el: Element, selected: boolean) {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.color.set(el.material.color);
    mat.metalness = el.material.metalness;
    mat.roughness = el.material.roughness;
    mat.emissive.set(selected ? 0x223355 : 0x000000);
    mat.emissiveIntensity = selected ? 0.6 : 0;
    const ns = el.material.normalScale ?? 1;
    mat.normalScale.set(ns, ns);
    mat.needsUpdate = true;
  }

  /** Apply evaluated animation values over base state (playback / scrubbing). */
  applyAnimatedValues(overrides: Map<string, AnimatedValues>) {
    this.animating = true;
    for (const [id, entry] of this.entries) {
      const base = this.elementsById.get(id);
      if (!base) continue;
      const ov: AnimatedValues = overrides.get(id) ?? {};
      const g = (p: AnimatableProperty, fallback: number) => ov[p] ?? fallback;
      const t = base.transform;
      entry.mesh.position.set(g('x', t.x), g('y', t.y), g('z', t.z));
      entry.mesh.rotation.set(g('rotX', t.rotX) * DEG, g('rotY', t.rotY) * DEG, g('rotZ', t.rotZ) * DEG);
      entry.mesh.scale.setScalar(g('scale', t.scale));
      const mat = entry.mesh.material as THREE.MeshStandardMaterial;
      mat.metalness = g('metalness', base.material.metalness);
      mat.roughness = g('roughness', base.material.roughness);
    }
  }

  /** Restore base transform/material once playback stops or mode is left. */
  clearAnimatedValues() {
    if (!this.animating) return;
    this.animating = false;
    for (const [id, entry] of this.entries) {
      const base = this.elementsById.get(id);
      if (!base) continue;
      this.applyTransform(entry.mesh, base);
      this.applyMaterial(entry.mesh, base, this.lastSelectedId === id);
    }
  }

  /** Apply/clear color + normal maps, loading lazily and ignoring stale loads. */
  private applyTextures(entry: Entry, el: Element) {
    const mat = entry.mesh.material as THREE.MeshStandardMaterial;

    // Color map: text uses the user's uploaded texture. Image elements get their
    // map from their own src (set in rebuildImagePlane), so skip them here.
    if (el.type === 'text') {
      const tex = el.material.texture;
      if (tex !== entry.texUrl) {
        entry.texUrl = tex;
        if (tex) {
          loadTexture(tex, true).then((t) => {
            if (entry.texUrl !== tex) return; // superseded
            mat.map = t;
            mat.needsUpdate = true;
          });
        } else {
          mat.map = null;
          mat.needsUpdate = true;
        }
      }
    }

    const norm = el.material.normalMap;
    if (norm !== entry.normUrl) {
      entry.normUrl = norm;
      if (norm) {
        loadTexture(norm, false).then((t) => {
          if (entry.normUrl !== norm) return; // superseded
          mat.normalMap = t;
          mat.needsUpdate = true;
        });
      } else {
        mat.normalMap = null;
        mat.needsUpdate = true;
      }
    }
  }

  /** Render the composed scene to a transparent PNG data URL at a given height. */
  exportPNG(height: number): string {
    const aspect = this.camera.aspect;
    const w = Math.round(height * aspect);
    const h = height;
    const prevSize = new THREE.Vector2();
    this.renderer.getSize(prevSize);
    const prevPixelRatio = this.renderer.getPixelRatio();

    // Keep the transform gizmo out of the exported image.
    const gizmoWasVisible = this.gizmoHelper.visible;
    this.gizmoHelper.visible = false;

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL('image/png');

    this.gizmoHelper.visible = gizmoWasVisible;
    this.renderer.setPixelRatio(prevPixelRatio);
    this.renderer.setSize(prevSize.x, prevSize.y); // restore CSS size too
    return url;
  }

  /**
   * Reconfigure the live renderer for WebM capture: render at `height` (width
   * derived from the camera aspect) over an optional solid background, instead
   * of the viewport's pixel ratio and transparent clear. The render loop keeps
   * drawing into the same canvas, so captureStream picks up these frames.
   * Reuses the main GL context so lighting/IBL match the viewport exactly.
   */
  beginRecording(height: number, bg: string | null) {
    this.recording = true;
    this.recPrevPixelRatio = this.renderer.getPixelRatio();
    this.renderer.getClearColor(this.recPrevClearColor);
    this.recPrevClearAlpha = this.renderer.getClearAlpha();

    const w = Math.max(2, Math.round(height * this.camera.aspect));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, height, false);
    if (bg) this.renderer.setClearColor(new THREE.Color(bg), 1);
    else this.renderer.setClearColor(0x000000, 0);
  }

  endRecording() {
    this.recording = false;
    this.renderer.setClearColor(this.recPrevClearColor, this.recPrevClearAlpha);
    this.renderer.setPixelRatio(this.recPrevPixelRatio);
    this.resize(); // restore size + camera aspect from the container
  }

  dispose() {
    this.running = false;
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.disposeGizmo();
    this.controls.dispose();
    for (const entry of this.entries.values()) {
      entry.mesh.geometry.dispose();
      (entry.mesh.material as THREE.Material).dispose();
    }
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
