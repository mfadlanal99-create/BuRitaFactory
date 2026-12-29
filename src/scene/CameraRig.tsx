import { useEffect, useRef } from 'react';
import { OrbitControls, PointerLockControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  OrbitControls as OrbitControlsImpl,
  PointerLockControls as PointerLockControlsImpl,
} from 'three-stdlib';
import { CAMERA_PRESETS, WALL_AABBS } from '../config/layout';
import { useBakeryStore } from '../store';

const PLAYER_RADIUS = 0.35;
const EYE_HEIGHT = 1.65;
const WALK_SPEED = 5.5;

const SHOWCASE_CENTER = new THREE.Vector3(30, 1.5, 22);
const SHOWCASE_RADIUS = 44;
const SHOWCASE_BASE_Y = 20;
const SHOWCASE_ANGULAR_SPEED = 0.08;

function hitsWall(x: number, z: number): boolean {
  // Clamp to building perimeter + exterior margin
  if (x < 0.45 || x > 59.55 || z < 0.45 || z > 43.55) return true;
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
  const setWalkMode = useBakeryStore((s) => s.setWalkMode);
  const showcaseMode = useBakeryStore((s) => s.showcaseMode);
  const setShowcaseMode = useBakeryStore((s) => s.setShowcaseMode);

  // Orbit lerp target refs
  const lerpingRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(32, 38, 72));
  const goalTargetRef = useRef(new THREE.Vector3(30, 0, 22));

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

  // Enter/exit Walk Mode cleanly
  useEffect(() => {
    if (!walkMode) {
      keysRef.current = {};
      return;
    }
    // Place camera inside factory aisle near Airlock Grey facing north toward production hall
    lerpingRef.current = false;
    camera.position.set(21.7, EYE_HEIGHT, 34.0);
    camera.lookAt(21.7, EYE_HEIGHT, 18.0);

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
  }, [walkMode, camera, setWalkMode]);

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
        moveVec.current.multiplyScalar(WALK_SPEED * dt);

        const nextX = cam.position.x + moveVec.current.x;
        const nextZ = cam.position.z + moveVec.current.z;

        // Sliding collision check per axis
        if (!hitsWall(nextX, cam.position.z)) {
          cam.position.x = nextX;
        }
        if (!hitsWall(cam.position.x, nextZ)) {
          cam.position.z = nextZ;
        }
      }
      cam.position.y = EYE_HEIGHT;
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
      minDistance={2.5}
      maxDistance={125}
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
