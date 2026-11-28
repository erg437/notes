// Run English handwriting recognition in a worker. Only public model files are fetched.
import { pipeline, env, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let reader;

self.onmessage = async function ({ data }) {
  try {
    if (!reader) {
      reader = pipeline('image-to-text', 'Xenova/trocr-small-handwritten', {
        dtype: 'q8',
        device: 'wasm',
        revision: '02bea33ca09a70e2e2d91140a7e6e1a729606a5b',
        progress_callback: function (event) {
          if (event.status === 'progress') self.postMessage({ progress: Math.ceil(event.progress), id: data.id });
        }
      }).catch(function (error) { reader = null; throw error; });
    }
    const recogniser = await reader;
    const images = data.lines.map(line => new RawImage(line.data, line.width, line.height, 3));
    const readings = [];
    for (const image of images) {
      const result = await recogniser(image, {
        max_new_tokens: 96,
        num_beams: data.alternate ? 6 : 4,
        num_return_sequences: data.alternate ? 3 : 2
      });
      readings.push([...new Set(result.map(entry => entry.generated_text?.trim()).filter(Boolean))]);
    }
    const first = readings.map(options => options[0] || '');
    const candidates = [first.filter(Boolean).join('\n')];
    readings.forEach((options, index) => {
      for (const value of options.slice(1)) {
        if (candidates.length >= 7) break;
        const alternative = [...first];
        alternative[index] = value;
        candidates.push(alternative.filter(Boolean).join('\n'));
      }
    });
    self.postMessage({ id: data.id, candidates: [...new Set(candidates.filter(Boolean))], lines: readings });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
};
