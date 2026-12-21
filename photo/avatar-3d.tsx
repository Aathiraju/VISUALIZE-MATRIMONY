// app/photo/avatar-3d.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import type { AvatarKey } from "./avatar-key";

// A passport-style 3D bust (head, neck, shoulders) built from three.js
// primitives, so there is no model file to load or license. The head idles
// with a slow turn and a blink, and follows the pointer while it is over the
// frame. It is laid over the static PNG (avatar-fallback.tsx), which shows
// through while this chunk loads or if WebGL is unavailable.

type Look = {
  skin: string;
  hair: string;
  shirt: string;
  lips: string;
};

const LOOKS: Record<AvatarKey, Look> = {
  male: { skin: "#C68E6E", hair: "#4E342C", shirt: "#4F80E8", lips: "#A5174F" },
  female: { skin: "#C68E6E", hair: "#43291F", shirt: "#D2557F", lips: "#B0185A" },
};

function buildBust(gender: AvatarKey) {
  const look = LOOKS[gender];
  const std = (color: string, roughness = 0.55) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });

  const skin = new THREE.MeshPhysicalMaterial({
    color: look.skin,
    roughness: 0.5,
    sheen: 0.6,
    sheenColor: new THREE.Color("#FFD9C7"),
    clearcoat: 0.15,
  });
  const hair = std(look.hair, 0.6);
  const shirt = std(look.shirt, 0.7);
  const eyeWhite = std("#FFFFFF", 0.25);
  const pupil = std("#1C1414", 0.2);
  const brow = std(look.hair, 0.7);
  const lips = std(look.lips, 0.4);
  const collarMat = std(
    "#" + new THREE.Color(look.shirt).multiplyScalar(0.82).getHexString(),
    0.7,
  );

  const root = new THREE.Group();

  // ── Body: one wide capsule for the shoulders, cut off by the frame ──
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 1.5, 16, 40), shirt);
  torso.rotation.z = Math.PI / 2;
  torso.scale.set(1, 1, 0.6);
  torso.position.y = -0.78;
  root.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.8, 32), skin);
  neck.position.y = 0.3;
  root.add(neck);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 16, 40), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.04;
  root.add(collar);

  // ── Head (its own group so it can turn on the neck) ──
  const head = new THREE.Group();
  head.position.y = 1.05;
  root.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.9, 48, 40), skin);
  skull.scale.set(0.95, 1.08, 0.92);
  head.add(skull);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), skin);
    ear.scale.set(0.6, 1, 0.8);
    ear.position.set(side * 0.86, 0, -0.05);
    head.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), skin);
  nose.scale.set(0.9, 1.15, 0.9);
  nose.position.set(0, -0.06, 0.83);
  head.add(nose);

  const eyes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.3, 0.12, 0.74);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), eyeWhite);
    white.scale.set(1.15, 0.85, 0.5);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), pupil);
    iris.scale.set(1, 1, 0.5);
    iris.position.z = 0.05;
    eye.add(white, iris);
    head.add(eye);
    eyes.push(eye);

    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.2, 6, 12), brow);
    b.rotation.z = Math.PI / 2 + side * -0.12;
    b.position.set(side * 0.3, 0.33, 0.76);
    head.add(b);
  }

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.026, 12, 32, Math.PI), lips);
  smile.rotation.set(-0.25, 0, Math.PI);
  smile.position.set(0, -0.34, 0.78);
  head.add(smile);

  // ── Hair ──
  // A sphere cap tilted back: hairline at the forehead (y≈0.5), down to the
  // ear tops at the sides and the nape at the back.
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.96, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hair,
  );
  cap.scale.set(0.98, 1.12, 1.0);
  cap.rotation.x = -0.36;
  cap.position.set(0, 0.08, -0.03);
  head.add(cap);

  // Side-swept fringe so the top does not read as a bowl.
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), hair);
  fringe.scale.set(1.35, 0.42, 0.75);
  fringe.rotation.set(-0.45, 0, -0.22);
  fringe.position.set(0.12, 0.62, 0.42);
  head.add(fringe);

  if (gender === "female") {
    // Long hair falling behind the head to the shoulders, framing the face.
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.88, 0.9, 16, 32), hair);
    back.scale.set(1.06, 1, 0.6);
    back.position.set(0, -0.42, -0.3);
    head.add(back);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.85, 8, 20), hair);
      lock.scale.set(1, 1, 0.8);
      lock.position.set(side * 0.78, -0.42, 0.0);
      lock.rotation.z = side * 0.06;
      head.add(lock);
    }
  }

  const dispose = () => {
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    for (const m of [skin, hair, shirt, collarMat, eyeWhite, pupil, brow, lips]) m.dispose();
  };

  return { root, head, eyes, dispose };
}

export default function Avatar3D({ gender }: { gender: AvatarKey }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 35 / 45, 0.1, 50);
    camera.position.set(0, 0.85, 7.2);
    camera.lookAt(0, 0.75, 0);

    scene.add(new THREE.HemisphereLight("#FFFFFF", "#B8C2D0", 1.4));
    const key = new THREE.DirectionalLight("#FFF4EA", 2.2);
    key.position.set(-2.5, 3, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#DDE7FF", 0.7);
    fill.position.set(3, 1, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight("#FFFFFF", 0.5);
    rim.position.set(0, 3, -4);
    scene.add(rim);

    const bust = buildBust(gender);
    scene.add(bust.root);

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // Pointer tracking: target yaw/pitch in [-1, 1] while hovering.
    const pointer = { active: false, x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.active = true;
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(host);

    const start = performance.now();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const t = (performance.now() - start) / 1000;

      let yaw = 0;
      let pitch = 0;
      if (pointer.active) {
        yaw = pointer.x * 0.45;
        pitch = pointer.y * 0.25;
      } else if (!reduceMotion) {
        yaw = Math.sin(t * 0.6) * 0.22;
        pitch = Math.sin(t * 0.9) * 0.04;
      }
      bust.head.rotation.y += (yaw - bust.head.rotation.y) * 0.08;
      bust.head.rotation.x += (pitch - bust.head.rotation.x) * 0.08;
      bust.root.rotation.y = bust.head.rotation.y * 0.25;

      if (!reduceMotion) {
        bust.root.position.y = Math.sin(t * 1.6) * 0.015; // breathing
        const phase = t % 4;
        const blink = phase < 0.12 ? Math.max(0.1, Math.abs(phase - 0.06) / 0.06) : 1;
        for (const eye of bust.eyes) eye.scale.y = blink;
      }

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      bust.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [gender]);

  // On failure render nothing: the PNG underneath stays visible.
  if (failed) return null;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: "2px",
        overflow: "hidden",
        background: "linear-gradient(#F7F9FC, #E4E9F0)",
      }}
    />
  );
}
