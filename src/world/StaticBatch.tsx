"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Group,
  Color,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boot } from "./boot";

const KEEP = new Set(["position", "normal", "uv"]);

/** Materials that differ only in colour get merged together: the colour moves into the vertices. */
function signature(m: Material): string | null {
  // Skip transparent materials (draw order matters) and custom-shader ones.
  if (m.transparent || Object.prototype.hasOwnProperty.call(m, "onBeforeCompile")) return null;
  if (m instanceof MeshLambertMaterial || m instanceof MeshBasicMaterial) {
    if (m.map) return null;
    return `${m.type}|${m.side}|${m.toneMapped}|${
      m instanceof MeshLambertMaterial ? m.emissive.getHexString() : ""
    }`;
  }
  return null;
}

/**
 * The batched versions of the city's two plain materials, never drawn. They are here so their
 * shaders are compiled with the rest, not in the middle of the first seconds.
 */
export function BatchShaders() {
  const parts = useMemo(() => {
    const geometry = new BoxGeometry();
    paint(geometry, new Color());
    return [new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), new MeshLambertMaterial({ vertexColors: true })].map(
      (material) => new Mesh(geometry, material),
    );
  }, []);
  return (
    <group visible={false}>
      {parts.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  );
}

function paint(g: BufferGeometry, { r, g: green, b }: Color) {
  const n = g.attributes.position.count;
  const colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set([r, green, b], i * 3);
  g.setAttribute("color", new BufferAttribute(colours, 3));
}

function batch(root: Group) {
  root.updateWorldMatrix(true, true);
  const toLocal = new Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, { material: Material; geometries: BufferGeometry[]; meshes: Mesh[] }>();

  const visit = (o: Object3D) => {
    if (o.userData.dynamic || !o.visible) return;
    const mesh = o as Mesh;
    if (mesh.isMesh && !(mesh as { isInstancedMesh?: boolean }).isInstancedMesh && !Array.isArray(mesh.material)) {
      const key = signature(mesh.material as Material);
      if (key && mesh.geometry.index) {
        const g = mesh.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld));
        for (const name of Object.keys(g.attributes)) if (!KEEP.has(name)) g.deleteAttribute(name);
        if (KEEP.size === Object.keys(g.attributes).length) {
          // a batch inside this one has its colours in the vertices already
          const own = (mesh.material as MeshBasicMaterial).vertexColors && mesh.geometry.getAttribute("color");
          if (own) g.setAttribute("color", own.clone());
          else paint(g, (mesh.material as MeshBasicMaterial).color);
          const bucket = buckets.get(key) ?? { material: mesh.material as Material, geometries: [], meshes: [] };
          bucket.geometries.push(g);
          bucket.meshes.push(mesh);
          buckets.set(key, bucket);
        }
      }
    }
    o.children.forEach(visit);
  };
  root.children.forEach(visit);

  for (const { material, geometries, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    const shared = material.clone() as MeshBasicMaterial;
    shared.color.set("#ffffff");
    shared.vertexColors = true;
    const combined = new Mesh(merged, shared);
    combined.name = "";
    root.add(combined);
    meshes.forEach((m) => (m.visible = false));
  }
}

/**
 * Static batching: once the boot sequence has finished (so every transform
 * is final), merges all opaque, non-animated meshes inside into one mesh per
 * kind of material. Anything that moves after boot must carry `userData.dynamic`.
 * Turns dozens of small props into a handful of draw calls.
 */
export function StaticBatch({ children }: { children: React.ReactNode }) {
  const ref = useRef<Group>(null);
  const frames = useRef(0);
  useFrame(() => {
    // The frame after the boot ends: everything that grew with it has its final size by then.
    if (boot.value < 1 || !ref.current || ++frames.current !== 2) return;
    batch(ref.current);
  });
  return <group ref={ref}>{children}</group>;
}
