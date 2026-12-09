import { PlaneGeometry } from 'three';

// Longitudinal stations remain in the race's original -26 to 26 range.
export function courseFrame(station, offset = 0, curved = false) {
  if (!curved) return { x: station, z: offset, yaw: 0, scale: 1 };

  const endurance = curved === 'endurance';
  const stretch = endurance ? 5.5 : 1.86;
  const amplitude = endurance ? 23 : 14.7;
  const frequency = endurance ? 0.084 : 0.115;
  const angle = endurance ? station * frequency : (station + 24) * frequency;
  const slope = amplitude * frequency * Math.cos(angle);
  const length = Math.hypot(stretch, slope);
  return {
    x: station * stretch - (slope / length) * offset,
    z: amplitude * Math.sin(angle) + (stretch / length) * offset,
    yaw: -Math.atan2(slope, stretch),
    scale: length,
  };
}

export function courseRibbon(from, to, left, right, height, curved, segments = 72) {
  const geometry = new PlaneGeometry(1, 1, curved ? segments : 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const vertices = geometry.attributes.position;
  for (let index = 0; index < vertices.count; index++) {
    const t = vertices.getX(index) + 0.5;
    const across = vertices.getZ(index) + 0.5;
    const frame = courseFrame(from + (to - from) * t, left + (right - left) * across, curved);
    vertices.setXYZ(index, frame.x, height, frame.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
