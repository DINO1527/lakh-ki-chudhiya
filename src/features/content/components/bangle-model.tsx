"use client";
import { useEffect, useMemo } from "react";
import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  TubeGeometry,
  Vector3,
} from "three";
import { LACORA_BANGLE_PALETTE } from "./bangle-palette";
const OUTER_RADIUS = 0.82;
const OUTER_RING_PROFILE = { radial: 0.06, vertical: 0.046 };
const SPACER_RING_PROFILE = { radial: 0.055, vertical: 0.045 };
const CENTRE_RING_PROFILE = { radial: 0.085, vertical: 0.058 };
const BRAID_PROFILE = {
  weaveDepth: 0.005,
  strandDepth: 0.009,
  strandWidth: 0.0145,
  surfaceLift: 0.0015,
  majorRadius: OUTER_RADIUS - CENTRE_RING_PROFILE.radial - 0.012,
};
const BRAID_DIRECTIONS = 16;
const BRAID_WRAPS = 10;
const BRAID_HANDS = [-1, 1] as const;
const BRAID_COLORS = [
  LACORA_BANGLE_PALETTE.ruby,
  LACORA_BANGLE_PALETTE.burgundy,
  LACORA_BANGLE_PALETTE.burgundyDeep,
] as const;
const MODEL_SEGMENTS = 256;

type RingProfile = { radial: number; vertical: number };

