import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cachedModels = new WeakMap();

function prepareModel(scene) {
  if (cachedModels.has(scene)) return cachedModels.get(scene);
  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene);
  const center = bounds.getCenter(new Vector3());
  const scale = 3.2 / (bounds.max.x - bounds.min.x);
  const groups = new Map();
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const material = mesh.material;
    const wheel = mesh.name.match(
      /^((?:Front|Rear)_(?:Left|Right))_(?:Tire|Rim|Spoke|Hub|Sidewall|Brake_Disc|Brake_Hat)/,
    )?.[1];
    const key = (wheel || 'body') + material.uuid;
    if (!groups.has(key)) groups.set(key, { material, wheel, geometry: [] });
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    geometry.applyMatrix4(mesh.matrixWorld);
    groups.get(key).geometry.push(geometry);
  });
  const meshes = Array.from(groups.values(), ({ material, wheel, geometry: parts }) => {
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    geometry.translate(-center.x, -bounds.min.y, -center.z);
    geometry.scale(scale, scale, scale);
    return { geometry, material, wheel };
  });
  const offsets = new Map();
  for (const part of meshes) {
    if (!part.wheel) continue;
    part.geometry.computeBoundingBox();
    if (!offsets.has(part.wheel)) offsets.set(part.wheel, new Box3());
    offsets.get(part.wheel).union(part.geometry.boundingBox);
  }
  const pivots = [...offsets].map(([wheel, box]) => ({
    wheel,
    position: box.getCenter(new Vector3()),
  }));
  for (const { wheel, position } of pivots) {
    for (const part of meshes) {
      if (part.wheel === wheel) part.geometry.translate(-position.x, -position.y, -position.z);
    }
  }
  const model = { meshes, pivots };
  cachedModels.set(scene, model);
  return model;
}

export default function SpectralCar({ color = '#FACC15', ghost = false, scale = 1, wheelSpinRef }) {
  const { scene } = useLoader(GLTFLoader, '/models/spectral-gt.glb');
  const { meshes: parts, pivots } = useMemo(() => prepareModel(scene), [scene]);
  const materials = useMemo(
    () =>
      parts.map(({ material }) => {
        const copy = material.clone();
        if (ghost) {
          copy.color.set('#56c9ff');
          copy.emissive?.set('#1269a2');
          copy.emissiveIntensity = 0.5;
          copy.transparent = true;
          copy.opacity = 0.4;
          copy.depthWrite = false;
        } else if (material.name.includes('Clearcoat')) {
          copy.color.set(color);
          copy.metalness = 0.34;
          copy.roughness = 0.24;
        }
        return copy;
      }),
    [parts, color, ghost],
  );

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);
  const wheels = useRef({});
  useFrame(() => {
    if (!wheelSpinRef) return;
    for (const wheel of Object.values(wheels.current)) {
      if (wheel) wheel.rotation.z = -wheelSpinRef.current;
    }
  });
  function draw(part, index) {
    return <mesh key={part.material.uuid} geometry={part.geometry} material={materials[index]} />;
  }
  return (
    <group scale={scale} dispose={null}>
      {parts.map((part, index) => !part.wheel && draw(part, index))}
      {pivots.map(({ wheel, position }) => (
        <group
          key={wheel}
          position={position}
          ref={(node) => {
            wheels.current[wheel] = node;
          }}
        >
          {parts.map((part, index) => part.wheel === wheel && draw(part, index))}
        </group>
      ))}
    </group>
  );
}
