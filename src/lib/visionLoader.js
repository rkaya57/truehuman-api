let modelPromise;

const wasmRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const handModel = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const faceModel = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';

export function loadVisionModels() {
  if (!modelPromise) {
    modelPromise = createModels();
  }
  return modelPromise;
}

async function createModels() {
  const { FilesetResolver, HandLandmarker, FaceLandmarker } = await import('@mediapipe/tasks-vision');
  const vision = await FilesetResolver.forVisionTasks(wasmRoot);

  const handLandmarker = await createWithDelegate(async (delegate) => HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: handModel,
      delegate
    },
    runningMode: 'VIDEO',
    numHands: 1
  }));

  const faceLandmarker = await createWithDelegate(async (delegate) => FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: faceModel,
      delegate
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: false
  }));

  return { handLandmarker, faceLandmarker };
}

async function createWithDelegate(factory) {
  try {
    return await factory('GPU');
  } catch {
    return factory('CPU');
  }
}
