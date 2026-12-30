import { useEffect, useRef } from 'react';
import { OrbitControls, PointerLockControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  OrbitControls as OrbitControlsImpl,
  PointerLockControls as PointerLockControlsImpl,
} from 'three-stdlib';
import { CAMERA_PRESETS, WALL_AABBS } from '../config/layout';
import { MASTERPLAN } from '../config/masterplan';
import { useBakeryStore } from '../store';

const PLAYER_RADIUS = 0.35;
const EYE_HEIGHT = 1.65;
const WALK_SPEED = 5.5;
const SPRINT_SPEED = 11.5;

const WALK_SPAWN_POINTS: Record<
  'produksi' | 'lantai2' | 'plaza' | 'gerbang' | 'hvac' | 'musholah',
  { pos: [number, number, number]; look: [number, number, number] }
> = {
  produksi: { pos: [34.0, EYE_HEIGHT, 19.2], look: [46.0, EYE_HEIGHT, 10.5] },
  lantai2: {
    pos: [35.0, MASTERPLAN.building.heights.amenityFloor2Y + EYE_HEIGHT, 54.0],
    look: [52.0, MASTERPLAN.building.heights.amenityFloor2Y + EYE_HEIGHT, 54.0],
  },
  plaza: { pos: [42.0, EYE_HEIGHT, 67.5], look: [42.0, 4.2, 52.0] },
  gerbang: { pos: [42.0, EYE_HEIGHT, 93.0], look: [42.0, 3.0, 71.0] },
  hvac: { pos: [50.0, 1.65, -17.5], look: [55.0, 3.5, -28.0] },
  musholah: { pos: [92.0, EYE_HEIGHT, 67.5], look: [103.0, 3.0, 60.0] },
};

const SHOWCASE_CENTER = new THREE.Vector3(42, 1.5, 30);
const SHOWCASE_RADIUS = 66;
const SHOWCASE_BASE_Y = 28;
const SHOWCASE_ANGULAR_SPEED = 0.08;

function hitsWall(x: number, z: number): boolean {
  // Clamp to FULL 170 x 140 m international campus perimeter (indoor + outdoor walking!)
  const C = MASTERPLAN.campus;
  if (x < C.minX + 1.0 || x > C.maxX - 1.0 || z < C.minZ + 1.0 || z > C.maxZ - 1.0) {
    return true;
  }
  for (const box of WALL_AABBS) {
    if (
      x + PLAYER_RADIUS > box.minX &&
      x - PLAYER_RADIUS < box.maxX &&
      z + PLAYER_RADIUS > box.minZ &&
      z - PLAYER_RADIUS < box.maxZ
    ) {
      return true;
    }
  }
  return false;
}

