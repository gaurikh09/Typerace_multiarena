import React, { Component, memo, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RacerCar, GhostCar } from './CarModel.jsx';
import SpectralCar from './SpectralCar.jsx';
import OpenWheelCar from './OpenWheelCar.jsx';
import AlpinePanorama from './AlpinePanorama.jsx';
import AlpineRoadside from './AlpineRoadside.jsx';
import EnduranceRoadside from './EnduranceRoadside.jsx';
import { OPPONENT_COLORS } from '../../utils/ranks.js';
import { hasWebGLSupport, prefersReducedMotion } from '../../utils/webgl.js';

import { CourseAnchor, CourseRibbon } from './CourseGeometry.jsx';
import { courseFrame } from './raceCourse.js';
import { carPosition } from '../../utils/carMotion.js';

const TRACK_START_X = -26;
const TRACK_END_X = 26;
const TRACK_SPAN = TRACK_END_X - TRACK_START_X;
const LANE_SPACING = 2.15;

class TrackErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function createCheckeredTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#E8EAF0' : '#080B10';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  return tex;
}

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1B212E';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 5);
  return tex;
}

function CityHorizon() {
  const windows = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#14192d';
    ctx.fillRect(0, 0, 64, 128);
    for (let row = 0; row < 15; row++) {
      for (let col = 0; col < 5; col++) {
        const light = (row * 7 + col * 11 + row * col) % 9;
        ctx.fillStyle = light < 2 ? '#ffaf76' : light < 5 ? '#5679ad' : '#1a243d';
        ctx.fillRect(5 + col * 12, 4 + row * 8, 5, 3);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => windows.dispose(), [windows]);

  return (
    <group>
      <mesh>
        <sphereGeometry args={[118, 32, 16]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          vertexShader={`varying vec3 direction;
          void main() {
            direction = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`}
          fragmentShader={`varying vec3 direction;
          void main() {
            vec3 view = normalize(direction);
            float height = smoothstep(0.015, .42, view.y);
            float sunset = pow(max(0.0, dot(view, normalize(vec3(1., .045, -.15)))), 9.0);
            vec3 night = vec3(.032,.038,.097);
            vec3 horizon = mix(vec3(.21,.18,.37), vec3(.88,.38,.26), sunset);
            vec3 color = mix(horizon, night, height);
            float sun = smoothstep(.9989,.9994,dot(view, normalize(vec3(1., .085, -.18))));
            gl_FragColor = vec4(mix(color, vec3(1.,.61,.34),sun),1.);
          }`}
        />
      </mesh>
      {Array.from({ length: 42 }, (_, i) => {
        const row = Math.floor(i / 14);
        const col = i % 14;
        const height = 3.4 + ((i * 29) % 79) / 9;
        const x = row === 2 ? 53 + (col % 3) * 5 : -46 + col * 7;
        const z = row === 2 ? -46 + col * 7 : (row === 0 ? -1 : 1) * (19 + (i % 4) * 3.5);
        return (
          <mesh key={i} position={[x, height / 2 - 0.1, z]}>
            <boxGeometry args={[2.3 + (i % 4), height, 2.6 + (i % 3)]} />
            <meshBasicMaterial map={windows} color={i % 2 ? '#8799b6' : '#c8b1d5'} fog={false} />
          </mesh>
        );
      })}
    </group>
  );
}

function createLabelTexture(text, badgeColor, isYou, isGhost) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isYou ? 'rgba(18, 15, 4, 0.94)' : 'rgba(8, 12, 20, 0.9)';
  ctx.strokeStyle = isYou ? '#FACC15' : isGhost ? '#00D9FF' : badgeColor;
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.roundRect(6, 6, 244, 44, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 23px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isYou ? '#FACC15' : isGhost ? '#00D9FF' : '#E8EAF0';
  const label = isYou ? `${text} · YOU` : isGhost ? 'GHOST' : text;
  ctx.fillText(label.slice(0, 16), 128, 29);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function CarSpriteLabel({ username, color, isYou, isGhost }) {
  const texture = useMemo(
    () => createLabelTexture(username || 'Racer', color, isYou, isGhost),
    [username, color, isYou, isGhost],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[0, 1.32, 0]} scale={[1.55, 0.34, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

const TrackEnvironment = memo(function TrackEnvironment({
  laneCount,
  yourLaneIndex,
  quality,
  alpine,
  endurance,
  reducedMotion,
}) {
  const route = endurance ? 'endurance' : alpine;
  const halfWidth = Math.max(4.0, (laneCount * LANE_SPACING) / 2 + 1.1);
  const checkerTex = useMemo(() => createCheckeredTexture(), []);
  const asphaltTex = useMemo(() => createAsphaltTexture(), []);

  const curbSegments = useMemo(() => Array.from({ length: 30 }, (_, i) => i), []);
  const dashSegments = useMemo(() => Array.from({ length: 18 }, (_, i) => i), []);
  const lightTowers = [-20, -6, 8, 22];

  useEffect(() => {
    return () => {
      checkerTex.dispose();
      asphaltTex.dispose();
    };
  }, [checkerTex, asphaltTex]);

  return (
    <group>
      {alpine ? (
        <>
          <Suspense fallback={<CityHorizon />}>
            <AlpinePanorama />
          </Suspense>
          <Suspense fallback={null}>
            {endurance ? (
              <EnduranceRoadside edge={halfWidth} reducedMotion={reducedMotion} quality={quality} />
            ) : (
              <AlpineRoadside edge={halfWidth} quality={quality} />
            )}
          </Suspense>
        </>
      ) : (
        <CityHorizon />
      )}
      {/* Stadium turf/infield */}
      {!endurance && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, alpine ? -0.14 : -0.06, 0]}>
          <planeGeometry args={[alpine ? 215 : 130, alpine ? 135 : 70]} />
          <meshStandardMaterial color={alpine ? '#4a5140' : '#101622'} roughness={0.95} />
        </mesh>
      )}

      <CourseRibbon from={-33} to={33} left={-halfWidth} right={halfWidth} curved={route}>
        <meshStandardMaterial map={asphaltTex} roughness={0.72} metalness={0.18} />
      </CourseRibbon>

      {yourLaneIndex >= 0 && !endurance && (
        <CourseRibbon
          from={-28}
          to={28}
          left={(yourLaneIndex - (laneCount - 1) / 2 - 0.43) * LANE_SPACING}
          right={(yourLaneIndex - (laneCount - 1) / 2 + 0.43) * LANE_SPACING}
          height={0.008}
          curved={route}
        >
          <meshBasicMaterial color="#FACC15" transparent opacity={0.16} />
        </CourseRibbon>
      )}

      {Array.from({ length: endurance ? 1 : Math.max(0, laneCount - 1) }, (_, laneIdx) => {
        const z = endurance ? -1.15 : (laneIdx + 0.5 - (laneCount - 1) / 2) * LANE_SPACING;
        return (
          <group key={laneIdx}>
            {dashSegments.map((d) => {
              const start = TRACK_START_X + d * 3 + 0.4;
              return (
                <CourseRibbon
                  key={d}
                  from={start}
                  to={start + 1.53}
                  left={z - 0.045}
                  right={z + 0.045}
                  height={0.012}
                  curved={route}
                  segments={4}
                >
                  <meshBasicMaterial
                    color={endurance ? '#e8e4d7' : '#94A3B8'}
                    transparent
                    opacity={endurance ? 0.75 : 0.65}
                  />
                </CourseRibbon>
              );
            })}
          </group>
        );
      })}

      {[-halfWidth, halfWidth].map((edgeZ, side) => (
        <group key={side}>
          {endurance ? (
            <CourseRibbon
              from={-33}
              to={33}
              left={edgeZ - 0.12}
              right={edgeZ + 0.12}
              height={0.028}
              curved={route}
            >
              <meshStandardMaterial color="#e1e3db" roughness={0.8} />
            </CourseRibbon>
          ) : (
            curbSegments.map((s) => {
              const start = TRACK_START_X - 3 + s * 2.05;
              return (
                <CourseRibbon
                  key={s}
                  from={start}
                  to={start + 2.05}
                  left={edgeZ - 0.26}
                  right={edgeZ + 0.26}
                  height={0.042}
                  curved={route}
                  segments={5}
                >
                  <meshStandardMaterial
                    color={s % 2 === 0 ? '#F43F5E' : '#E8EAF0'}
                    roughness={0.45}
                  />
                </CourseRibbon>
              );
            })
          )}
          {!alpine && (
            <>
              <mesh position={[0, 0.36, edgeZ + (side === 0 ? -0.58 : 0.58)]}>
                <boxGeometry args={[TRACK_SPAN + 14, 0.68, 0.24]} />
                <meshStandardMaterial color="#1F2736" metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.64, edgeZ + (side === 0 ? -0.45 : 0.45)]}>
                <boxGeometry args={[TRACK_SPAN + 14, 0.08, 0.05]} />
                <meshBasicMaterial color={side === 0 ? '#00D9FF' : '#FACC15'} />
              </mesh>
            </>
          )}
        </group>
      ))}

      <CourseRibbon
        from={TRACK_START_X - 0.15}
        to={TRACK_START_X + 0.15}
        left={-halfWidth}
        right={halfWidth}
        height={0.014}
        curved={route}
        segments={4}
      >
        <meshBasicMaterial color="#E8EAF0" />
      </CourseRibbon>

      {/* Checkered Finish Line & Illuminated Gantry */}
      <CourseRibbon
        from={TRACK_END_X - 0.75}
        to={TRACK_END_X + 0.75}
        left={-halfWidth}
        right={halfWidth}
        height={0.016}
        curved={route}
        segments={6}
      >
        <meshBasicMaterial map={checkerTex} />
      </CourseRibbon>

      <CourseAnchor station={TRACK_END_X} curved={route}>
        <mesh position={[0, 2.2, -halfWidth - 0.35]}>
          <boxGeometry args={[0.45, 4.4, 0.45]} />
          <meshStandardMaterial color="#252D3D" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 2.2, halfWidth + 0.35]}>
          <boxGeometry args={[0.45, 4.4, 0.45]} />
          <meshStandardMaterial color="#252D3D" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 4.25, 0]}>
          <boxGeometry args={[0.72, 0.7, halfWidth * 2 + 1.1]} />
          <meshStandardMaterial color="#151B27" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[-0.37, 4.25, 0]}>
          <boxGeometry args={[0.05, 0.28, halfWidth * 1.7]} />
          <meshBasicMaterial color="#FACC15" />
        </mesh>
      </CourseAnchor>

      {/* Stadium Floodlights & Illuminated Trackside Banners */}
      {quality !== 'low' &&
        lightTowers.map((x, idx) => (
          <CourseAnchor key={idx} station={x} offset={-halfWidth - 2.1} curved={route}>
            <mesh position={[0, 3.0, 0]}>
              <boxGeometry args={[0.26, 6.0, 0.26]} />
              <meshStandardMaterial color="#1E2738" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[0, 5.8, 0.24]}>
              <boxGeometry args={[2.1, 0.4, 0.18]} />
              <meshBasicMaterial color="#E0F7FF" />
            </mesh>
            <mesh position={[4.5, 1.3, 0.45]}>
              <boxGeometry args={[5.2, 1.4, 0.16]} />
              <meshStandardMaterial color="#151B27" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[4.5, 1.3, 0.55]}>
              <planeGeometry args={[4.9, 1.1]} />
              <meshBasicMaterial
                color={idx % 2 === 0 ? '#00D9FF' : '#FACC15'}
                transparent
                opacity={0.32}
              />
            </mesh>
          </CourseAnchor>
        ))}
    </group>
  );
});

