import { useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface MergeBucket {
  material: THREE.Material;
  ownsMaterial: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  geos: THREE.BufferGeometry[];
}

function canUseVertexColorBucket(mat: THREE.Material): mat is THREE.MeshStandardMaterial {
  if (!(mat instanceof THREE.MeshStandardMaterial)) return false;
  if (mat.transparent || mat.opacity < 0.999) return false;
  if (mat.side !== THREE.FrontSide || mat.polygonOffset || mat.flatShading) return false;
  if (mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0) return false;
  if (mat.map || mat.bumpMap || mat.roughnessMap || mat.emissiveMap || mat.alphaMap) return false;
  return true;
}

function quantizeRoughness(r: number): number {
  return r < 0.34 ? 0.24 : r < 0.68 ? 0.5 : 0.84;
}

function quantizeMetalness(m: number): number {
  return m < 0.22 ? 0.0 : m < 0.62 ? 0.45 : 0.82;
}

function getMaterialSignature(
  mat: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean
): string {
  const parts: string[] = [
    mat.type,
    mat.transparent ? '1' : '0',
    mat.opacity.toFixed(3),
    mat.depthWrite ? '1' : '0',
    String(mat.side),
    mat.toneMapped ? '1' : '0',
    mat.polygonOffset ? '1' : '0',
    String(mat.polygonOffsetFactor),
    castShadow ? '1' : '0',
    receiveShadow ? '1' : '0',
  ];

  if (mat instanceof THREE.MeshStandardMaterial) {
    parts.push(
      mat.color.getHexString(),
      mat.roughness.toFixed(2),
      mat.metalness.toFixed(2),
      mat.emissive.getHexString(),
      mat.emissiveIntensity.toFixed(2),
      mat.flatShading ? '1' : '0',
      mat.map?.uuid ?? '',
      mat.bumpMap?.uuid ?? '',
      mat.bumpScale.toFixed(4),
      mat.roughnessMap?.uuid ?? '',
      mat.emissiveMap?.uuid ?? '',
      mat.alphaMap?.uuid ?? '',
      mat.envMapIntensity.toFixed(2)
    );
  } else if (mat instanceof THREE.MeshBasicMaterial) {
    parts.push(
      mat.color.getHexString(),
      mat.map?.uuid ?? '',
      mat.alphaMap?.uuid ?? ''
    );
  } else {
    parts.push(mat.uuid);
  }

  return parts.join('|');
}

function normalizeGeometryForMerge(
  source: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  bakeColor?: THREE.Color
): THREE.BufferGeometry | null {
  const posAttr = source.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return null;

  const g = source.index ? source.toNonIndexed() : source.clone();
  g.applyMatrix4(matrix);

  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }

  const pos = g.getAttribute('position');
  const existingUv = g.getAttribute('uv');
  if (!existingUv || existingUv.itemSize !== 2) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }

  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  if (bakeColor) {
    const colors = new Float32Array(pos.count * 3);
    const cr = bakeColor.r;
    const cg = bakeColor.g;
    const cb = bakeColor.b;
    for (let i = 0; i < pos.count; i++) {
      const idx = i * 3;
      colors[idx] = cr;
      colors[idx + 1] = cg;
      colors[idx + 2] = cb;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  g.clearGroups();
  return g;
}

/**
 * Reusable static geometry batcher that merges non-dynamic child meshes sharing
 * identical material properties into single draw calls while preserving native UVs,
 * textures, transparency, and shadow flags.
 * Mark animated or conditionally toggled subtrees with `userData={{ dynamic: true }}`.
 */
export function StaticMeshBatcher({
  children,
  rebuildKey,
  name,
}: {
  children: ReactNode;
  rebuildKey?: string | number | boolean;
  name?: string;
}) {
  const sourceRef = useRef<THREE.Group>(null);
  const mergedRef = useRef<THREE.Group>(null);

  useLayoutEffect(() => {
    const source = sourceRef.current;
    const target = mergedRef.current;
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
        if (
          'text' in obj ||
          obj.geometry?.type === 'GlyphGeometry' ||
          Array.isArray(obj.material) ||
          !obj.material
        ) {
          return;
        }
        relMatrix.multiplyMatrices(invRoot, obj.matrixWorld);
        const useVertexColor = canUseVertexColorBucket(obj.material);
        const normGeo = normalizeGeometryForMerge(
          obj.geometry,
          relMatrix,
          useVertexColor ? (obj.material as THREE.MeshStandardMaterial).color : undefined
        );
        if (normGeo) {
          let key: string;
          let bucketMat: THREE.Material = obj.material;
          let ownsMat = false;
          if (useVertexColor) {
            const std = obj.material as THREE.MeshStandardMaterial;
            const rTier = quantizeRoughness(std.roughness);
            const mTier = quantizeMetalness(std.metalness);
            key = `vc|${rTier}|${mTier}`;
            if (!buckets.has(key)) {
              bucketMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                vertexColors: true,
                roughness: rTier,
                metalness: mTier,
              });
              ownsMat = true;
            }
          } else {
            key = getMaterialSignature(obj.material, false, false);
          }
          let bucket = buckets.get(key);
          if (!bucket) {
            bucket = {
              material: bucketMat,
              ownsMaterial: ownsMat,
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

      const childrenList = obj.children;
      for (let i = 0; i < childrenList.length; i++) {
        visit(childrenList[i]);
      }
    };

    visit(source);

    const createdMeshes: THREE.Mesh[] = [];
    const ownedMaterials: THREE.Material[] = [];
    for (const bucket of buckets.values()) {
      if (bucket.ownsMaterial) ownedMaterials.push(bucket.material);
      if (bucket.geos.length === 0) continue;
      if (bucket.geos.length === 1) {
        const mesh = new THREE.Mesh(bucket.geos[0], bucket.material);
        mesh.castShadow = bucket.castShadow;
        mesh.receiveShadow = bucket.receiveShadow;
        target.add(mesh);
        createdMeshes.push(mesh);
        continue;
      }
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
      for (let i = 0; i < ownedMaterials.length; i++) {
        ownedMaterials[i].dispose();
      }
      for (let i = 0; i < hiddenMeshes.length; i++) {
        hiddenMeshes[i].visible = true;
      }
    };
  }, [rebuildKey]);

  return (
    <group name={name}>
      <group ref={sourceRef}>{children}</group>
      <group ref={mergedRef} name={name ? `${name}-merged` : 'batched-merged'} />
    </group>
  );
}
