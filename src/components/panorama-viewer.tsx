"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

type Props = {
  imageUrl: string;
  loading: boolean;
  onReady?: () => void;
};

const LOADING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Procedural aurora + star sweep used as the sphere texture while a
 * generation is in flight. Rendered directly on the inverted panorama
 * sphere so the camera can still do a full 360 degree sweep over it.
 */
/**
 * Liquid glass loading shader.
 *
 * Slowly drifting color currents through dark glass with a soft chromatic
 * sweep indicating progress. No sharp star sparkles, no harsh dots — only
 * smooth flowing light that matches the app's liquid glass aesthetic.
 */
const LOADING_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // fbm for soft, cloud-like turbulence
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * 0.08;

    // Dark glass base with a subtle top-to-bottom variance.
    float eq = 1.0 - abs(uv.y - 0.5) * 1.6;
    vec3 deep = vec3(0.03, 0.04, 0.09);
    vec3 mid  = vec3(0.05, 0.07, 0.16);
    vec3 base = mix(deep, mid, smoothstep(0.0, 1.0, eq));

    // Two layered drifting cloud fields. One slow, one slower inverted.
    vec2 flow1 = uv * vec2(2.3, 1.2) + vec2(t, t * 0.3);
    vec2 flow2 = uv * vec2(3.1, 1.6) + vec2(-t * 1.3, t * 0.6);
    float cloud = fbm(flow1) * 0.65 + fbm(flow2) * 0.45;

    // Soft glassy palette - blue to violet to teal, no rainbow.
    vec3 c1 = vec3(0.22, 0.55, 1.00);   // liquid blue
    vec3 c2 = vec3(0.70, 0.35, 1.00);   // violet
    vec3 c3 = vec3(0.25, 0.85, 0.90);   // teal highlight
    float mask = smoothstep(0.35, 0.95, cloud);
    vec3 flow = mix(c1, c2, smoothstep(0.3, 0.75, cloud));
    flow = mix(flow, c3, smoothstep(0.7, 1.0, cloud) * 0.4);

    // Vertical falloff so colors hug the equator, fade at poles.
    float v = smoothstep(0.08, 0.5, uv.y) * smoothstep(0.92, 0.5, uv.y);
    vec3 col = base + flow * mask * v * 0.55;

    // Slow horizontal sweep — reads as "rendering in progress".
    float sweepPos = fract(uTime * 0.035);
    float sweepDist = abs(uv.x - sweepPos);
    float sweep = exp(-sweepDist * 45.0);
    col += vec3(0.55, 0.75, 1.0) * sweep * 0.45 * v;

    // Subtle chromatic fringe trailing the sweep — glass refraction cue.
    float trail = exp(-abs(uv.x - sweepPos + 0.03) * 70.0);
    col.r += trail * 0.18 * v;
    col.b += trail * 0.28 * v;

    // Gentle glass grain (low-amplitude, no hard dots).
    float grain = (fbm(uv * 380.0 + uTime * 0.05) - 0.5) * 0.035;
    col += vec3(grain);

    // Subtle pole vignette so the sphere reads as a contained volume.
    col *= smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.92, uv.y);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function PanoramaViewer({ imageUrl, loading, onReady }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Persisted refs across all effects.
  const loadingRef = useRef(loading);
  const sphereRef = useRef<THREE.Mesh | null>(null);
  const texMaterialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const shaderMaterialRef = useRef<THREE.ShaderMaterial | null>(null);

  // Mount once. Sets up scene, sphere, controls, render loop.
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth;
    const height = mount.clientHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1100);
    camera.position.set(0, 0, 0.01);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x050505, 1);
    mount.appendChild(renderer.domElement);

    const geometry = new THREE.SphereGeometry(500, 96, 64);
    geometry.scale(-1, 1, 1);

    const textureMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
    });
    const shaderMaterial = new THREE.ShaderMaterial({
      vertexShader: LOADING_VERTEX,
      fragmentShader: LOADING_FRAGMENT,
      uniforms: { uTime: { value: 0 } },
      side: THREE.FrontSide,
    });
    texMaterialRef.current = textureMaterial;
    shaderMaterialRef.current = shaderMaterial;

    const sphere = new THREE.Mesh(
      geometry,
      loadingRef.current ? shaderMaterial : textureMaterial
    );
    sphereRef.current = sphere;
    scene.add(sphere);

    // Drag controls.
    let lon = 0;
    let lat = 0;
    let isPointerDown = false;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let lonStart = 0;
    let latStart = 0;
    let fov = 75;
    let userInteracted = false;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      isPointerDown = true;
      userInteracted = true;
      pointerStartX = e.clientX;
      pointerStartY = e.clientY;
      lonStart = lon;
      latStart = lat;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isPointerDown) return;
      lon = lonStart - (e.clientX - pointerStartX) * 0.2;
      lat = latStart + (e.clientY - pointerStartY) * 0.2;
      lat = Math.max(-85, Math.min(85, lat));
    };
    const onPointerUp = (e: PointerEvent) => {
      isPointerDown = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      userInteracted = true;
      fov = Math.max(30, Math.min(110, fov + e.deltaY * 0.05));
      camera.fov = fov;
      camera.updateProjectionMatrix();
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const startTime = performance.now();
    let rafId = 0;
    const animate = () => {
      const now = performance.now();
      const elapsedSec = (now - startTime) / 1000;
      shaderMaterial.uniforms.uTime.value = elapsedSec;

      if (loadingRef.current) {
        // Continuous sweep ~ one rotation per 18 seconds, gentle pitch.
        lon += 0.35;
        lat = Math.sin(elapsedSec * 0.25) * 12;
        userInteracted = false;
      } else if (!userInteracted) {
        lon += 0.03;
      }
      const phi = THREE.MathUtils.degToRad(90 - lat);
      const theta = THREE.MathUtils.degToRad(lon);
      const target = new THREE.Vector3(
        500 * Math.sin(phi) * Math.cos(theta),
        500 * Math.cos(phi),
        500 * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(target);
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      const oldMap = textureMaterial.map;
      textureMaterial.dispose();
      shaderMaterial.dispose();
      oldMap?.dispose();
      geometry.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      sphereRef.current = null;
      texMaterialRef.current = null;
      shaderMaterialRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load a new texture when the URL changes.
  useEffect(() => {
    const material = texMaterialRef.current;
    if (!material || !imageUrl) return;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(imageUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const old = material.map;
      material.map = tex;
      material.color.set(0xffffff);
      material.needsUpdate = true;
      if (old) old.dispose();
      onReady?.();
    });
  }, [imageUrl, onReady]);

  // Swap the sphere material when loading toggles.
  useEffect(() => {
    loadingRef.current = loading;
    const sphere = sphereRef.current;
    const shader = shaderMaterialRef.current;
    const tex = texMaterialRef.current;
    if (!sphere || !shader || !tex) return;
    sphere.material = loading ? shader : tex;
  }, [loading]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 z-0 h-full w-full select-none"
      style={{ touchAction: "none", cursor: "grab" }}
    />
  );
}
