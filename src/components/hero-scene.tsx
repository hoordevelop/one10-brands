"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Group } from "three";

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onStoreChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onStoreChange);
      return () => media.removeEventListener("change", onStoreChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function usePageVisible() {
  return useSyncExternalStore(
    (onStoreChange) => {
      document.addEventListener("visibilitychange", onStoreChange);
      return () => document.removeEventListener("visibilitychange", onStoreChange);
    },
    () => document.visibilityState === "visible",
    () => true,
  );
}

function useClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

function Stage({ animate, mobile }: { animate: boolean; mobile: boolean }) {
  const mass = useRef<Group>(null);
  const rings = useRef<Group>(null);
  const spin = useRef(0);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidate();
  }, [invalidate, animate, mobile]);

  useFrame((_, delta) => {
    if (!animate) return;
    spin.current += Math.min(delta, 0.05) * 0.06;
    if (mass.current) {
      mass.current.rotation.y = 0.45 + spin.current * 0.12;
      mass.current.rotation.x = 0.18;
    }
    if (rings.current) {
      rings.current.rotation.z = spin.current * 0.08;
      rings.current.rotation.x = 0.62;
    }
  });

  const detail = mobile ? 0 : 1;
  const shards = mobile ? 3 : 5;

  return (
    <>
      <color attach="background" args={["#090909"]} />
      <fog attach="fog" args={["#090909", 3.4, 10]} />
      <ambientLight intensity={0.16} />
      <directionalLight position={[2.8, 3.2, 2.4]} intensity={0.42} color="#f4f4f4" />
      <pointLight position={[-2.1, 0.6, 1.8]} intensity={8} distance={9} color="#d71920" />
      <pointLight position={[2.2, -0.8, 1.2]} intensity={2.4} distance={7} color="#d71920" />
      <group position={[0.55, 0.05, 0]}>
        <group ref={mass} rotation={[0.18, 0.45, 0]}>
          <mesh>
            <icosahedronGeometry args={[1.02, detail]} />
            <meshStandardMaterial color="#161616" metalness={0.88} roughness={0.26} />
          </mesh>
          <mesh>
            <icosahedronGeometry args={[1.48, 0]} />
            <meshBasicMaterial color="#d71920" wireframe transparent opacity={0.22} />
          </mesh>
        </group>
        <group ref={rings} rotation={[0.62, 0, 0]}>
          <mesh rotation={[0.7, 0.15, 0]}>
            <torusGeometry args={[1.72, 0.012, 8, mobile ? 40 : 80]} />
            <meshStandardMaterial
              color="#d71920"
              emissive="#d71920"
              emissiveIntensity={0.7}
              metalness={0.35}
              roughness={0.4}
            />
          </mesh>
          <mesh rotation={[1.15, 0.4, 0.2]}>
            <torusGeometry args={[2.05, 0.006, 8, mobile ? 36 : 72]} />
            <meshStandardMaterial color="#6e1014" emissive="#d71920" emissiveIntensity={0.25} />
          </mesh>
        </group>
        {Array.from({ length: shards }, (_, index) => {
          const angle = (index / shards) * Math.PI * 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 2.3, Math.sin(angle) * 0.55, Math.sin(angle) * 1.1 - 0.4]}>
              <boxGeometry args={[0.08, 0.08, 0.28]} />
              <meshStandardMaterial color="#1c1c1c" emissive="#d71920" emissiveIntensity={0.18} metalness={0.6} roughness={0.35} />
            </mesh>
          );
        })}
      </group>
      <gridHelper args={[16, mobile ? 12 : 20, "#4a1012", "#171717"]} position={[0.4, -1.55, 0]} />
    </>
  );
}

export function HeroScene() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const mounted = useClient();
  const mobile = useMediaQuery("(max-width: 767px)");
  const pageVisible = usePageVisible();
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      setOnScreen(entry?.isIntersecting ?? false);
    }, { threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const animate = mounted && reduce === false && onScreen && pageVisible;

  return (
    <div ref={host} className="pointer-events-none absolute inset-0 z-0" aria-hidden>
      {mounted && reduce !== null ? (
      <Canvas
        dpr={mobile ? 1 : [1, 1.35]}
        frameloop={animate ? "always" : "demand"}
        camera={{ position: [0.2, 0.25, 4.4], fov: mobile ? 46 : 40, near: 0.1, far: 20 }}
        gl={{
          antialias: !mobile,
          alpha: false,
          powerPreference: mobile ? "low-power" : "high-performance",
          stencil: false,
        }}
      >
        <Stage animate={animate} mobile={mobile} />
      </Canvas>
      ) : null}
    </div>
  );
}
