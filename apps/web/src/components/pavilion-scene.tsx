'use client';

import { Canvas, useFrame, useThree, type RootState, type ThreeEvent } from '@react-three/fiber';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  BoxGeometry,
  Color,
  ExtrudeGeometry,
  MathUtils,
  Matrix4,
  MeshPhysicalMaterial,
  Shape,
  Vector3,
} from 'three';
import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';

gsap.registerPlugin(ScrollTrigger);

type PavilionSceneProps = {
  active: boolean;
  onReady: () => void;
  onFailure: () => void;
};

type SceneErrorBoundaryProps = {
  children: ReactNode;
  onFailure: () => void;
};

class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function roundedPanel(width: number, height: number, depth: number, bevel: number) {
  const radius = Math.min(width, height) * 0.025;
  const left = -width / 2;
  const right = width / 2;
  const top = height / 2;
  const bottom = -height / 2;
  const shape = new Shape();
  shape.moveTo(left + radius, bottom);
  shape.lineTo(right - radius, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + radius);
  shape.lineTo(right, top - radius);
  shape.quadraticCurveTo(right, top, right - radius, top);
  shape.lineTo(left + radius, top);
  shape.quadraticCurveTo(left, top, left, top - radius);
  shape.lineTo(left, bottom + radius);
  shape.quadraticCurveTo(left, bottom, left + radius, bottom);
  const faceDepth = Math.max(depth - bevel, depth * 0.72);
  const geometry = new ExtrudeGeometry(shape, {
    depth: faceDepth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel * 0.22,
    bevelThickness: bevel * 0.4,
    curveSegments: 3,
  });
  geometry.translate(0, 0, -faceDepth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function BeveledPanel({
  size,
  position,
  material,
  bevel = 0.08,
}: {
  size: [number, number, number];
  position: [number, number, number];
  material: MeshPhysicalMaterial;
  bevel?: number;
}) {
  const geometry = useMemo(() => roundedPanel(...size, bevel), [size, bevel]);
  return (
    <mesh geometry={geometry} material={material} position={position} castShadow receiveShadow />
  );
}

function InstancedBars({
  positions,
  size,
  material,
}: {
  positions: Vector3[];
  size: [number, number, number];
  material: MeshPhysicalMaterial;
}) {
  const mesh = useRef<import('three').InstancedMesh>(null);
  const geometry = useMemo(() => new BoxGeometry(...size), [size]);
  const matrix = useMemo(() => new Matrix4(), []);

  useEffect(() => {
    if (!mesh.current) return;
    positions.forEach((position, index) => {
      matrix.makeTranslation(position.x, position.y, position.z);
      mesh.current?.setMatrixAt(index, matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [matrix, positions]);

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, positions.length]}
      castShadow
      receiveShadow
    />
  );
}

function PavilionModel({
  onReady,
  progress,
  pointer,
}: {
  onReady: () => void;
  progress: { current: number };
  pointer: { current: Vector3 };
}) {
  const architecture = useRef<import('three').Group>(null);
  const hasReportedFrame = useRef(false);
  const { camera, gl, invalidate } = useThree();
  const materials = useMemo(
    () => ({
      ceramic: new MeshPhysicalMaterial({ color: '#20242a', roughness: 0.72, metalness: 0.18 }),
      roof: new MeshPhysicalMaterial({ color: '#3c4148', roughness: 0.48, metalness: 0.62 }),
      darkMetal: new MeshPhysicalMaterial({ color: '#171a1e', roughness: 0.4, metalness: 0.82 }),
      satin: new MeshPhysicalMaterial({ color: '#777b7c', roughness: 0.58, metalness: 0.32 }),
      glass: new MeshPhysicalMaterial({
        color: '#9ca6a8',
        roughness: 0.19,
        metalness: 0.32,
        transparent: true,
        opacity: 0.31,
        depthWrite: false,
        transmission: 0.26,
        thickness: 0.08,
        ior: 1.45,
      }),
      amber: new MeshPhysicalMaterial({
        color: '#c9a66b',
        roughness: 0.32,
        metalness: 0.38,
        emissive: '#6e4820',
        emissiveIntensity: 0.24,
      }),
      ground: new MeshPhysicalMaterial({ color: '#101216', roughness: 0.94, metalness: 0.03 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(materials).forEach((material) => material.dispose());
    },
    [materials],
  );

  const facadeBars = useMemo(
    () => Array.from({ length: 8 }, (_, index) => new Vector3(-1.72 + index * 0.49, 1.36, 1.385)),
    [],
  );
  const sideLouvers = useMemo(
    () => Array.from({ length: 9 }, (_, index) => new Vector3(-1.38, 1.28, -1.15 + index * 0.28)),
    [],
  );
  const roofRibs = useMemo(
    () => Array.from({ length: 9 }, (_, index) => new Vector3(-2.45 + index * 0.61, 2.49, -0.05)),
    [],
  );

  useFrame((_, delta) => {
    if (architecture.current) {
      const scroll = progress.current;
      const pointerX = pointer.current.x;
      const pointerY = pointer.current.y;
      architecture.current.rotation.y = MathUtils.damp(
        architecture.current.rotation.y,
        scroll * 0.18 + pointerX * 0.0349,
        5,
        delta,
      );
      architecture.current.rotation.x = MathUtils.damp(
        architecture.current.rotation.x,
        -pointerY * 0.0349,
        5,
        delta,
      );
      architecture.current.position.y = MathUtils.damp(
        architecture.current.position.y,
        scroll * 0.055,
        4,
        delta,
      );
      architecture.current.scale.setScalar(1 + scroll * 0.025);
      if (
        Math.abs(architecture.current.rotation.y - (scroll * 0.18 + pointerX * 0.0349)) > 0.0008 ||
        Math.abs(architecture.current.rotation.x + pointerY * 0.0349) > 0.0008 ||
        Math.abs(architecture.current.position.y - scroll * 0.055) > 0.0008
      )
        invalidate();
    }
    if (!hasReportedFrame.current) {
      if (gl.info.render.frame > 0) {
        hasReportedFrame.current = true;
        onReady();
      } else {
        invalidate();
      }
    }
  });

  const handlePointer = (event: ThreeEvent<PointerEvent>) => {
    const rect = gl.domElement.getBoundingClientRect();
    pointer.current.set(
      MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
      MathUtils.clamp(1 - ((event.clientY - rect.top) / rect.height) * 2, -1, 1),
      0,
    );
    invalidate();
  };
  const resetPointer = () => {
    pointer.current.set(0, 0, 0);
    invalidate();
  };

  useLayoutEffect(() => {
    const previousPosition = camera.position.clone();
    camera.position.set(7.4, 4.2, 8.15);
    camera.lookAt(0, 1.05, 0);
    return () => {
      camera.position.copy(previousPosition);
    };
  }, [camera]);

  return (
    <group onPointerMove={handlePointer} onPointerLeave={resetPointer}>
      <color attach="background" args={[new Color('#14161a')]} />
      <hemisphereLight args={['#c7d1dc', '#17191d', 1.05]} />
      <directionalLight
        position={[-4, 7, 5]}
        intensity={2.15}
        color="#d9dbe0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.00015}
      />
      <spotLight
        position={[0.1, 2.2, -0.4]}
        intensity={12}
        distance={4.5}
        angle={0.72}
        penumbra={0.9}
        color="#d6a963"
      />
      <group ref={architecture}>
        <mesh position={[0, -0.17, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[200, 200]} />
          <primitive object={materials.ground} attach="material" />
        </mesh>
        <BeveledPanel
          size={[6.35, 0.26, 4.7]}
          position={[0, 0.03, 0]}
          material={materials.darkMetal}
          bevel={0.09}
        />
        <BeveledPanel
          size={[5.92, 0.1, 4.28]}
          position={[0, 0.21, 0]}
          material={materials.ceramic}
          bevel={0.04}
        />
        <BeveledPanel
          size={[6.1, 0.2, 4.62]}
          position={[0, 2.66, -0.06]}
          material={materials.roof}
          bevel={0.08}
        />
        <BeveledPanel
          size={[5.72, 0.075, 4.22]}
          position={[0, 2.51, -0.06]}
          material={materials.darkMetal}
          bevel={0.025}
        />
        <BeveledPanel
          size={[3.84, 2.25, 0.22]}
          position={[-1.78, 1.35, -1.48]}
          material={materials.ceramic}
        />
        <BeveledPanel
          size={[0.3, 2.1, 3.25]}
          position={[-1.78, 1.34, 0.12]}
          material={materials.ceramic}
        />
        <BeveledPanel
          size={[3.42, 0.12, 3.18]}
          position={[0.05, 0.31, -0.02]}
          material={materials.satin}
          bevel={0.025}
        />
        <mesh position={[0.12, 1.35, 1.385]}>
          <boxGeometry args={[3.83, 2.05, 0.035]} />
          <primitive object={materials.glass} attach="material" />
        </mesh>
        <mesh position={[0, 1.35, -1.365]}>
          <boxGeometry args={[3.84, 2.02, 0.028]} />
          <primitive object={materials.glass} attach="material" />
        </mesh>
        <InstancedBars
          positions={facadeBars}
          size={[0.045, 2.08, 0.06]}
          material={materials.darkMetal}
        />
        <InstancedBars
          positions={sideLouvers}
          size={[0.052, 1.85, 0.12]}
          material={materials.darkMetal}
        />
        <InstancedBars positions={roofRibs} size={[0.018, 0.018, 4.3]} material={materials.satin} />
        <BeveledPanel
          size={[0.18, 2.32, 0.18]}
          position={[1.94, 1.31, 1.28]}
          material={materials.darkMetal}
        />
        <BeveledPanel
          size={[0.18, 2.32, 0.18]}
          position={[1.94, 1.31, -1.28]}
          material={materials.darkMetal}
        />
        <BeveledPanel
          size={[0.72, 0.07, 0.24]}
          position={[0.2, 0.48, 0.38]}
          material={materials.amber}
          bevel={0.025}
        />
        <BeveledPanel
          size={[0.58, 0.04, 0.18]}
          position={[0.22, 0.54, 0.38]}
          material={materials.amber}
          bevel={0.012}
        />
      </group>
    </group>
  );
}

export default function PavilionScene({ active, onReady, onFailure }: PavilionSceneProps) {
  const progress = useRef(0);
  const pointer = useRef(new Vector3());
  const onReadyRef = useRef(onReady);
  const onFailureRef = useRef(onFailure);
  const canvasRef = useRef<RootState | null>(null);

  useEffect(() => {
    onReadyRef.current = onReady;
    onFailureRef.current = onFailure;
  }, [onFailure, onReady]);

  useEffect(() => {
    if (!canvasRef.current) return;
    canvasRef.current.setFrameloop(active ? 'demand' : 'never');
    if (active) canvasRef.current.invalidate();
  }, [active]);

  useEffect(() => {
    const visibility = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const running = active && !document.hidden;
      canvas.setFrameloop(running ? 'demand' : 'never');
      if (running) canvas.invalidate();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, [active]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.pavilion-art');
    if (!root) return;
    const media = gsap.matchMedia();
    media.add('(min-width: 1200px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.to(progress, {
        current: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: root,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.5,
          onUpdate: () => canvasRef.current?.invalidate(),
        },
      });
    });
    return () => media.revert();
  }, []);

  const handleCreated = useCallback(
    (state: RootState) => {
      const canvas = state.gl.domElement;
      const contextLost = (event: Event) => {
        event.preventDefault();
        onFailureRef.current();
      };
      canvas.addEventListener('webglcontextlost', contextLost);
      canvas.addEventListener('webglcontextrestored', () => state.invalidate(), { once: true });
      canvasRef.current = state;
      state.setFrameloop(active ? 'demand' : 'never');
      if (active) state.invalidate();
    },
    [active],
  );

  return (
    <SceneErrorBoundary onFailure={onFailure}>
      <Canvas
        className="pavilion-canvas"
        camera={{ position: [7.4, 4.2, 8.15], fov: 35, near: 0.1, far: 80 }}
        dpr={[1, 1.5]}
        frameloop={active ? 'demand' : 'never'}
        shadows
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
          failIfMajorPerformanceCaveat: true,
        }}
        fallback={null}
        onCreated={handleCreated}
        aria-hidden="true"
      >
        <PavilionModel onReady={() => onReadyRef.current()} progress={progress} pointer={pointer} />
      </Canvas>
    </SceneErrorBoundary>
  );
}
