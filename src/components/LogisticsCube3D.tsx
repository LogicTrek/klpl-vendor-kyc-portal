"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface LogisticsCube3DProps {
  variant?: "entry" | "certificate";
}

/**
 * Lightweight interactive 3D logistics cube / seal using Three.js
 * with a crisp isometric SVG fallback when WebGL is unavailable.
 */
export function LogisticsCube3D({ variant = "entry" }: LogisticsCube3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animationFrameId = 0;

    try {
      const width = container.clientWidth || 120;
      const height = container.clientHeight || 120;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      camera.position.set(3.1, 2.5, 3.6);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const accentColor = variant === "certificate" ? 0x047857 : 0x1d4ed8;

      // Outer wireframe container crate
      const boxGeom = new THREE.BoxGeometry(1.55, 1.55, 1.55);
      const edges = new THREE.EdgesGeometry(boxGeom);
      const lineMat = new THREE.LineBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.85,
      });
      const wireframe = new THREE.LineSegments(edges, lineMat);
      scene.add(wireframe);

      // Inner solid core
      const coreGeom = new THREE.BoxGeometry(0.95, 0.95, 0.95);
      const coreMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.35,
        metalness: 0.15,
        transparent: true,
        opacity: 0.16,
      });
      const core = new THREE.Mesh(coreGeom, coreMat);
      scene.add(core);

      // Subtle orbital ring
      const ringGeom = new THREE.TorusGeometry(1.22, 0.018, 12, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.25,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = Math.PI / 2.4;
      scene.add(ring);

      const ambient = new THREE.AmbientLight(0xffffff, 0.9);
      const dir = new THREE.DirectionalLight(0xffffff, 1.1);
      dir.position.set(4, 6, 4);
      scene.add(ambient, dir);

      let targetRotX = 0.2;
      let targetRotY = 0.4;

      const onPointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        targetRotY = nx * 0.85;
        targetRotX = ny * 0.6;
      };

      container.addEventListener("pointermove", onPointerMove);

      const animate = () => {
        animationFrameId = requestAnimationFrame(animate);
        wireframe.rotation.y += 0.005;
        wireframe.rotation.x += (targetRotX - wireframe.rotation.x) * 0.05;
        core.rotation.y = wireframe.rotation.y;
        core.rotation.x = wireframe.rotation.x;
        ring.rotation.z += 0.004;
        ring.rotation.y += (targetRotY - ring.rotation.y) * 0.04;
        renderer?.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(animationFrameId);
        container.removeEventListener("pointermove", onPointerMove);
        boxGeom.dispose();
        edges.dispose();
        lineMat.dispose();
        coreGeom.dispose();
        coreMat.dispose();
        ringGeom.dispose();
        ringMat.dispose();
        renderer?.dispose();
      };
    } catch {
      setWebglFailed(true);
    }
  }, [variant]);

  if (webglFailed) {
    const stroke = variant === "certificate" ? "#047857" : "#1D4ED8";
    return (
      <svg
        viewBox="0 0 120 120"
        className="h-24 w-24 shrink-0"
        aria-hidden="true"
      >
        <polygon
          points="60,14 102,38 102,82 60,106 18,82 18,38"
          fill={stroke}
          fillOpacity="0.08"
          stroke={stroke}
          strokeWidth="2"
        />
        <polyline
          points="18,38 60,62 102,38"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
        />
        <line
          x1="60"
          y1="62"
          x2="60"
          y2="106"
          stroke={stroke}
          strokeWidth="2"
        />
      </svg>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-24 w-24 shrink-0 cursor-grab active:cursor-grabbing"
      aria-hidden="true"
      title="Interactive KLPL Logistics Seal"
    />
  );
}
