"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import { MathUtils, type Group, type PerspectiveCamera, type PointLight } from "three";
import { BangleRing } from "./bangle-model";
import { fitCinematicFrame, type CinematicPose } from "../domain/cinematic-pose";
function Sculpture({
  pose,
  onReady,
  onFailure,
}: {
  pose: RefObject<CinematicPose>;
  onReady: () => void;
  onFailure: () => void;
}) {
  const sculpture = useRef<Group>(null);
  const rings = useRef<(Group | null)[]>([]);
  const light = useRef<PointLight>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const time = useRef(0);
  const { gl, invalidate } = useThree();
  useEffect(() => {
    onReady();
    invalidate();
    const lost = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.current = {
        x: event.clientX / innerWidth - 0.5,
        y: event.clientY / innerHeight - 0.5,
      };
    };
    gl.domElement.addEventListener("webglcontextlost", lost);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      gl.domElement.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("pointermove", move);
    };
  }, [gl, invalidate, onReady, onFailure]);
  useFrame((state, delta) => {
    if (!sculpture.current) return;
    time.current += Math.min(delta, 0.04);
    const p = pose.current;
    const camera = state.camera as PerspectiveCamera;
    camera.position.z = p.cameraZ + (1 - p.entrance) * 2;
    const view = state.viewport.getCurrentViewport(camera, [0, 0, 0]);
    const mobile = state.size.width < 900;
    const frame = fitCinematicFrame(p, view, mobile);
    sculpture.current.position.set(frame.x, frame.y + Math.sin(time.current * 0.65) * 0.015, 0);
    sculpture.current.scale.setScalar(frame.scale);
    sculpture.current.rotation.set(
      p.rotationX + pointer.current.y * 0.08,
      p.rotationY + p.turn + pointer.current.x * 0.18,
      p.rotationZ,
    );
    rings.current.forEach((ring, index) => {
      if (!ring) return;
      ring.position.y = (2 - index) * p.spread;
      ring.rotation.y = time.current * 0.08 + index * 0.18;
    });
    if (light.current) light.current.intensity = MathUtils.lerp(12, 24, p.light);
  });
  return (
    <>
      <hemisphereLight args={["#ffffff", "#500d1b", 2.2]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[-3, 4, 5]} color="#ffffff" intensity={3.5} />
      <pointLight position={[3, 2, 3]} color="#ffdebc" intensity={20} />
      <pointLight ref={light} position={[-3, -1, 2]} color="#f86c8e" intensity={12} />
      <group ref={sculpture}>
        {[0, 1, 2, 3, 4].map((index) => (
          <group
            key={index}
            ref={(node) => {
              rings.current[index] = node;
            }}
          >
            <BangleRing index={index} />
          </group>
        ))}
      </group>
    </>
  );
}
export function CinematicScene({
  pose,
  active,
  onReady,
  onFailure,
}: {
  pose: RefObject<CinematicPose>;
  active: boolean;
  onReady: () => void;
  onFailure: () => void;
}) {
  return (
    <Canvas
      camera={{ fov: 35, position: [0, 0, 6.2] }}
      dpr={[1, 1.5]}
      frameloop={active ? "always" : "never"}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
    >
      <Sculpture pose={pose} onReady={onReady} onFailure={onFailure} />
    </Canvas>
  );
}
