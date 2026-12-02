import { useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

function IcoSphere({ mouse }) {
  const meshRef = useRef();
  const wireRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.x = t * 0.08 + mouse.current.y * 0.4;
      meshRef.current.rotation.y = t * 0.12 + mouse.current.x * 0.4;
    }
    if (wireRef.current) {
      wireRef.current.rotation.x = -t * 0.05 + mouse.current.y * 0.2;
      wireRef.current.rotation.y = -t * 0.09 + mouse.current.x * 0.2;
    }
  });

  return (
    <group>
      {/* inner solid with low opacity */}
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[1.6, 2]} />
        <meshStandardMaterial
          color="#3BE8F0"
          wireframe={false}
          transparent
          opacity={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* outer wireframe */}
      <mesh ref={wireRef}>
        <icosahedronGeometry args={[2.0, 2]} />
        <meshStandardMaterial
          color="#7C5CFF"
          wireframe
          transparent
          opacity={0.18}
        />
      </mesh>
    </group>
  );
}

function Particles() {
  const count = 180;
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 3 + Math.random() * 4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    return arr;
  }, []);

  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.getElapsedTime() * 0.04;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.025} color="#ffffff" transparent opacity={0.4} sizeAttenuation />
    </points>
  );
}

function Scene({ mouse }) {
  return (
    <>
      <ambientLight intensity={0.5} />
      <pointLight position={[5, 5, 5]} intensity={1} color="#3BE8F0" />
      <pointLight position={[-5, -3, -5]} intensity={0.6} color="#7C5CFF" />
      <IcoSphere mouse={mouse} />
      <Particles />
    </>
  );
}

export default function HeroScene({ mouse }) {
  return (
    <Canvas
      className="pf-hero-canvas"
      camera={{ position: [0, 0, 6], fov: 50 }}
      gl={{ antialias: true, alpha: true }}
    >
      <Scene mouse={mouse} />
    </Canvas>
  );
}
