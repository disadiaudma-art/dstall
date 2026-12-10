import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';

const PALETTE = ['#E07A5F', '#C97A2B', '#6B8A7A', '#B55D47', '#2F6F5E', '#F2CC8F'];

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2D3A3A';
  g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#F2CC8F';
  g.lineWidth = 8;
  g.strokeRect(14, 14, 996, 228);
  g.fillStyle = '#FAF8F5';
  g.font = '900 150px Fraunces, Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text.toUpperCase().slice(0, 14), 512, 138);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const SLATS = 12;

function Shop({ open, storeName }) {
  const shutter = useRef();
  const sign = useMemo(() => signTexture(storeName), [storeName]);
  const lamp = useRef();

  useFrame((_, dt) => {
    const o = open.current.v;
    if (shutter.current) {
      // anchored at the top of the opening: it rolls up by squashing toward the top edge
      shutter.current.scale.y = Math.max(0.001, 1 - o * 0.96);
      shutter.current.visible = shutter.current.scale.y > 0.01;
    }
    if (lamp.current) lamp.current.intensity = 0.2 + o * 2.4;
  });

  const awning = [];
  for (let i = 0; i < 10; i++) {
    awning.push(
      <mesh key={i} position={[-2.025 + i * 0.45, 0, 0]}>
        <boxGeometry args={[0.45, 0.07, 1.1]} />
        <meshStandardMaterial color={i % 2 ? '#FAF8F5' : '#E07A5F'} roughness={0.7} />
      </mesh>
    );
  }

  return (
    <group position={[0, -0.9, 0]}>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 1]} receiveShadow>
        <circleGeometry args={[6.5, 64]} />
        <meshStandardMaterial color="#D8E2DC" roughness={1} />
      </mesh>
      {/* body: walls around the opening */}
      <mesh position={[0, 1.3, -0.1]}>
        <boxGeometry args={[4.6, 2.6, 1.6]} />
        <meshStandardMaterial color="#FAF8F5" roughness={0.9} />
      </mesh>
      {/* interior glow box (inside faces visible through the opening) */}
      <mesh position={[0, 1.0, 0.72]}>
        <boxGeometry args={[3.2, 1.7, 0.2]} />
        <meshStandardMaterial color="#3B2F25" emissive="#C97A2B" emissiveIntensity={0.9} />
      </mesh>
      {/* shelves + goods */}
      {[0.55, 1.05, 1.55].map((y, r) => (
        <group key={y} position={[0, y, 0.84]}>
          <mesh>
            <boxGeometry args={[3.1, 0.05, 0.25]} />
            <meshStandardMaterial color="#8C5F3B" />
          </mesh>
          {Array.from({ length: 9 }).map((_, i) => (
            <mesh key={i} position={[-1.4 + i * 0.35, 0.13, 0.02]}>
              <boxGeometry args={[0.2, 0.2 + ((i + r) % 3) * 0.04, 0.16]} />
              <meshStandardMaterial color={PALETTE[(i + r * 2) % PALETTE.length]} roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
      {/* frame around the opening */}
      <mesh position={[0, 2.0, 0.76]}>
        <boxGeometry args={[3.5, 0.18, 0.12]} />
        <meshStandardMaterial color="#2D3A3A" />
      </mesh>
      {[-1.68, 1.68].map((x) => (
        <mesh key={x} position={[x, 1.0, 0.76]}>
          <boxGeometry args={[0.14, 2.0, 0.12]} />
          <meshStandardMaterial color="#2D3A3A" />
        </mesh>
      ))}
      {/* counter */}
      <mesh position={[0, 0.42, 1.0]}>
        <boxGeometry args={[3.5, 0.12, 0.5]} />
        <meshStandardMaterial color="#B5835A" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.18, 1.0]}>
        <boxGeometry args={[3.4, 0.36, 0.42]} />
        <meshStandardMaterial color="#2F6F5E" roughness={0.8} />
      </mesh>
      {/* shutter: slats hang from the top edge of the opening */}
      <group ref={shutter} position={[0, 1.98, 0.82]}>
        {Array.from({ length: SLATS }).map((_, i) => (
          <mesh key={i} position={[0, -0.075 - i * (1.9 / SLATS), 0]}>
            <boxGeometry args={[3.2, 1.9 / SLATS - 0.012, 0.05]} />
            <meshStandardMaterial color={i % 2 ? '#8A9A94' : '#9AABA4'} metalness={0.5} roughness={0.45} />
          </mesh>
        ))}
      </group>
      {/* sign */}
      <mesh position={[0, 2.78, 0.75]}>
        <boxGeometry args={[3.2, 0.8, 0.12]} />
        <meshStandardMaterial map={sign} />
      </mesh>
      {/* awning */}
      <group position={[0, 2.12, 1.25]} rotation={[0.28, 0, 0]}>{awning}</group>
      {/* roof cap */}
      <mesh position={[0, 2.66, -0.1]}>
        <boxGeometry args={[4.8, 0.12, 1.8]} />
        <meshStandardMaterial color="#2D3A3A" />
      </mesh>
      <pointLight ref={lamp} position={[0, 1.4, 1.8]} color="#FFD9A0" distance={7} intensity={0.2} />
    </group>
  );
}

const GOODS = Array.from({ length: 16 }, (_, i) => ({
  color: PALETTE[i % PALETTE.length],
  shape: i % 4,
  angle: (i / 16) * Math.PI * 2 + (i % 2) * 0.4,
  radius: 2.4 + (i % 5) * 0.42,
  lift: 0.3 + ((i * 37) % 10) / 10 * 2.6,
  size: 0.17 + ((i * 13) % 7) / 40,
  phase: i * 0.9
}));

/** Products pop out of the shop opening and settle into slow orbits around it. */
function Floaters({ open, count }) {
  const refs = useRef([]);
  const items = GOODS.slice(0, count);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    items.forEach((g, i) => {
      const m = refs.current[i];
      if (!m) return;
      // each item starts popping a little later than the last
      const k = THREE.MathUtils.clamp((open.current.v - 0.35 - i * 0.025) / 0.5, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      const a = g.angle + t * 0.08;
      const tx = Math.cos(a) * g.radius;
      const tz = Math.sin(a) * g.radius * 0.55 + 1.2;
      const ty = g.lift - 0.3 + Math.sin(t * 0.9 + g.phase) * 0.12;
      m.position.set(THREE.MathUtils.lerp(0, tx, e), THREE.MathUtils.lerp(0.2, ty, e), THREE.MathUtils.lerp(1.2, tz, e));
      m.scale.setScalar(Math.max(0.001, e));
      m.rotation.x = t * 0.5 + g.phase;
      m.rotation.y = t * 0.7 + g.phase;
    });
  });

  return (
    <group>
      {items.map((g, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} castShadow>
          {g.shape === 0 && <boxGeometry args={[g.size * 2, g.size * 1.4, g.size]} />}
          {g.shape === 1 && <cylinderGeometry args={[g.size * 0.8, g.size * 0.8, g.size * 1.6, 20]} />}
          {g.shape === 2 && <icosahedronGeometry args={[g.size * 1.1, 0]} />}
          {g.shape === 3 && <torusGeometry args={[g.size * 0.9, g.size * 0.38, 12, 24]} />}
          <meshStandardMaterial color={g.color} roughness={0.45} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

function Rig({ scroll, children }) {
  const group = useRef();
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const on = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', on, { passive: true });
    return () => window.removeEventListener('pointermove', on);
  }, []);

  useFrame(({ camera, size }) => {
    const s = scroll.current;
    // keep the shop clear of the headline: right of the text on wide screens, below it on portrait phones
    const aspect = size.width / size.height;
    const wide = aspect > 1.25;
    const tx = wide ? 2.1 : 0;
    const ty = wide ? 0 : -2.1 + Math.min(0, (aspect - 0.5)) * 0;
    const sc = wide ? 1 : 0.8;
    if (group.current) {
      group.current.position.x += (tx - group.current.position.x) * 0.1;
      group.current.position.y += (ty - group.current.position.y) * 0.1;
      group.current.scale.setScalar(sc);
    }
    // scroll dollies the camera toward the shop and tips it down; pointer adds gentle parallax
    const z = THREE.MathUtils.lerp(8.2, 5.4, s);
    camera.position.x += (pointer.current.x * 0.7 - camera.position.x) * 0.05;
    camera.position.y += (1.1 - pointer.current.y * 0.35 + s * 0.4 - camera.position.y) * 0.05;
    camera.position.z += (z - camera.position.z) * 0.08;
    camera.lookAt(0, 0.9, 0);
    if (group.current) group.current.rotation.y = pointer.current.x * 0.12 + s * 0.35 * (wide ? 0.5 : 1);
  });

  return <group ref={group}>{children}</group>;
}

export default function StoreScene({ scroll, storeName = 'D STALL', mobile = false, storeOpen = true }) {
  // `open` is a plain ref object tweened by GSAP; useFrame reads it, so no React re-renders during animation.
  const open = useRef({ v: 0 });

  useEffect(() => {
    const tween = gsap.to(open.current, { v: storeOpen ? 1 : 0, duration: 2.6, delay: 0.5, ease: 'power3.inOut' });
    return () => tween.kill();
  }, [storeOpen]);

  return (
    <Canvas
      dpr={[1, mobile ? 1.5 : 2]}
      camera={{ position: [0, 1.1, 8.2], fov: mobile ? 52 : 38 }}
      gl={{ antialias: !mobile, powerPreference: 'high-performance' }}
      aria-label="3D illustration of the store opening for the day"
    >
      <color attach="background" args={['#FAF8F5']} />
      <fog attach="fog" args={['#FAF8F5', 11, 20]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} color="#FFF1DC" />
      <hemisphereLight args={['#FFFFFF', '#D8E2DC', 0.5]} />
      <Rig scroll={scroll}>
        <Shop open={open} storeName={storeName} />
        <Floaters open={open} count={mobile ? 9 : 16} />
      </Rig>
    </Canvas>
  );
}
