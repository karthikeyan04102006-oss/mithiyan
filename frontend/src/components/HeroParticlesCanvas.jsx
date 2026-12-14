import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useMotionPreferences } from "../hooks/useMotionPreferences";

export default function HeroParticlesCanvas() {
  const containerRef = useRef(null);
  const { allowHeavyEffects } = useMotionPreferences();

  useEffect(() => {
    if (!allowHeavyEffects || !containerRef.current) return;
    const container = containerRef.current;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
    } catch {
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, width / Math.max(height, 1), 0.1, 100);
    camera.position.z = 14;

    const count = 90;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      speeds[i] = 0.004 + Math.random() * 0.008;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0x00a878,
      size: 0.085,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    let pointerX = 0;
    let pointerY = 0;
    const onMove = (e) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.8;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    let isInView = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isInView = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize, { passive: true });

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isInView || document.hidden) return;

      const posAttr = geometry.attributes.position;
      for (let i = 0; i < count; i++) {
        let y = posAttr.getY(i) + speeds[i];
        if (y > 7) y = -7;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      points.rotation.y += (pointerX * 0.2 - points.rotation.y) * 0.03;
      points.rotation.x += (-pointerY * 0.15 - points.rotation.x) * 0.03;
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", onResize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [allowHeavyEffects]);

  if (!allowHeavyEffects) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2] opacity-80"
    />
  );
}
