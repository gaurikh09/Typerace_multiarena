import React, { useMemo } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export default function OpenWheelCar({ scale = 1, wheelSpinRef }) {
  const { scene } = useLoader(GLTFLoader, '/models/open-wheel.glb');
  const { model, wheels, center, length } = useMemo(() => {
    const model = scene.clone(true);
    const bounds = new Box3().setFromObject(model);
    const center = bounds.getCenter(new Vector3());
    center.y = bounds.min.y;
    return {
      model,
      wheels: model.children.filter((node) => node.name.startsWith('wheel-')),
      center,
      length: bounds.max.z - bounds.min.z,
    };
  }, [scene]);

  useFrame(() => {
    if (wheelSpinRef) for (const wheel of wheels) wheel.rotation.x = wheelSpinRef.current;
  });
  return (
    <group rotation-y={Math.PI / 2} scale={(scale * 3.2) / length} dispose={null}>
      <primitive object={model} position={[-center.x, -center.y, -center.z]} />
    </group>
  );
}