function AnimatedCarNode({
  lane,
  laneIndex,
  laneCount,
  isYou,
  color,
  length,
  animRef,
  reducedMotion,
  showLabels,
  curved,
  carModel,
  localMotion,
}) {
  const groupRef = useRef();
  const speedRef = useRef(0);
  const wheelSpinRef = useRef(0);
  const laneRef = useRef(lane);
  laneRef.current = lane;
  const z = (laneIndex - (laneCount - 1) / 2) * LANE_SPACING;

  useFrame((_, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!groupRef.current) return;

    const currentLane = laneRef.current;
    const useLocalMotion = localMotion && !currentLane.done;
    const position = useLocalMotion
      ? reducedMotion
        ? localMotion.current.position
        : carPosition(localMotion.current, performance.now())
      : currentLane.pos || 0;
    const progress = Math.max(0, Math.min(1, position / Math.max(1, length)));
    const finishLimit = useLocalMotion ? 1 - 0.12 / Math.max(1, length) : 0.985;
    const cappedProgress =
      currentLane.done && !currentLane.dnf ? 1 : Math.min(finishLimit, progress);
    const targetX = TRACK_START_X + cappedProgress * TRACK_SPAN;

    const state = animRef.current[currentLane.userId] || { x: targetX, v: 0 };
    const prevX = state.x;

    if (reducedMotion) {
      state.x = targetX;
      state.v = 0;
    } else {
      const smooth = 1 - Math.exp(-8.5 * delta);
      state.x = useLocalMotion ? targetX : THREE.MathUtils.lerp(state.x, targetX, smooth);
      const dt = Math.max(delta, 0.001);
      state.v = THREE.MathUtils.lerp(state.v, Math.max(0, (state.x - prevX) / dt), 0.25);
    }

    animRef.current[currentLane.userId] = state;
    const frame = courseFrame(state.x, z, curved);
    groupRef.current.position.set(frame.x, 0.04, frame.z);
    groupRef.current.rotation.y = frame.yaw;
    wheelSpinRef.current += ((state.x - prevX) * frame.scale) / 0.26;
    speedRef.current = state.v;
  });

  return (
    <group ref={groupRef} position={[TRACK_START_X, 0.04, z]}>
      {lane.ghost ? (
        <Suspense fallback={<GhostCar wheelSpinRef={wheelSpinRef} scale={0.96} />}>
          <SpectralCar ghost scale={0.96} wheelSpinRef={wheelSpinRef} />
        </Suspense>
      ) : (
        <Suspense
          fallback={
            <RacerCar color={color} speedRef={speedRef} wheelSpinRef={wheelSpinRef} scale={1.0} />
          }
        >
          {isYou && carModel === 'open-wheel' ? (
            <OpenWheelCar wheelSpinRef={wheelSpinRef} />
          ) : (
            <SpectralCar color={color} wheelSpinRef={wheelSpinRef} />
          )}
        </Suspense>
      )}

      {isYou && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[1.05, 1.32, 28]} />
          <meshBasicMaterial color={color} transparent opacity={0.62} />
        </mesh>
      )}

      {showLabels && (
        <CarSpriteLabel
          username={lane.username}
          color={color}
          isYou={isYou}
          isGhost={!!lane.ghost}
        />
      )}
    </group>
  );
}

