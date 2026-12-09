import React, { useEffect, useMemo } from 'react';
import { courseFrame, courseRibbon } from './raceCourse.js';

export function CourseAnchor({ station, offset = 0, height = 0, curved, children }) {
  const frame = courseFrame(station, offset, curved);
  return (
    <group position={[frame.x, height, frame.z]} rotation-y={frame.yaw}>
      {children}
    </group>
  );
}

export function CourseRibbon({ from, to, left, right, height = 0, curved, segments, children }) {
  const geometry = useMemo(
    () => courseRibbon(from, to, left, right, height, curved, segments),
    [from, to, left, right, height, curved, segments],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}>{children}</mesh>;
}