export function CameraRig() {
  const { camera } = useThree();
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const pointerLockRef = useRef<PointerLockControlsImpl | null>(null);

  const activeCameraPreset = useBakeryStore((s) => s.activeCameraPreset);
  const customCameraTarget = useBakeryStore((s) => s.customCameraTarget);
  const cameraTransitionNonce = useBakeryStore((s) => s.cameraTransitionNonce);
  const walkMode = useBakeryStore((s) => s.walkMode);
  const walkSpawnPreset = useBakeryStore((s) => s.walkSpawnPreset);
  const customWalkSpawn = useBakeryStore((s) => s.customWalkSpawn);
  const walkSpawnNonce = useBakeryStore((s) => s.walkSpawnNonce);
  const setWalkMode = useBakeryStore((s) => s.setWalkMode);
  const showcaseMode = useBakeryStore((s) => s.showcaseMode);
  const setShowcaseMode = useBakeryStore((s) => s.setShowcaseMode);

  // Orbit lerp target refs
  const lerpingRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(44, 54, 108));
  const goalTargetRef = useRef(new THREE.Vector3(42, 0, 26));

  // Showcase orbit state
  const showcaseAngleRef = useRef(Math.PI * 0.45);
  const showcaseDesiredPosRef = useRef(new THREE.Vector3());

  // Walk mode input state
  const keysRef = useRef<Record<string, boolean>>({});
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const moveVec = useRef(new THREE.Vector3());

  // Set initial camera framing on mount
  useEffect(() => {
    const overview = CAMERA_PRESETS.find((p) => p.id === 'overview');
    if (overview) {
      camera.position.set(...overview.position);
      if (orbitRef.current) {
        orbitRef.current.target.set(...overview.target);
        orbitRef.current.update();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize showcase angle smoothly from current camera position when toggled ON
  useEffect(() => {
    if (!showcaseMode) return;
    lerpingRef.current = false;
    const dx = camera.position.x - SHOWCASE_CENTER.x;
    const dz = camera.position.z - SHOWCASE_CENTER.z;
    showcaseAngleRef.current = Math.atan2(dz, dx);
  }, [showcaseMode, camera]);

  // Trigger smooth lerp on preset/custom target change
  useEffect(() => {
    if (cameraTransitionNonce === 0 || walkMode) return;
    if (customCameraTarget) {
      goalPosRef.current.set(...customCameraTarget.position);
      goalTargetRef.current.set(...customCameraTarget.target);
      lerpingRef.current = true;
      return;
    }
    const preset = CAMERA_PRESETS.find((p) => p.id === activeCameraPreset);
    if (preset) {
      goalPosRef.current.set(...preset.position);
      goalTargetRef.current.set(...preset.target);
      lerpingRef.current = true;
    }
  }, [activeCameraPreset, customCameraTarget, cameraTransitionNonce, walkMode]);

  // Enter/exit Walk Mode cleanly & support indoor/outdoor spawn teleports + Drop-to-Walk custom spawn
  useEffect(() => {
    if (!walkMode) {
      keysRef.current = {};
      return;
    }
    lerpingRef.current = false;
    if (customWalkSpawn) {
      // Preserve horizontal look direction from Orbit camera so Drop-to-Walk feels natural!
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      dir.y = 0;
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
      dir.normalize();
      camera.position.set(customWalkSpawn[0], EYE_HEIGHT, customWalkSpawn[2]);
      camera.lookAt(
        customWalkSpawn[0] + dir.x * 10,
        EYE_HEIGHT,
        customWalkSpawn[2] + dir.z * 10
      );
    } else {
      const spawn = WALK_SPAWN_POINTS[walkSpawnPreset] ?? WALK_SPAWN_POINTS.produksi;
      camera.position.set(...spawn.pos);
      camera.lookAt(...spawn.look);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Escape') {
        setWalkMode(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [walkMode, walkSpawnPreset, customWalkSpawn, walkSpawnNonce, camera, setWalkMode]);

  useFrame(({ camera: cam }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    if (walkMode) {
      const k = keysRef.current;
      const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      const side = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);

      if (fwd !== 0 || side !== 0) {
        cam.getWorldDirection(forwardVec.current);
        forwardVec.current.y = 0;
        if (forwardVec.current.lengthSq() > 1e-6) {
          forwardVec.current.normalize();
        }
        rightVec.current.crossVectors(forwardVec.current, THREE.Object3D.DEFAULT_UP).normalize();

        moveVec.current
          .set(0, 0, 0)
          .addScaledVector(forwardVec.current, fwd)
          .addScaledVector(rightVec.current, side);
        if (moveVec.current.lengthSq() > 1) moveVec.current.normalize();
        const moveSpeed = k.ShiftLeft || k.ShiftRight ? SPRINT_SPEED : WALK_SPEED;
        moveVec.current.multiplyScalar(moveSpeed * dt);

        const nextX = cam.position.x + moveVec.current.x;
        const nextZ = cam.position.z + moveVec.current.z;
        const onFloor2 = !customWalkSpawn && walkSpawnPreset === 'lantai2';

        if (onFloor2) {
          // Clamp cleanly inside Floor 2 Open-Space Office (X: 0.6..83.4, Z: 48.6..59.4)
          cam.position.x = Math.max(0.6, Math.min(83.4, nextX));
          cam.position.z = Math.max(48.6, Math.min(59.4, nextZ));
        } else {
          // Sliding collision check per axis on Floor 1 & Outdoor Campus
          if (!hitsWall(nextX, cam.position.z)) {
            cam.position.x = nextX;
          }
          if (!hitsWall(cam.position.x, nextZ)) {
            cam.position.z = nextZ;
          }
        }
      }
      const targetEyeY =
        !customWalkSpawn && walkSpawnPreset === 'lantai2'
          ? MASTERPLAN.building.heights.amenityFloor2Y + EYE_HEIGHT
          : EYE_HEIGHT;
      cam.position.y = targetEyeY;
      return;
    }

    // Cinematic Auto-Orbit Showcase mode
    if (showcaseMode && orbitRef.current) {
      showcaseAngleRef.current += SHOWCASE_ANGULAR_SPEED * dt;
      const angle = showcaseAngleRef.current;
      const desiredX = SHOWCASE_CENTER.x + Math.cos(angle) * SHOWCASE_RADIUS;
      const desiredZ = SHOWCASE_CENTER.z + Math.sin(angle) * SHOWCASE_RADIUS;
      const desiredY = SHOWCASE_BASE_Y + Math.sin(angle * 1.6) * 3.0;

      showcaseDesiredPosRef.current.set(desiredX, desiredY, desiredZ);
      const alpha = 1 - Math.exp(-2.4 * dt);
      cam.position.lerp(showcaseDesiredPosRef.current, alpha);
      orbitRef.current.target.lerp(SHOWCASE_CENTER, alpha);
      orbitRef.current.update();
      return;
    }

    if (lerpingRef.current && orbitRef.current) {
      const alpha = 1 - Math.exp(-5.2 * dt);
      cam.position.lerp(goalPosRef.current, alpha);
      orbitRef.current.target.lerp(goalTargetRef.current, alpha);
      orbitRef.current.update();

      if (
        cam.position.distanceTo(goalPosRef.current) < 0.08 &&
        orbitRef.current.target.distanceTo(goalTargetRef.current) < 0.08
      ) {
        cam.position.copy(goalPosRef.current);
        orbitRef.current.target.copy(goalTargetRef.current);
        orbitRef.current.update();
        lerpingRef.current = false;
      }
    }
  });

  if (walkMode) {
    return (
      <PointerLockControls
        ref={pointerLockRef}
        onUnlock={() => {
          setWalkMode(false);
        }}
      />
    );
  }

  return (
    <OrbitControls
      ref={orbitRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={3.0}
      maxDistance={210}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        lerpingRef.current = false;
        if (showcaseMode) {
          setShowcaseMode(false);
        }
      }}
    />
  );
}
