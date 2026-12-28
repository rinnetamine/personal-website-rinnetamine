/** What the 3D scene and the HTML on top of it share. Kept out of React, because it changes every frame. */
import * as THREE from 'three';
import type { GadgetId } from '../store';

/** Where a control sits: centre and size in the device's own millimetres, X right, Y up the desk, Z towards the eye. */
export type Box = [x: number, y: number, z: number, w: number, h: number, d: number];
export interface Hit { el: HTMLElement; box: Box; faces?: [number, number, number]; device: string; part?: string }

export const rig = {
  hits: new Set<Hit>(),
  /** Something changed, so the next frame is drawn. */
  dirty: true,
  /** The desk behind a held device changed too. */
  desk: true,
  /** 3: everything. 2: plain shadows. 1: also cheaper glass. 0: also fewer pixels. */
  quality: 3,
  /** Set to keep the quality where it is. */
  fixed: false,
  /** Fetches the full detail of a device, and which ones have it. */
  detail: (_id: GadgetId) => {},
  details: new Set<GadgetId>(),
  /** A device that moves a little by itself, how far in the scene's millimetres, and since when. */
  hint: null as { id: GadgetId; x: number; z: number; from: number } | null,
  frames: 0,
  ready: false,
  /** Where a point of the screen lies on a flat part of the device in hand, from 0 to 1 across it. */
  touch: (_x: number, _y: number, _part: string): [x: number, y: number] | null => null,
  /** Whether a point of the screen lies on the device in hand. */
  onDevice: (_x: number, _y: number): boolean => false,
};

/** From the device's millimetres to the scene, where Y is up. */
export const toScene = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