function makeRoundedBandGeometry(majorRadius: number, profile: RingProfile) {
  const ringSegments = 192;
  const crossSegments = 24;
  const rowSize = crossSegments;
  const positions = new Float32Array(ringSegments * rowSize * 3);
  const indices: number[] = [];

  for (let ringIndex = 0; ringIndex < ringSegments; ringIndex += 1) {
    const aroundRing = (ringIndex / ringSegments) * Math.PI * 2;
    const cosRing = Math.cos(aroundRing);
    const sinRing = Math.sin(aroundRing);

    for (let crossIndex = 0; crossIndex < crossSegments; crossIndex += 1) {
      const aroundProfile = (crossIndex / crossSegments) * Math.PI * 2;
      const radial = majorRadius + profile.radial * Math.cos(aroundProfile);
      const vertex = (ringIndex * rowSize + crossIndex) * 3;
      positions[vertex] = radial * cosRing;
      positions[vertex + 1] = profile.vertical * Math.sin(aroundProfile);
      positions[vertex + 2] = radial * sinRing;
    }
  }

  for (let ringIndex = 0; ringIndex < ringSegments; ringIndex += 1) {
    const nextRing = (ringIndex + 1) % ringSegments;
    for (let crossIndex = 0; crossIndex < crossSegments; crossIndex += 1) {
      const a = ringIndex * rowSize + crossIndex;
      const nextCross = (crossIndex + 1) % crossSegments;
      const b = nextRing * rowSize + crossIndex;
      const c = nextRing * rowSize + nextCross;
      const d = ringIndex * rowSize + nextCross;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function makeOuterOrnament(majorRadius: number, profile: RingProfile, phase: number) {
  const points = Array.from({ length: MODEL_SEGMENTS }, (_, index) => {
    const aroundRing = (index / MODEL_SEGMENTS) * Math.PI * 2;
    const diagonal = 8 * aroundRing + phase;
    const profileAngle = (Math.PI / 2) * Math.sin(diagonal);
    const radial = majorRadius + profile.radial * Math.cos(profileAngle) + 0.0012;

    return new Vector3(
      radial * Math.cos(aroundRing),
      profile.vertical * Math.sin(profileAngle),
      radial * Math.sin(aroundRing),
    );
  });
  const curve = new CatmullRomCurve3(points, true, "centripetal");
  return new TubeGeometry(curve, MODEL_SEGMENTS, 0.0022, 5, true);
}

function braidPoint(theta: number, handedness: 1 | -1, phase: number) {
  const angle = handedness * BRAID_WRAPS * theta + phase;
  const profileCosine = Math.cos(angle);
  const profileSine = Math.sin(angle);
  const radius = BRAID_PROFILE.majorRadius + CENTRE_RING_PROFILE.radial * profileCosine;
  const vertical = CENTRE_RING_PROFILE.vertical * profileSine;
  const surfaceNormal = new Vector3(
    (profileCosine / CENTRE_RING_PROFILE.radial) * Math.cos(theta),
    profileSine / CENTRE_RING_PROFILE.vertical,
    (profileCosine / CENTRE_RING_PROFILE.radial) * Math.sin(theta),
  ).normalize();
  const weaveOffset = handedness * BRAID_PROFILE.weaveDepth * Math.tanh(5 * profileCosine);
  const center = new Vector3(
    radius * Math.cos(theta),
    vertical,
    radius * Math.sin(theta),
  ).addScaledVector(surfaceNormal, BRAID_PROFILE.surfaceLift + weaveOffset);

  return {
    center,
    normal: surfaceNormal,
    angle,
  };
}

function braidFrame(theta: number, handedness: 1 | -1, phase: number) {
  const current = braidPoint(theta, handedness, phase);
  const epsilon = 0.0001;
  const before = braidPoint(theta - epsilon, handedness, phase).center;
  const after = braidPoint(theta + epsilon, handedness, phase).center;
  const tangent = after.sub(before).normalize();
  const lateral = tangent.clone().cross(current.normal).normalize();

  return { ...current, lateral };
}

function makeOuterBraidStrandGeometry(handedness: 1 | -1, phase: number) {
  const crossSegments = 10;
  const positions = new Float32Array(MODEL_SEGMENTS * crossSegments * 3);
  const indices: number[] = [];

  for (let ringIndex = 0; ringIndex < MODEL_SEGMENTS; ringIndex += 1) {
    const theta = (ringIndex / MODEL_SEGMENTS) * Math.PI * 2;
    const frame = braidFrame(theta, handedness, phase);

    for (let crossIndex = 0; crossIndex < crossSegments; crossIndex += 1) {
      const aroundStrand = (crossIndex / crossSegments) * Math.PI * 2;
      const position = frame.center
        .clone()
        .addScaledVector(frame.normal, BRAID_PROFILE.strandDepth * Math.cos(aroundStrand))
        .addScaledVector(frame.lateral, BRAID_PROFILE.strandWidth * Math.sin(aroundStrand));
      const vertex = (ringIndex * crossSegments + crossIndex) * 3;
      positions[vertex] = position.x;
      positions[vertex + 1] = position.y;
      positions[vertex + 2] = position.z;
    }
  }

  for (let ringIndex = 0; ringIndex < MODEL_SEGMENTS; ringIndex += 1) {
    const nextRing = (ringIndex + 1) % MODEL_SEGMENTS;
    for (let crossIndex = 0; crossIndex < crossSegments; crossIndex += 1) {
      const nextCross = (crossIndex + 1) % crossSegments;
      const a = ringIndex * crossSegments + crossIndex;
      const b = nextRing * crossSegments + crossIndex;
      const c = nextRing * crossSegments + nextCross;
      const d = ringIndex * crossSegments + nextCross;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function makeBraidAccent(handedness: 1 | -1, phase: number, surfaceAngle: number) {
  const points = Array.from({ length: MODEL_SEGMENTS }, (_, index) => {
    const theta = (index / MODEL_SEGMENTS) * Math.PI * 2;
    const frame = braidFrame(theta, handedness, phase);

    return frame.center
      .clone()
      .addScaledVector(frame.normal, BRAID_PROFILE.strandDepth * 0.92 * Math.cos(surfaceAngle))
      .addScaledVector(frame.lateral, BRAID_PROFILE.strandWidth * 0.92 * Math.sin(surfaceAngle));
  });
  const curve = new CatmullRomCurve3(points, true, "centripetal");
  return new TubeGeometry(curve, MODEL_SEGMENTS, 0.00145, 5, true);
}

function OrnamentedOuterRing({ profile }: { profile: RingProfile }) {
  const majorRadius = OUTER_RADIUS - profile.radial;
  const geometry = useMemo(
    () => makeRoundedBandGeometry(majorRadius, profile),
    [majorRadius, profile],
  );
  const ornaments = useMemo(
    () =>
      [0, 0.16, 0.31, 0.92, 1.08, 1.23].map((phase, index) => ({
        geometry: makeOuterOrnament(majorRadius, profile, phase),
        color:
          index % 3 === 0
            ? LACORA_BANGLE_PALETTE.gold
            : index % 3 === 1
              ? LACORA_BANGLE_PALETTE.goldBright
              : LACORA_BANGLE_PALETTE.ivory,
      })),
    [majorRadius, profile],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      ornaments.forEach((ornament) => ornament.geometry.dispose());
    },
    [geometry, ornaments],
  );

  return (
    <>
      <mesh castShadow geometry={geometry} receiveShadow>
        <meshPhysicalMaterial
          clearcoat={0.96}
          clearcoatRoughness={0.13}
          color={LACORA_BANGLE_PALETTE.burgundy}
          metalness={0.05}
          roughness={0.2}
        />
      </mesh>
      {ornaments.map((ornament, index) => (
        <mesh geometry={ornament.geometry} key={index}>
          <meshStandardMaterial
            color={ornament.color}
            metalness={ornament.color === LACORA_BANGLE_PALETTE.ivory ? 0.04 : 0.66}
            roughness={ornament.color === LACORA_BANGLE_PALETTE.ivory ? 0.3 : 0.25}
          />
        </mesh>
      ))}
    </>
  );
}

function SmoothSpacerRing({ profile }: { profile: RingProfile }) {
  const majorRadius = OUTER_RADIUS - profile.radial;
  const geometry = useMemo(
    () => makeRoundedBandGeometry(majorRadius, profile),
    [majorRadius, profile],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh castShadow geometry={geometry} receiveShadow>
      <meshPhysicalMaterial
        clearcoat={0.98}
        clearcoatRoughness={0.12}
        color={LACORA_BANGLE_PALETTE.ivory}
        metalness={0.015}
        roughness={0.18}
      />
    </mesh>
  );
}

function combineGeometries(geometries: BufferGeometry[]) {
  const positions: number[] = [];
  const indices: number[] = [];

  for (const geometry of geometries) {
    const position = geometry.getAttribute("position");
    const vertexOffset = positions.length / 3;

    for (let vertex = 0; vertex < position.count; vertex += 1) {
      positions.push(position.getX(vertex), position.getY(vertex), position.getZ(vertex));
    }

    const index = geometry.getIndex();
    if (index) {
      for (let faceIndex = 0; faceIndex < index.count; faceIndex += 1) {
        indices.push(index.getX(faceIndex) + vertexOffset);
      }
    }
    geometry.dispose();
  }

  const combined = new BufferGeometry();
  combined.setAttribute("position", new Float32BufferAttribute(positions, 3));
  combined.setIndex(indices);
  combined.computeVertexNormals();
  combined.computeBoundingSphere();
  return combined;
}

function makeBraidLayers() {
  const layers = new Map<string, BufferGeometry[]>();
  const add = (color: string, geometry: BufferGeometry) => {
    const geometries = layers.get(color) ?? [];
    geometries.push(geometry);
    layers.set(color, geometries);
  };

  for (const handedness of BRAID_HANDS) {
    for (let index = 0; index < BRAID_DIRECTIONS; index += 1) {
      const phase = (index / BRAID_DIRECTIONS) * Math.PI * 2;
      const color = BRAID_COLORS[(index + (handedness === -1 ? 1 : 0)) % BRAID_COLORS.length];
      add(color, makeOuterBraidStrandGeometry(handedness, phase));
      add(LACORA_BANGLE_PALETTE.gold, makeBraidAccent(handedness, phase, 0.08));

      if (index % 2 === 0) {
        add(LACORA_BANGLE_PALETTE.goldBright, makeBraidAccent(handedness, phase, -0.58));
      }

      if (index % 4 === 0) {
        add(LACORA_BANGLE_PALETTE.ivory, makeBraidAccent(handedness, phase, 0.72));
      }
    }
  }

  return Array.from(layers, ([color, geometries]) => ({
    color,
    geometry: combineGeometries(geometries),
  }));
}

function CentreBraid() {
  const core = useMemo(
    () => makeRoundedBandGeometry(BRAID_PROFILE.majorRadius, CENTRE_RING_PROFILE),
    [],
  );
  const braidLayers = useMemo(() => makeBraidLayers(), []);
  useEffect(() => () => core.dispose(), [core]);
  useEffect(() => () => braidLayers.forEach((layer) => layer.geometry.dispose()), [braidLayers]);

  return (
    <group>
      <mesh castShadow geometry={core} receiveShadow>
        <meshPhysicalMaterial
          clearcoat={0.92}
          clearcoatRoughness={0.19}
          color={LACORA_BANGLE_PALETTE.burgundy}
          metalness={0.02}
          roughness={0.24}
        />
      </mesh>
      {braidLayers.map((layer) => (
        <mesh geometry={layer.geometry} key={layer.color} receiveShadow>
          <meshPhysicalMaterial
            clearcoat={layer.color === LACORA_BANGLE_PALETTE.gold ? 0.7 : 0.93}
            clearcoatRoughness={0.16}
            color={layer.color}
            metalness={
              layer.color === LACORA_BANGLE_PALETTE.gold
                ? 0.7
                : layer.color === LACORA_BANGLE_PALETTE.ivory
                  ? 0.04
                  : 0.035
            }
            roughness={layer.color === LACORA_BANGLE_PALETTE.gold ? 0.24 : 0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

export function BangleRing({ index }: { index: number }) {
  if (index === 2) return <CentreBraid />;
  if (index === 1 || index === 3) return <SmoothSpacerRing profile={SPACER_RING_PROFILE} />;
  return <OrnamentedOuterRing profile={OUTER_RING_PROFILE} />;
}
