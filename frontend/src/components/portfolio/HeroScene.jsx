import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FluidSim } from "./heroFluid.js";
import { ParticleSim } from "./heroParticles.js";

const BASE_CAM_POS = new THREE.Vector3(-1.17, 0, 6);

export default function HeroScene({ mouse }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // ── Renderer ────────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
    renderer.setClearColor(0x000000, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const DPR = renderer.getPixelRatio();

    // ── Scene + camera ──────────────────────────────────────────────────────
    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
    camera.position.copy(BASE_CAM_POS);
    camera.lookAt(0, 0, 0);

    // ── Group (holds particle system) — AXON spec §7 ────────────────────────
    const group = new THREE.Group();
    group.position.set(0.343, 0.16, -1);
    group.rotation.set(
      THREE.MathUtils.degToRad(-28.4),
      THREE.MathUtils.degToRad(390),
      THREE.MathUtils.degToRad(4.92)
    );
    group.scale.set(5, 5, 6);
    scene.add(group);

    // ── Simulation systems ───────────────────────────────────────────────────
    const isMobile = window.innerWidth < 768;
    const count    = isMobile ? 16384 : 262144;
    const fluid    = new FluidSim(renderer);
    const particles = new ParticleSim(renderer, group, count);
    // Update DPR uniform
    if (particles._ptMat?.uniforms?.uDPR) {
      particles._ptMat.uniforms.uDPR.value = DPR;
    }

    // ── RAF state ────────────────────────────────────────────────────────────
    const clock = new THREE.Clock();
    let rafId;
    let paused = false;

    // ── Gaze camera ──────────────────────────────────────────────────────────
    const gazeTarget = BASE_CAM_POS.clone();

    // ── Projection-view matrix reused per frame ──────────────────────────────
    const projViewMat = new THREE.Matrix4();

    function animate() {
      rafId = requestAnimationFrame(animate);
      if (paused) return;

      const dt = Math.min(clock.getDelta(), 0.05); // cap spike frames

      // Camera gaze
      const mx = mouse?.current?.x ?? 0;
      const my = mouse?.current?.y ?? 0;
      gazeTarget.set(
        BASE_CAM_POS.x + mx * -1,
        BASE_CAM_POS.y + my * 2,
        BASE_CAM_POS.z
      );
      camera.position.lerp(gazeTarget, 0.05);
      camera.lookAt(0, 0, 0);

      // Fluid step
      fluid.step(dt);

      // Build projView matrix for particle screen-space projection
      camera.updateMatrixWorld(true);
      projViewMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

      // Update group world matrix
      group.updateMatrixWorld(true);

      // Particle step
      particles.step(
        dt,
        fluid.velocityTarget.texture,
        fluid.dyeTarget.texture,
        group.matrixWorld,
        projViewMat
      );

      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    animate();

    // ── Mouse → fluid splat ──────────────────────────────────────────────────
    let prevMouse = null;
    let lastSplatTime = 0;

    function onPointerMove(e) {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const w = window.innerWidth;
      const h = window.innerHeight;

      const curr = { x: clientX / w, y: 1 - clientY / h };
      const now  = performance.now();

      if (prevMouse) {
        const dx  = clientX - prevMouse.px;
        const dy  = clientY - prevMouse.py;
        const len = Math.sqrt(dx * dx + dy * dy);

        if (len > 0.01) {
          const timeSinceLast = now - lastSplatTime;
          const startX = timeSinceLast > 50 ? curr.x : prevMouse.x;
          const startY = timeSinceLast > 50 ? curr.y : prevMouse.y;

          const radius = Math.min(Math.max(len / 5, 0), 1) * 60 * 0.6 * (isMobile ? 0.8 : 1);
          const mult   = Math.min(Math.max(len / 15, 0), 1) * 10;

          fluid.splat(startX, startY, (dx / w) * mult, (dy / h) * mult, radius / 200);
          lastSplatTime = now;
        }
      }

      prevMouse = { x: curr.x, y: curr.y, px: clientX, py: clientY };

      // Update mouse ref for camera gaze (NDC)
      if (mouse?.current) {
        mouse.current.x = (clientX / w) * 2 - 1;
        mouse.current.y = -(clientY / h) * 2 + 1;
      }
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove",   onPointerMove, { passive: true });

    // ── Resize ───────────────────────────────────────────────────────────────
    function resize() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement ?? canvas);

    // ── IntersectionObserver — pause RAF when hero off screen ───────────────
    const io = new IntersectionObserver(
      ([entry]) => { paused = !entry.isIntersecting; },
      { threshold: 0 }
    );
    io.observe(canvas.parentElement ?? canvas);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove",   onPointerMove);
      fluid.dispose();
      particles.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 0 }}
    />
  );
}