function TrackSceneContent({
  lanes,
  self,
  length,
  carColor,
  quality,
  reducedMotion,
  phase,
  carModel,
  cameraView,
  alpine,
  endurance,
  localMotion,
}) {
  const route = endurance ? 'endurance' : alpine;
  const animRef = useRef({});
  const yourIndex = lanes.findIndex((p) => p.userId === self);

  useFrame((state, delta) => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const focusLane = lanes[yourIndex >= 0 ? yourIndex : 0];
    const focusState = focusLane ? animRef.current[focusLane.userId] : null;
    const focusX = focusState ? focusState.x : TRACK_START_X;
    const laneZ = (Math.max(0, yourIndex) - (lanes.length - 1) / 2) * LANE_SPACING;
    const wide = cameraView === 'wide';
    const cinematic = (phase === 'COUNTDOWN' || phase === 'FINISHED') && !reducedMotion && !wide;
    const sweep = state.clock.elapsedTime * 0.32;
    const chaseDistance = state.size.width < 650 ? 7.1 : 5.6;
    const scale = courseFrame(focusX, 0, route).scale;
    const cameraStation = wide
      ? focusX - 8 / scale
      : cinematic
        ? focusX + (Math.cos(sweep) * 5.5) / scale
        : focusX - chaseDistance / scale;
    const cameraOffset = wide
      ? 10 + lanes.length * 0.5
      : cinematic
        ? laneZ + Math.sin(sweep) * 4.4 + 5
        : laneZ + 0.64;
    const position = courseFrame(cameraStation, cameraOffset, route);
    const look = courseFrame(
      wide ? focusX + 2 : cinematic ? focusX : focusX + 4.8,
      wide ? 0 : laneZ,
      route,
    );
    const height = wide ? 8.4 : cinematic ? 2.1 : 2.55;
    const blend = reducedMotion ? 1 : 1 - Math.exp(-5 * delta);
    const camera = state.camera;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, position.x, blend);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, height, blend);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, position.z, blend);
    camera.lookAt(look.x, cinematic ? 0.75 : 0.66, look.z);
  });

  return (
    <>
      {!alpine && <color attach="background" args={['#080C16']} />}
      <fog
        attach="fog"
        args={[alpine ? '#718491' : '#080C16', endurance ? 65 : 42, endurance ? 218 : 90]}
      />

      <hemisphereLight args={['#E0F2FE', '#1E293B', 1.45]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[10, 18, 12]} intensity={2.7} />
      <pointLight position={[-15, 6, -8]} intensity={16} color="#00D9FF" distance={40} />
      <pointLight position={[18, 6, -8]} intensity={16} color="#FACC15" distance={40} />

      <TrackEnvironment
        laneCount={lanes.length}
        yourLaneIndex={yourIndex}
        quality={quality}
        alpine={alpine}
        endurance={endurance}
        reducedMotion={reducedMotion}
      />

      {lanes.map((lane, idx) => {
        const isYou = lane.userId === self;
        const color = lane.ghost
          ? '#00D9FF'
          : isYou
            ? carColor
            : OPPONENT_COLORS[idx % OPPONENT_COLORS.length];
        return (
          <AnimatedCarNode
            key={lane.userId}
            carModel={carModel}
            lane={lane}
            laneIndex={idx}
            laneCount={lanes.length}
            isYou={isYou}
            color={color}
            length={length}
            animRef={animRef}
            reducedMotion={reducedMotion}
            showLabels={lanes.length <= 8}
            curved={route}
            localMotion={isYou ? localMotion : null}
          />
        );
      })}
    </>
  );
}

export default function RaceTrack3D({
  lanes = [],
  self,
  length = 1,
  carColor = '#FACC15',
  quality = 'high',
  reducedMotion = false,
  fallback,
  phase,
  carModel,
  cameraView,
  alpine,
  endurance,
  localMotion,
}) {
  const [webgl] = useState(() => hasWebGLSupport());
  const rm = prefersReducedMotion(reducedMotion);

  if (!webgl || quality === 'low') {
    return fallback;
  }

  return (
    <div className="race-canvas-wrap">
      <TrackErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <Canvas
            dpr={quality === 'high' ? [1, 1.5] : 1}
            camera={{ position: [-32, 2.55, 0.64], fov: 45 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <TrackSceneContent
              lanes={lanes}
              self={self}
              length={length}
              carColor={carColor}
              carModel={carModel}
              quality={quality}
              reducedMotion={rm}
              phase={phase}
              cameraView={cameraView}
              alpine={alpine}
              endurance={endurance}
              localMotion={localMotion}
            />
          </Canvas>
        </Suspense>
      </TrackErrorBoundary>
    </div>
  );
}
