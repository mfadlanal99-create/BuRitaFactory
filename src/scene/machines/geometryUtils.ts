import * as THREE from 'three';

export function createRoundedHelixPoints(
  radius: number,
  height: number,
  turns: number,
  samples = 96
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * radius, t * height, Math.sin(angle) * radius));
  }
  return pts;
}
