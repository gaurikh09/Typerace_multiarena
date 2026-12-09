import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

let cachedEnvMap = null;
function getStudioEnvMap() {
  if (cachedEnvMap) return cachedEnvMap;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Deep studio gradient with crisp overhead & horizon light bands for car paint reflections
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#0c1322');
  grad.addColorStop(0.22, '#e2f1ff');
  grad.addColorStop(0.28, '#1e293b');
  grad.addColorStop(0.48, '#0b101b');
  grad.addColorStop(0.52, '#38bdf8');
  grad.addColorStop(0.58, '#090d16');
  grad.addColorStop(1.0, '#05070b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft overhead softbox strip
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(40, 20, 176, 8);
  ctx.fillStyle = 'rgba(250,204,21,0.65)';
  ctx.fillRect(20, 62, 216, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedEnvMap = tex;
  return tex;
}

// Shared sculpted GT supercar geometries pooled across all cars on track.
const shared = (() => {
  // Lower wide muscular body profile (smooth fastback curves)
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-1.42, 0.14);
  lowerShape.lineTo(1.36, 0.13);
  lowerShape.quadraticCurveTo(1.52, 0.16, 1.48, 0.27); // nose tip
  lowerShape.bezierCurveTo(1.22, 0.42, 0.88, 0.48, 0.56, 0.5); // sloped hood
  lowerShape.lineTo(-0.55, 0.53); // beltline
  lowerShape.quadraticCurveTo(-1.18, 0.54, -1.42, 0.44); // rear haunch
  lowerShape.lineTo(-1.46, 0.24);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 1.04,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 20,
  });
  lowerGeo.translate(0, 0, -0.52);

  // Narrower sculpted teardrop glasshouse / cockpit canopy
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.92, 0.46);
  cabinShape.lineTo(0.62, 0.46);
  cabinShape.bezierCurveTo(0.38, 0.68, 0.14, 0.78, -0.18, 0.78);
  cabinShape.bezierCurveTo(-0.52, 0.78, -0.78, 0.64, -0.92, 0.46);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 18,
  });
  cabinGeo.translate(0, 0, -0.39);

  // Racing hood stripe & roof accent
  const stripeGeo = new THREE.BoxGeometry(1.15, 0.025, 0.24);
  const splitterGeo = new THREE.BoxGeometry(0.36, 0.045, 1.24);
  const diffuserGeo = new THREE.BoxGeometry(0.28, 0.14, 1.12);
  const sideSkirtGeo = new THREE.BoxGeometry(1.9, 0.07, 1.22);

  // Swan-neck GT rear wing
  const wingBladeGeo = new THREE.BoxGeometry(0.32, 0.035, 1.28);
  const wingPylonGeo = new THREE.BoxGeometry(0.14, 0.32, 0.04);
  const wingEndplateGeo = new THREE.BoxGeometry(0.38, 0.2, 0.035);

  // Wheels + brake discs + 5 spokes
  const tireGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.21, 24);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.22, 16);
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.31, 0.032, 0.23);
  const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.235, 12);
  hubGeo.rotateX(Math.PI / 2);
  const wheelWellGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.24, 20);
  wheelWellGeo.rotateX(Math.PI / 2);

  // LED light bars & dual exhaust nitro flames
  const headlightGeo = new THREE.BoxGeometry(0.08, 0.055, 0.26);
  const taillightGeo = new THREE.BoxGeometry(0.05, 0.055, 1.02);
  const exhaustTipGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.14, 12);
  exhaustTipGeo.rotateZ(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.075, 0.65, 12);
  flameGeo.rotateZ(Math.PI / 2);

  return {
    lowerGeo,
    cabinGeo,
    stripeGeo,
    splitterGeo,
    diffuserGeo,
    sideSkirtGeo,
    wingBladeGeo,
    wingPylonGeo,
    wingEndplateGeo,
    tireGeo,
    rimGeo,
    spokeGeo,
    hubGeo,
    wheelWellGeo,
    headlightGeo,
    taillightGeo,
    exhaustTipGeo,
    flameGeo,
  };
})();

