import { WakeUpCamera } from '../native/cameraNative.js';

/** Android needs real screen pixels. */
function box(element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  const scale = window.devicePixelRatio;
  return { x: left * scale, y: top * scale, width: width * scale, height: height * scale };
}

/** Shows the camera over [element]. mode is photo, barcode or squat. With ask, Android may show its permission question. */
export const startCamera = (element, { mode, front, ask }) => WakeUpCamera.startCamera({ ...box(element), mode, front, ask });
export const moveCamera = (element) => WakeUpCamera.moveCamera(box(element));
export const stopCamera = () => WakeUpCamera.stopCamera();
export const setTorch = (on) => WakeUpCamera.setTorch({ on });

/** Calls onCode with the text of every code the camera sees. Returns a function that ends it. */
export function watchCodes(onCode) {
  const listener = WakeUpCamera.addListener('barcodeFound', ({ value }) => onCode(value));
  return () => listener.then((handle) => handle.remove());
}

/** Calls onSquat with { state, count }. state is hidden, standing or down. Returns a function that ends it. */
export function watchSquats(onSquat) {
  const listener = WakeUpCamera.addListener('squat', onSquat);
  return () => listener.then((handle) => handle.remove());
}

/** Keeps a new reference photo on the phone: { photoId, image }. */
export const savePhoto = () => WakeUpCamera.savePhoto();
export const readPhoto = async (photoId) => (await WakeUpCamera.getPhoto({ photoId })).image;
/** How much the camera picture looks like the reference photo, from 0 to 1. */
export const comparePhoto = async (photoId) => (await WakeUpCamera.comparePhoto({ photoId })).similarity;
/** Takes a photo and tells what is in it: [{ name, score }], the surest first. */
export const findItems = async () => (await WakeUpCamera.findItems()).items;
