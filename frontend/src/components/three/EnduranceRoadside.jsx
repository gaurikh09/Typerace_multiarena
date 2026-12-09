import React, { memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { CourseAnchor, CourseRibbon } from './CourseGeometry.jsx';
import { courseFrame } from './raceCourse.js';
import { Forest } from './AlpineRoadside.jsx';

const route = 'endurance';
const sides = [-1, 1];
const riverStart = -9;
const riverEnd = 8;

function facadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#52616d';
  ctx.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * 32 + 2;
      const y = row * 32 + 4;
      const warm = (row * 17 + col * 31 + row * col * 3) % 17 === 0;
      const glass = ctx.createLinearGradient(x, y, x + 28, y + 25);
      glass.addColorStop(0, warm ? '#c8a474' : '#788d9f');
      glass.addColorStop(1, warm ? '#e7c18d' : '#293f55');
      ctx.fillStyle = glass;
      ctx.fillRect(x, y, 28, 26);
      ctx.fillStyle = '#a0acae';
      ctx.fillRect(x, y + 26, 28, 1);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function podiumTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a49c8c';
  ctx.fillRect(0, 0, 256, 64);
  for (let x = 5; x < 256; x += 32) {
    const glass = ctx.createLinearGradient(x, 12, x, 58);
    glass.addColorStop(0, '#65808a');
    glass.addColorStop(1, '#253638');
    ctx.fillStyle = glass;
    ctx.fillRect(x, 10, 25, 45);
    ctx.fillStyle = '#c6a473';
    ctx.fillRect(x + 2, 31, 21, 3);
    ctx.fillStyle = '#b5d2d6';
    ctx.fillRect(x + 12, 11, 1, 44);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function City({ edge }) {
  const facade = useMemo(facadeTexture, []);
  const podium = useMemo(podiumTexture, []);
  useEffect(
    () => () => {
      facade.dispose();
      podium.dispose();
    },
    [facade, podium],
  );
  const parts = useMemo(() => {
    const towers = [],
      bases = [],
      roofs = [];
    for (const side of sides) {
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 9; i++) {
          const station = 10 + i * 2.72 + row * 1.2;
          const offset = side * (edge + 7.5 + row * 13 + (i % 3) * 1.7);
          const point = courseFrame(station, offset, route);
          const height = 7 + ((i * 11 + row * 13 + (side > 0 ? 9 : 0)) % 26) + row * 4;
          const width = 6.5 + (i % 4);
          const depth = 5.4 + ((i * 3 + row) % 5);
          const tint = ['#cfd9dd', '#a6b8c4', '#91abc3', '#e1d6bf'][(i + row) % 4];
          bases.push({ point, y: 0.78, x: width + 1.1, h: 2, z: depth + 1, tint: '#b9bbc0' });
          towers.push({ point, y: height / 2 + 1, x: width, h: height, z: depth, tint });
          roofs.push({
            point,
            y: height + 1.18,
            x: width + 0.26,
            h: 0.35,
            z: depth + 0.26,
            tint: '#555b64',
          });
          if (i % 3 !== 1) {
            towers.push({ point, y: height + 2.18, x: width * 0.62, h: 2, z: depth * 0.61, tint });
            roofs.push({
              point,
              y: height + 3.26,
              x: width * 0.65,
              h: 0.26,
              z: depth * 0.64,
              tint: '#747f88',
            });
          }
        }
      }
    }
    return [bases, towers, roofs];
  }, [edge]);

  const meshes = useRef([]);
  useLayoutEffect(() => {
    const object = new THREE.Object3D();
    const color = new THREE.Color();
    parts.forEach((pieces, group) => {
      const mesh = meshes.current[group];
      pieces.forEach(({ point, y, x, h, z, tint }, index) => {
        object.position.set(point.x, y, point.z);
        object.rotation.y = Math.round(point.yaw / 0.12) * 0.12;
        object.scale.set(x, h, z);
        object.updateMatrix();
        mesh.setMatrixAt(index, object.matrix);
        mesh.setColorAt(index, color.set(tint));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [parts]);

  return (
    <group name="River City towers">
      {parts.map((pieces, index) => (
        <instancedMesh
          key={index}
          ref={(mesh) => {
            meshes.current[index] = mesh;
          }}
          args={[undefined, undefined, pieces.length]}
        >
          <boxGeometry />
          <meshStandardMaterial
            map={[podium, facade, null][index]}
            roughness={index === 1 ? 0.43 : 0.79}
            metalness={index === 1 ? 0.28 : 0.06}
          />
        </instancedMesh>
      ))}
    </group>
  );
}

function Bridge({ edge }) {
  return (
    <group name="River bridge">
      <CourseRibbon
        from={riverStart - 0.3}
        to={riverEnd + 0.3}
        left={-edge - 1.45}
        right={edge + 1.45}
        height={-0.35}
        curved={route}
      >
        <meshStandardMaterial color="#555d65" roughness={0.92} />
      </CourseRibbon>
      {sides.map((side) => (
        <group key={side}>
          <CourseRibbon
            from={riverStart - 0.4}
            to={riverEnd + 0.4}
            left={side * (edge + 0.26) - 0.14}
            right={side * (edge + 0.26) + 0.14}
            height={0.68}
            curved={route}
          >
            <meshStandardMaterial color="#aab9c2" metalness={0.65} roughness={0.44} />
          </CourseRibbon>
          {Array.from({ length: 19 }, (_, i) => (
            <CourseAnchor
              key={i}
              station={riverStart + (i * (riverEnd - riverStart)) / 18}
              offset={side * (edge + 0.27)}
              height={0.32}
              curved={route}
            >
              <mesh>
                <boxGeometry args={[0.108, 0.69, 0.16]} />
                <meshStandardMaterial color="#667784" metalness={0.54} />
              </mesh>
            </CourseAnchor>
          ))}
        </group>
      ))}
      {[-7.8, 6.9].map((station) => (
        <CourseAnchor key={station} station={station} curved={route}>
          {sides.map((side) => (
            <mesh key={side} position={[0, 3.25, side * (edge + 1.25)]}>
              <boxGeometry args={[0.94, 16, 1.02]} />
              <meshStandardMaterial color="#c3c9c9" roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 8, 0]}>
            <boxGeometry args={[1.2, 0.67, edge * 2 + 3.1]} />
            <meshStandardMaterial color="#a1b4bc" metalness={0.38} />
          </mesh>
        </CourseAnchor>
      ))}
    </group>
  );
}

function River({ reducedMotion }) {
  const material = useRef(null);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  useFrame(({ clock }) => {
    if (material.current && !reducedMotion && !document.hidden)
      material.current.uniforms.time.value = clock.elapsedTime;
  });
  return (
    <CourseRibbon
      from={riverStart - 0.35}
      to={riverEnd + 0.35}
      left={-75}
      right={75}
      height={-4.5}
      curved={route}
    >
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={`varying vec3 point; void main() {
        point = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`}
        fragmentShader={`uniform float time; varying vec3 point; void main() {
        float a = sin(point.x * 1.1 + point.z * .6 + time * 1.5);
        float b = sin(point.x * 2.4 - point.z * .14 + time * .9 + a * 1.1);
        float c = sin(point.x * .31 - point.z * .83 + time * .4);
        float ripples = smoothstep(.1,.95, a * .26 + b * .54 + c * .2);
        vec3 water = mix(vec3(.13,.26,.31), vec3(.39,.58,.64), ripples * .6 + c * .05);
        gl_FragColor = vec4(water,1.);
      }`}
      />
    </CourseRibbon>
  );
}

function HighwayTerrain({ edge }) {
  const source = useLoader(THREE.TextureLoader, '/models/alpine/forest-ground.webp');
  const ground = useMemo(() => {
    const map = source.clone();
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(44, 35);
    map.anisotropy = 4;
    return map;
  }, [source]);
  useEffect(() => () => ground.dispose(), [ground]);

  return (
    <>
      <CourseRibbon from={-43} to={riverStart} left={-75} right={75} height={-0.12} curved={route}>
        <meshStandardMaterial map={ground} color="#82916f" roughness={1} />
      </CourseRibbon>
      {sides.map((side) => (
        <CourseRibbon
          key={side}
          from={-34}
          to={riverStart}
          left={side * (edge + 0.87) - 0.75}
          right={side * (edge + 0.87) + 0.75}
          height={-0.025}
          curved={route}
        >
          <meshStandardMaterial color="#696963" roughness={1} />
        </CourseRibbon>
      ))}
    </>
  );
}

export default memo(function EnduranceRoadside({ edge, reducedMotion, quality }) {
  return (
    <group name="Endurance route">
      <Suspense fallback={null}>
        <HighwayTerrain edge={edge} />
        <Forest edge={edge} quality={quality} endurance />
      </Suspense>
      <CourseRibbon from={riverEnd} to={44} left={-75} right={75} height={-0.13} curved={route}>
        <meshStandardMaterial color="#434b51" roughness={1} />
      </CourseRibbon>
      {sides.map((side) => (
        <CourseRibbon
          key={side}
          from={riverEnd}
          to={34}
          left={side === 1 ? edge + 0.3 : -edge - 3}
          right={side === 1 ? edge + 3 : -edge - 0.3}
          height={0.095}
          curved={route}
        >
          <meshStandardMaterial color="#909797" roughness={0.88} />
        </CourseRibbon>
      ))}
      <River reducedMotion={reducedMotion} />
      <Bridge edge={edge} />
      <City edge={edge} />
    </group>
  );
});
