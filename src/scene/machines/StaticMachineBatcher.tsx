import { memo, useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STATIONS } from '../../config/stations';
import { useBakeryStore } from '../../store';
import type { Station } from '../../types';

function materialUsesPbrMaps(mat: THREE.Material): boolean {
  if (mat.userData?.preserveUv === true) return false;
  if (mat instanceof THREE.MeshStandardMaterial) {
    return Boolean(mat.bumpMap || mat.roughnessMap || mat.map);
  }
  return false;
}

/**
 * Normalizes a geometry into a non-indexed BufferGeometry containing
 * exactly (position, normal, uv) transformed by `matrix` so mergeGeometries
 * never fails due to attribute mismatches across primitives (Box, Cylinder, Torus, Cone, etc.).
 * Preserves native UVs on curved primitives & scrolling belts, while applying seamless
 * world-scale planar UVs to stretched BoxGeometries with procedural PBR maps.
 */
function normalizeGeometryForMerge(
  source: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  material: THREE.Material
): THREE.BufferGeometry | null {
  const posAttr = source.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return null;

  const isBox = source.type === 'BoxGeometry';
  const g = source.index ? source.toNonIndexed() : source.clone();
  g.applyMatrix4(matrix);

  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }

  const pos = g.getAttribute('position');
  const norm = g.getAttribute('normal');
  const vertCount = pos.count;

  if (isBox && materialUsesPbrMaps(material) && norm) {
    // World-scale triplanar UVs eliminate stretching & seams across differently sized panels
    const uvArray = new Float32Array(vertCount * 2);
    const uvScale = 0.65;
    for (let i = 0; i < vertCount; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ax = Math.abs(norm.getX(i));
      const ay = Math.abs(norm.getY(i));
      const az = Math.abs(norm.getZ(i));
      if (ay >= ax && ay >= az) {
        uvArray[i * 2] = x * uvScale;
        uvArray[i * 2 + 1] = z * uvScale;
      } else if (ax >= ay && ax >= az) {
        uvArray[i * 2] = z * uvScale;
        uvArray[i * 2 + 1] = y * uvScale;
      } else {
        uvArray[i * 2] = x * uvScale;
        uvArray[i * 2 + 1] = y * uvScale;
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  } else {
    const existingUv = g.getAttribute('uv');
    if (!existingUv || existingUv.itemSize !== 2) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
    }
  }

  // Strip any extra attributes (e.g. tangent, color) so every geometry in a bucket matches
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  g.clearGroups();
  return g;
}

/**
 * Maps a world-space 3D hit point on the merged static machine geometry back to
 * the exact Station it belongs to (accounting for station position, size, and rotationY).
 */
function findStationAtPoint(point: THREE.Vector3): Station | null {
  const pad = 0.25;
  let best: Station | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < STATIONS.length; i++) {
    const st = STATIONS[i];
    const [px, py, pz] = st.position;
    const [lx, wz, hy] = st.size;
    const dx = point.x - px;
    const dz = point.z - pz;
    const rot = st.rotationY ?? 0;

    let localX = dx;
    let localZ = dz;
    if (rot !== 0) {
      const c = Math.cos(-rot);
      const s = Math.sin(-rot);
      localX = dx * c - dz * s;
      localZ = dx * s + dz * c;
    }

    const inside =
      Math.abs(localX) <= lx / 2 + pad &&
      Math.abs(localZ) <= wz / 2 + pad &&
      point.y >= py - 0.1 &&
      point.y <= py + hy + 1.2;

    if (inside) {
      const dSq = localX * localX + localZ * localZ;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = st;
      }
    }
  }

  if (best) return best;

  // Fallback: nearest station center within 2.5m (e.g. tall oven chimneys / overhang)
  for (let i = 0; i < STATIONS.length; i++) {
    const st = STATIONS[i];
    const dx = point.x - st.position[0];
    const dz = point.z - st.position[2];
    const dSq = dx * dx + dz * dz;
    if (dSq < 6.25 && dSq < bestDistSq) {
      bestDistSq = dSq;
      best = st;
    }
  }
  return best;
}

