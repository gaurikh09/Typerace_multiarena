import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RacerCar, GhostCar } from './CarModel.jsx';
import SpectralCar from './SpectralCar.jsx';
import OpenWheelCar from './OpenWheelCar.jsx';
import { hasWebGLSupport, prefersReducedMotion } from '../../utils/webgl.js';

class WebGLErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function createFloorGridTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let i = 64; i < 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function ShowroomRig({ carModel, carColor = '#FACC15', showGhost = false, reducedMotion = false }) {
  const groupRef = useRef();
  const ringRef = useRef();
  const pointer = useRef({ x: 0, y: 0 });
  const floorTex = useMemo(() => createFloorGridTexture(), []);

  useEffect(() => () => floorTex.dispose(), [floorTex]);

  useEffect(() => {
    const onMove = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame((state, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!groupRef.current) return;
    if (!reducedMotion) {
      groupRef.current.rotation.y += delta * 0.22;
      const targetCamX = 4.25 + pointer.current.x * 0.45;
      const targetCamY = 1.48 - pointer.current.y * 0.22;
      state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetCamX, 0.05);
      state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetCamY, 0.05);
      state.camera.lookAt(0, 0.36, 0);
    }
    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z -= delta * 0.16;
    }
  });

  const pillars = [
    [-4.5, -4.5, '#00D9FF'],
    [-1.8, -5.2, '#FACC15'],
    [1.8, -5.2, '#00D9FF'],
    [4.5, -4.5, '#FACC15'],
  ];

  return (
    <>
      <color attach="background" args={['#080B12']} />
      <fog attach="fog" args={['#080B12', 11, 24]} />

      <hemisphereLight args={['#E0F2FE', '#111827', 1.35]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[5, 8, 5]} intensity={2.7} color="#ffffff" />
      <directionalLight position={[-5, 4, -4]} intensity={1.4} color="#00D9FF" />
      <pointLight position={[2.5, 2.0, -3.5]} intensity={14} color="#FACC15" distance={16} />

      {/* Overhead studio softbox */}
      <mesh position={[0, 3.6, 0]}>
        <boxGeometry args={[4.8, 0.06, 0.5]} />
        <meshBasicMaterial color="#F0F9FF" />
      </mesh>

      {/* Architectural garage light pillars */}
      {pillars.map(([px, pz, col], idx) => (
        <group key={idx} position={[px, 2.2, pz]}>
          <mesh>
            <boxGeometry args={[0.26, 4.8, 0.26]} />
            <meshStandardMaterial color="#121722" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.14]}>
            <boxGeometry args={[0.06, 4.2, 0.03]} />
            <meshBasicMaterial color={col} />
          </mesh>
        </group>
      ))}

      {/* Grid-textured showroom floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial map={floorTex} metalness={0.45} roughness={0.48} />
      </mesh>

      {/* Illuminated turntable plinth */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[2.35, 2.52, 0.06, 48]} />
          <meshStandardMaterial color="#161C28" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.056, 0]}>
          <ringGeometry args={[2.24, 2.33, 64]} />
          <meshBasicMaterial color={carColor} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.054, 0]}>
          <ringGeometry args={[1.68, 1.72, 64]} />
          <meshBasicMaterial color="#00D9FF" transparent opacity={0.5} />
        </mesh>
      </group>

      {/* Soft ground shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.052, 0]}>
        <circleGeometry args={[1.55, 32]} />
        <meshBasicMaterial color="#04060A" transparent opacity={0.6} />
      </mesh>

      {/* Turntable Car(s) — properly framed inside viewport */}
      <group ref={groupRef} position={[0, 0.06, 0]} rotation={[0, -0.55, 0]}>
        <group position={[0, 0, showGhost ? -0.45 : 0]}>
          <Suspense
            fallback={<RacerCar color={carColor} scale={0.96} speed={reducedMotion ? 0 : 0.9} />}
          >
            {carModel === 'open-wheel' ? (
              <OpenWheelCar scale={0.96} />
            ) : (
              <SpectralCar color={carColor} scale={0.96} />
            )}
          </Suspense>
        </group>
        {showGhost && (
          <group position={[-0.25, 0, 1.0]}>
            <Suspense fallback={<GhostCar scale={0.92} />}>
              <SpectralCar ghost scale={0.92} />
            </Suspense>
          </group>
        )}
      </group>
    </>
  );
}

function GarageFallback({ carColor = '#FACC15', label = 'SHOWROOM // GT-01' }) {
  return (
    <div className="garage-fallback" role="img" aria-label="Motorsport garage showcase">
      <div className="garage-grid-bg" />
      <div className="garage-turntable">
        <svg viewBox="0 0 360 140" className="garage-fallback-svg" aria-hidden="true">
          <ellipse
            cx="180"
            cy="116"
            rx="145"
            ry="16"
            fill="rgba(250,204,21,0.12)"
            stroke={carColor}
            strokeWidth="1.5"
          />
          <path
            d="M42 86 C45 72, 62 66, 94 63 L134 38 C148 30, 174 28, 212 31 L252 58 L302 65 C318 68, 326 78, 324 90 L316 98 L46 98 Z"
            fill={carColor}
          />
          <path d="M138 42 L208 42 L238 62 L120 62 Z" fill="#080B10" opacity="0.88" />
          <path d="M40 58 L66 58 L60 72 L46 72 Z" fill="#1A1D24" />
          <rect x="306" y="72" width="14" height="5" rx="2" fill="#E0F7FF" />
          <rect x="42" y="75" width="12" height="5" rx="2" fill="#F43F5E" />
          <circle cx="102" cy="98" r="20" fill="#11151C" stroke="#4B5563" strokeWidth="4" />
          <circle cx="102" cy="98" r="8" fill="#9CA3AF" />
          <circle cx="264" cy="98" r="20" fill="#11151C" stroke="#4B5563" strokeWidth="4" />
          <circle cx="264" cy="98" r="8" fill="#9CA3AF" />
        </svg>
        <span className="garage-fallback-tag">{label}</span>
      </div>
    </div>
  );
}

export default function GarageScene({
  carColor = '#FACC15',
  showGhost = false,
  quality = 'high',
  reducedMotion = false,
  carModel,
  className = '',
  label = 'SHOWROOM // GT-01',
}) {
  const [webgl] = useState(() => hasWebGLSupport());
  const rm = prefersReducedMotion(reducedMotion);

  if (!webgl || quality === 'low') {
    return (
      <div className={'garage-stage ' + className}>
        <GarageFallback carColor={carColor} label={label} />
      </div>
    );
  }

  return (
    <div className={'garage-stage ' + className}>
      <WebGLErrorBoundary fallback={<GarageFallback carColor={carColor} label={label} />}>
        <Suspense fallback={<GarageFallback carColor={carColor} label={label} />}>
          <Canvas
            dpr={quality === 'high' ? [1, 1.75] : [1, 1.25]}
            camera={{ position: [4.25, 1.48, 4.35], fov: 35 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <ShowroomRig
              carModel={carModel}
              carColor={carColor}
              showGhost={showGhost}
              reducedMotion={rm}
            />
          </Canvas>
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}