const WHEEL_POSITIONS = [
  [0.92, 0.26, 0.56],
  [0.92, 0.26, -0.56],
  [-0.9, 0.26, 0.56],
  [-0.9, 0.26, -0.56],
];

export function CarChassis({
  color = '#FACC15',
  ghost = false,
  speed = 0,
  speedRef = null,
  wheelSpinRef = null,
  scale = 1,
}) {
  const wheelRefs = useRef([]);
  const boostLeftRef = useRef();
  const boostRightRef = useRef();

  const materials = useMemo(() => {
    const envMap = getStudioEnvMap();
    if (ghost) {
      return {
        paint: new THREE.MeshPhysicalMaterial({
          color: '#00D9FF',
          emissive: '#00D9FF',
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.34,
          roughness: 0.15,
          metalness: 0.25,
          envMap,
        }),
        carbon: new THREE.MeshStandardMaterial({
          color: '#8B5CF6',
          emissive: '#8B5CF6',
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.32,
          wireframe: true,
        }),
        glass: new THREE.MeshPhysicalMaterial({
          color: '#00D9FF',
          transparent: true,
          opacity: 0.26,
          roughness: 0.1,
        }),
        tire: new THREE.MeshStandardMaterial({
          color: '#00D9FF',
          transparent: true,
          opacity: 0.38,
        }),
        rim: new THREE.MeshStandardMaterial({
          color: '#E8EAF0',
          transparent: true,
          opacity: 0.45,
        }),
      };
    }

    return {
      paint: new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.72,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMap,
        envMapIntensity: 1.35,
      }),
      carbon: new THREE.MeshStandardMaterial({
        color: '#10141C',
        metalness: 0.45,
        roughness: 0.42,
        envMap,
        envMapIntensity: 0.6,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#05080F',
        metalness: 0.9,
        roughness: 0.05,
        clearcoat: 1.0,
        envMap,
        envMapIntensity: 1.6,
      }),
      tire: new THREE.MeshStandardMaterial({
        color: '#11141B',
        roughness: 0.88,
        metalness: 0.08,
      }),
      rim: new THREE.MeshStandardMaterial({
        color: '#D4DCE8',
        metalness: 0.9,
        roughness: 0.18,
        envMap,
      }),
    };
  }, [color, ghost]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  useFrame(() => {
    const spin = wheelSpinRef ? wheelSpinRef.current : 0;
    const currentSpeed = speedRef ? speedRef.current : speed;
    for (const w of wheelRefs.current) {
      if (w) w.rotation.z = -spin;
    }
    const boostScale = Math.min(2.1, Math.max(0, currentSpeed * 0.16));
    if (boostLeftRef.current) {
      boostLeftRef.current.visible = !ghost && boostScale > 0.08;
      boostLeftRef.current.scale.set(boostScale, 0.75 + boostScale * 0.25, 0.75 + boostScale * 0.25);
    }
    if (boostRightRef.current) {
      boostRightRef.current.visible = !ghost && boostScale > 0.08;
      boostRightRef.current.scale.set(
        boostScale,
        0.75 + boostScale * 0.25,
        0.75 + boostScale * 0.25,
      );
    }
  });

  return (
    <group scale={scale}>
      {/* Sculpted GT Chassis */}
      <mesh geometry={shared.lowerGeo} material={materials.paint} castShadow={!ghost} receiveShadow />

      {/* Glossy Teardrop Cockpit */}
      <mesh geometry={shared.cabinGeo} material={materials.glass} castShadow={!ghost} />

      {/* Subtle carbon center racing stripe on hood */}
      <mesh geometry={shared.stripeGeo} material={materials.carbon} position={[0.92, 0.51, 0]} />

      {/* Carbon Aero: Front splitter, side skirts, rear diffuser */}
      <mesh geometry={shared.splitterGeo} material={materials.carbon} position={[1.38, 0.11, 0]} />
      <mesh geometry={shared.sideSkirtGeo} material={materials.carbon} position={[0.02, 0.12, 0]} />
      <mesh geometry={shared.diffuserGeo} material={materials.carbon} position={[-1.4, 0.17, 0]} />

      {/* Swan-neck GT Rear Wing */}
      <group position={[-1.28, 0.55, 0]}>
        <mesh geometry={shared.wingBladeGeo} material={materials.carbon} position={[0, 0.26, 0]} rotation={[0, 0, -0.08]} />
        <mesh geometry={shared.wingPylonGeo} material={materials.carbon} position={[0.05, 0.1, 0.3]} />
        <mesh geometry={shared.wingPylonGeo} material={materials.carbon} position={[0.05, 0.1, -0.3]} />
        <mesh geometry={shared.wingEndplateGeo} material={materials.paint} position={[0, 0.24, 0.64]} />
        <mesh geometry={shared.wingEndplateGeo} material={materials.paint} position={[0, 0.24, -0.64]} />
      </group>

      {/* Aggressive LED Headlight Blades */}
      <mesh geometry={shared.headlightGeo} position={[1.47, 0.27, 0.36]} rotation={[0, 0.15, -0.1]}>
        <meshBasicMaterial color={ghost ? '#00D9FF' : '#F0F9FF'} />
      </mesh>
      <mesh geometry={shared.headlightGeo} position={[1.47, 0.27, -0.36]} rotation={[0, -0.15, -0.1]}>
        <meshBasicMaterial color={ghost ? '#00D9FF' : '#F0F9FF'} />
      </mesh>

      {/* Full-width LED Taillight Strip */}
      <mesh geometry={shared.taillightGeo} position={[-1.48, 0.37, 0]}>
        <meshBasicMaterial color={ghost ? '#8B5CF6' : '#F43F5E'} />
      </mesh>

      {/* Dual Exhaust Tips + Nitro Flame Cones */}
      <mesh geometry={shared.exhaustTipGeo} material={materials.rim} position={[-1.51, 0.18, 0.24]} />
      <mesh geometry={shared.exhaustTipGeo} material={materials.rim} position={[-1.51, 0.18, -0.24]} />

      <mesh ref={boostLeftRef} geometry={shared.flameGeo} position={[-1.76, 0.18, 0.24]} visible={false}>
        <meshBasicMaterial color="#00D9FF" transparent opacity={0.85} />
      </mesh>
      <mesh ref={boostRightRef} geometry={shared.flameGeo} position={[-1.76, 0.18, -0.24]} visible={false}>
        <meshBasicMaterial color="#FACC15" transparent opacity={0.82} />
      </mesh>

      {/* 4 Wheels with Wheel Wells & Cross Spokes */}
      {WHEEL_POSITIONS.map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh geometry={shared.wheelWellGeo} material={materials.carbon} scale={[1.05, 1.05, 0.85]} />
          <group
            ref={(el) => {
              wheelRefs.current[idx] = el;
            }}
          >
            <mesh geometry={shared.tireGeo} material={materials.tire} castShadow={!ghost} />
            <mesh geometry={shared.rimGeo} material={materials.carbon} />
            <mesh geometry={shared.spokeGeo} material={materials.rim} />
            <mesh geometry={shared.spokeGeo} material={materials.rim} rotation={[0, 0, Math.PI / 3]} />
            <mesh geometry={shared.spokeGeo} material={materials.rim} rotation={[0, 0, (2 * Math.PI) / 3]} />
            <mesh geometry={shared.hubGeo} material={materials.paint} />
          </group>
        </group>
      ))}
    </group>
  );
}

export function RacerCar(props) {
  return <CarChassis {...props} ghost={false} />;
}

export function GhostCar(props) {
  return <CarChassis {...props} ghost={true} />;
}