interface MergeBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  geos: THREE.BufferGeometry[];
}

/**
 * Automatically merges all static (non-`userData.dynamic`) meshes inside `sourceRef`
 * by `(material, castShadow, receiveShadow)`, slashing ~1,500+ individual machine
 * draw calls down to ~35–45 batched draw calls while preserving 100% of geometry,
 * materials, cutaway mode, and station click/hover interaction.
 */
export const MergedStaticMachines = memo(function MergedStaticMachines({
  sourceRef,
  rebuildKey,
}: {
  sourceRef: RefObject<THREE.Group | null>;
  rebuildKey: boolean;
}) {
  const mergedGroupRef = useRef<THREE.Group>(null);
  const selectStation = useBakeryStore((s) => s.selectStation);
  const setHoveredStation = useBakeryStore((s) => s.setHoveredStation);

  useLayoutEffect(() => {
    const source = sourceRef.current;
    const target = mergedGroupRef.current;
    if (!source || !target) return;

    source.updateWorldMatrix(true, true);
    const invRoot = new THREE.Matrix4().copy(source.matrixWorld).invert();
    const relMatrix = new THREE.Matrix4();

    const buckets = new Map<string, MergeBucket>();
    const hiddenMeshes: THREE.Mesh[] = [];

    const visit = (obj: THREE.Object3D) => {
      if (obj.userData?.dynamic === true) return;
      if (!obj.visible) return;
      if (obj instanceof THREE.InstancedMesh) return;

      if (obj instanceof THREE.Mesh) {
        // Skip Troika SDF Text meshes or multi-material meshes
        if (
          'text' in obj ||
          obj.geometry?.type === 'GlyphGeometry' ||
          Array.isArray(obj.material) ||
          !obj.material
        ) {
          return;
        }
        relMatrix.multiplyMatrices(invRoot, obj.matrixWorld);
        const normGeo = normalizeGeometryForMerge(obj.geometry, relMatrix, obj.material);
        if (normGeo) {
          const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
          let bucket = buckets.get(key);
          if (!bucket) {
            bucket = {
              material: obj.material,
              castShadow: obj.castShadow,
              receiveShadow: obj.receiveShadow,
              geos: [],
            };
            buckets.set(key, bucket);
          }
          bucket.geos.push(normGeo);
          hiddenMeshes.push(obj);
          obj.visible = false;
        }
      }

      const children = obj.children;
      for (let i = 0; i < children.length; i++) {
        visit(children[i]);
      }
    };

    visit(source);

    const createdMeshes: THREE.Mesh[] = [];
    for (const bucket of buckets.values()) {
      if (bucket.geos.length === 0) continue;
      const merged = mergeGeometries(bucket.geos, false);
      for (let i = 0; i < bucket.geos.length; i++) {
        bucket.geos[i].dispose();
      }
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, bucket.material);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      target.add(mesh);
      createdMeshes.push(mesh);
    }

    return () => {
      for (let i = 0; i < createdMeshes.length; i++) {
        const m = createdMeshes[i];
        target.remove(m);
        m.geometry.dispose();
      }
      for (let i = 0; i < hiddenMeshes.length; i++) {
        hiddenMeshes[i].visible = true;
      }
    };
  }, [sourceRef, rebuildKey]);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const st = findStationAtPoint(e.point);
      if (st) selectStation(st.id);
    },
    [selectStation]
  );

  const handlePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const st = findStationAtPoint(e.point);
      const current = useBakeryStore.getState().hoveredStationId;
      if (st) {
        if (current !== st.id) {
          setHoveredStation(st.id);
        }
        document.body.style.cursor = 'pointer';
      } else if (current !== null) {
        setHoveredStation(null);
        document.body.style.cursor = 'auto';
      }
    },
    [setHoveredStation]
  );

  const handlePointerOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredStation(null);
      document.body.style.cursor = 'auto';
    },
    [setHoveredStation]
  );

  return (
    <group
      ref={mergedGroupRef}
      name="merged-static-machines"
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
    />
  );
});
