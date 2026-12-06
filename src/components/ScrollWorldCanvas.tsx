import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createParksmartDiorama, type DioramaController } from '../three/dioramaBuilder';
import { SCENE_CHAPTERS } from '../three/sceneConfig';

gsap.registerPlugin(ScrollTrigger);

interface ScrollWorldCanvasProps {
  scrollTrackRef: React.RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
  steppedSceneIndex: number;
  onProgressChange: (progress: number) => void;
  onReady: () => void;
}

export function ScrollWorldCanvas({
  scrollTrackRef,
  reducedMotion,
  steppedSceneIndex,
  onProgressChange,
  onReady,
}: ScrollWorldCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<DioramaController | null>(null);
  const onProgressRef = useRef(onProgressChange);
  const onReadyRef = useRef(onReady);

  onProgressRef.current = onProgressChange;
  onReadyRef.current = onReady;

  // Mount WebGL canvas once (isolated ref container — never torn down by React state updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = createParksmartDiorama(container, () => {
      onReadyRef.current();
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync reduced motion & stepped scene index
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.setReducedMotion(reducedMotion);
    if (reducedMotion) {
      controller.jumpToScene(steppedSceneIndex);
      onProgressRef.current(SCENE_CHAPTERS[steppedSceneIndex]?.progress ?? 0);
    }
  }, [reducedMotion, steppedSceneIndex]);

  // GSAP ScrollTrigger scrub driving camera progress continuously
  useEffect(() => {
    if (reducedMotion) return;
    const trackEl = scrollTrackRef.current;
    if (!trackEl) return;

    const proxy = { p: 0 };
    const tween = gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: trackEl,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.65,
        onUpdate: (self) => {
          controllerRef.current?.setProgress(self.progress);
          onProgressRef.current(self.progress);
        },
      },
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [reducedMotion, scrollTrackRef]);

  return (
    <div
      ref={mountRef}
      data-testid="parksmart-3d-canvas"
      className="h-full w-full"
      aria-label="Interactive 3D college bike parking diorama"
    />
  );
}
