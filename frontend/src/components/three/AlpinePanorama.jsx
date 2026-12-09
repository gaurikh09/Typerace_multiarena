import { useEffect } from 'react';
import { useLoader, useThree } from '@react-three/fiber';
import { EquirectangularReflectionMapping } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export default function AlpinePanorama() {
  const texture = useLoader(HDRLoader, '/models/kloppenheim-06.hdr');
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    const { background, environment, backgroundIntensity } = scene;
    texture.mapping = EquirectangularReflectionMapping;
    scene.background = texture;
    scene.backgroundIntensity = 0.85;
    scene.environment = texture;
    return () => {
      scene.background = background;
      scene.backgroundIntensity = backgroundIntensity;
      scene.environment = environment;
    };
  }, [scene, texture]);
  return null;
}
