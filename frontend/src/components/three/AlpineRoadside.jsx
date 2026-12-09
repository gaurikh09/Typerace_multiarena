import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { CourseAnchor, CourseRibbon } from './CourseGeometry.jsx';
import { courseFrame } from './raceCourse.js';

const assetPath = '/models/alpine/';
const sides = [-1, 1];
const segmentLength = 110;

function groundHeight(x, distance, side) {
  const slope = THREE.MathUtils.smoothstep(distance, 1.8, 16);
  return (
    -0.1 +
    slope * (2.7 + 1.35 * Math.sin(x * 0.12 + side) + 0.72 * Math.cos(x * 0.24 + distance * 0.18))
  );
}

function terrainPoint(station, distance, side, edge) {
  const shoulder = Math.min(distance, 1.85);
  const point = courseFrame(station, side * (edge + shoulder), true);
  return {
    x: point.x,
    y: groundHeight(station, distance, side),
    z: point.z + side * Math.max(0, distance - shoulder),
  };
}

function slopeGeometry(edge, side) {
  const geometry = new THREE.PlaneGeometry(segmentLength, 47, 56, 26);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const distance = 23.5 + side * positions.getZ(i);
    const terrain = terrainPoint(x, distance, side, edge);
    positions.setXYZ(i, terrain.x, terrain.y, terrain.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function Forest({ edge, quality, endurance = false }) {
  const { scene } = useLoader(GLTFLoader, assetPath + 'pine.glb');
  const model = useMemo(() => {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const center = box.getCenter(new THREE.Vector3());
    const scale = 1 / (box.max.y - box.min.y);
    const parts = [];
    scene.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      geometry.translate(-center.x, -box.min.y, -center.z);
      geometry.scale(scale, scale, scale);
      parts.push({ geometry, material: mesh.material });
    });
    return parts;
  }, [scene]);

  const placements = useMemo(() => {
    const random = THREE.MathUtils.seededRandom;
    random(8421);
    const rows = quality === 'high' ? [3.4, 8.9, 19] : [3.4, 12.4];
    return sides.flatMap((side) =>
      rows.flatMap((distance, row) =>
        Array.from({ length: row < 2 ? 10 : 7 }, (_, i) => {
          const x = endurance
            ? -38 + i * 2.75 + (random() - 0.5) * 1.7
            : -43 + i * (row < 2 ? 8.8 : 12.2) + (random() - 0.5) * 6 + row * 2;
          const offset = distance + random() * (row === 0 ? 2.7 : 5.2);
          const height = 4 + random() * 4.3 + row * 0.48;
          const width = height * (0.83 + random() * 0.31);
          const rotation = random() * Math.PI * 2;
          const shade = 0.7 + random() * 0.29;
          return {
            ...(endurance
              ? { ...courseFrame(x, side * (edge + offset), 'endurance'), y: -0.13 }
              : terrainPoint(x, offset, side, edge)),

            height,
            width,
            rotation,
            shade,
          };
        }),
      ),
    );
  }, [edge, quality, endurance]);

  const trees = useRef([]);
  useLayoutEffect(() => {
    const transform = new THREE.Object3D();
    const tint = new THREE.Color();
    for (const [i, tree] of placements.entries()) {
      transform.position.set(tree.x, tree.y, tree.z);
      transform.rotation.y = tree.rotation;
      transform.scale.set(tree.width, tree.height, tree.width);
      transform.updateMatrix();
      for (const part of trees.current) part.setMatrixAt(i, transform.matrix);
      tint.setRGB(tree.shade, tree.shade, tree.shade);
      for (const part of trees.current) part.setColorAt(i, tint);
    }
    for (const part of trees.current) {
      part.instanceMatrix.needsUpdate = true;
      part.instanceColor.needsUpdate = true;
      part.computeBoundingSphere();
    }
  }, [placements, model]);

  return model.map((part, i) => (
    <instancedMesh
      key={i}
      ref={(mesh) => {
        trees.current[i] = mesh;
      }}
      args={[part.geometry, part.material, placements.length]}
      dispose={null}
    />
  ));
}

function Guardrail({ edge }) {
  return sides.map((side) => (
    <group key={side}>
      {Array.from({ length: 37 }, (_, i) => {
        const start = -33 + i * 1.8;
        const offset = side * (edge + 1.22);
        const a = courseFrame(start, offset, true);
        const b = courseFrame(start + 1.8, offset, true);
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
        return (
          <group key={i} position={[(a.x + b.x) / 2, 0, (a.z + b.z) / 2]} rotation-y={yaw}>
            <mesh position={[0, 0.6, 0]}>
              <boxGeometry args={[length + 0.04, 0.25, 0.09]} />
              <meshStandardMaterial color="#666d69" metalness={0.7} roughness={0.52} />
            </mesh>
            {i % 2 === 0 && (
              <mesh position={[0, 0.33, side * 0.085]}>
                <boxGeometry args={[0.14, 0.74, 0.16]} />
                <meshStandardMaterial color="#48443a" roughness={0.91} />
              </mesh>
            )}
            {i % 5 === 0 && (
              <mesh position={[0, 0.7, side * -0.064]}>
                <boxGeometry args={[0.16, 0.075, 0.055]} />
                <meshStandardMaterial color="#ffc980" emissive="#f8a75b" emissiveIntensity={0.16} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  ));
}

function BendSigns({ edge }) {
  return [
    { station: -13, side: -1 },
    { station: 8, side: 1 },
  ].map(({ station, side }) => (
    <CourseAnchor key={station} station={station} offset={side * (edge + 2.1)} curved>
      <group rotation-y={Math.PI / 2}>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[0.08, 1.44, 0.09]} />
          <meshStandardMaterial color="#555e56" />
        </mesh>
        <mesh position={[0, 1.27, 0]}>
          <boxGeometry args={[0.86, 0.47, 0.07]} />
          <meshStandardMaterial color="#e5ce64" />
        </mesh>
        {[-0.115, 0.115].map((height, i) => (
          <mesh
            key={i}
            position={[0, 1.27 + height, -0.041]}
            rotation-z={(i ? -1 : 1) * side * 0.55}
          >
            <planeGeometry args={[0.36, 0.077]} />
            <meshBasicMaterial color="#202620" side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </CourseAnchor>
  ));
}

export default function AlpineRoadside({ edge, quality }) {
  const textures = useLoader(THREE.TextureLoader, [
    assetPath + 'forest-ground.webp',
    assetPath + 'gravel.webp',
  ]);
  const ground = useMemo(() => {
    const map = textures[0];
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(40, 18);
    map.anisotropy = 8;
    return map;
  }, [textures]);
  const gravel = useMemo(() => {
    const map = textures[1];
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(28, 0.85);
    map.anisotropy = 8;
    return map;
  }, [textures]);
  const slopes = useMemo(() => sides.map((side) => slopeGeometry(edge, side)), [edge]);

  return (
    <group name="Alpine roadside">
      {sides.map((side, i) => (
        <group key={side}>
          <mesh geometry={slopes[i]}>
            <meshStandardMaterial map={ground} color="#899278" roughness={0.98} />
          </mesh>
          <CourseRibbon
            from={-34}
            to={34}
            left={side === -1 ? -edge - 1.72 : edge - 0.04}
            right={side === -1 ? -edge + 0.04 : edge + 1.72}
            height={-0.063}
            curved
          >
            <meshStandardMaterial map={gravel} color="#868279" roughness={1} />
          </CourseRibbon>
        </group>
      ))}
      <Forest edge={edge} quality={quality} />
      <Guardrail edge={edge} />
      <BendSigns edge={edge} />
    </group>
  );
}
