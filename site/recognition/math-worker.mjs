// Based on ink-on 0.1.0, copyright 2025 kimseungdae, Apache-2.0.
// Source: https://github.com/kimseungdae/ink-on/tree/2585994ee11fe2ed98065c555c4aae8ee9096209
// Adapted for same-origin ONNX Runtime in Mathpad. See INK-ON-LICENSE.txt.
import * as ort from "./ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = true;
ort.env.wasm.wasmPaths = new URL("./", self.location.href).href;
const REPEAT_LIMIT = 3;
const NUMBER_MODE_ALLOWED = new Set([
    0,
    1,
    2,
    4,
    5,
    6,
    8,
    9,
    10,
    11,
    12,
    13,
    14,
    15,
    16,
    17,
    18,
    19,
    20,
    22,
    50,
    53,
    69,
    78,
    82,
    83,
    110,
    112
]);
let encoderSession = null;
let decoderSession = null;
async function fetchModel(url) {
    const DB_NAME = "math-handwrite-models";
    const STORE = "onnx-models";
    try {
        const db = await new Promise((resolve, reject)=>{
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = ()=>req.result.createObjectStore(STORE);
            req.onsuccess = ()=>resolve(req.result);
            req.onerror = ()=>reject(req.error);
        });
        const cached = await new Promise((resolve, reject)=>{
            const tx = db.transaction(STORE, "readonly");
            const req = tx.objectStore(STORE).get(url);
            req.onsuccess = ()=>resolve(req.result);
            req.onerror = ()=>reject(req.error);
        });
        if (cached) return cached;
        const buf = await (await fetch(url)).arrayBuffer();
        await new Promise((resolve, reject)=>{
            const tx = db.transaction(STORE, "readwrite");
            const req = tx.objectStore(STORE).put(buf, url);
            req.onsuccess = ()=>resolve();
            req.onerror = ()=>reject(req.error);
        });
        return buf;
    } catch  {
        return (await fetch(url)).arrayBuffer();
    }
}
async function handleInit(msg) {
    try {
        const [encBuf, decBuf] = await Promise.all([
            fetchModel(msg.encoderUrl),
            fetchModel(msg.decoderUrl)
        ]);
        const opts = {
            executionProviders: [
                msg.executionProvider
            ]
        };
        try {
            [encoderSession, decoderSession] = await Promise.all([
                ort.InferenceSession.create(encBuf, opts),
                ort.InferenceSession.create(decBuf, opts)
            ]);
        } catch  {
            const fallback = {
                executionProviders: [
                    "wasm"
                ]
            };
            [encoderSession, decoderSession] = await Promise.all([
                ort.InferenceSession.create(encBuf, fallback),
                ort.InferenceSession.create(decBuf, fallback)
            ]);
        }
        self.postMessage({
            type: "init-done"
        });
    } catch (err) {
        self.postMessage({
            type: "init-error",
            error: String(err)
        });
    }
}
function logSoftmax(logits, offset, size) {
    const result = new Float64Array(size);
    let max = -Infinity;
    for(let i = 0; i < size; i++){
        const v = logits[offset + i];
        if (v > max) max = v;
    }
    let sumExp = 0;
    for(let i = 0; i < size; i++){
        sumExp += Math.exp(logits[offset + i] - max);
    }
    const logSumExp = Math.log(sumExp);
    for(let i = 0; i < size; i++){
        result[i] = logits[offset + i] - max - logSumExp;
    }
    return result;
}
function applyModeMask(logProbs, vocabSize, allowed) {
    if (!allowed) return;
    for(let i = 0; i < vocabSize; i++){
        if (!allowed.has(i)) {
            logProbs[i] = -Infinity;
        }
    }
}
function topK(arr, k) {
    const indices = Array.from({
        length: arr.length
    }, (_, i)=>i);
    indices.sort((a, b)=>(arr[b] ?? 0) - (arr[a] ?? 0));
    return indices.slice(0, k);
}
async function runDecoder(ids, encFeatures, encMask) {
    const inputIds = new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [
        1,
        ids.length
    ]);
    const res = await decoderSession.run({
        encoder_features: encFeatures,
        encoder_mask: encMask,
        input_ids: inputIds
    });
    inputIds.dispose();
    const logits = res["logits"].data.slice();
    res["logits"].dispose();
    return logits;
}
async function handleRecognize(msg) {
    try {
        const t0 = performance.now();
        const pixelValues = new ort.Tensor("float32", msg.tensor, [
            1,
            1,
            msg.height,
            msg.width
        ]);
        const pixelMask = new ort.Tensor("bool", msg.mask, [
            1,
            msg.maskHeight,
            msg.maskWidth
        ]);
        const encResult = await encoderSession.run({
            pixel_values: pixelValues,
            pixel_mask: pixelMask
        });
        pixelValues.dispose();
        pixelMask.dispose();
        const encFeatures = encResult["encoder_features"];
        const encMask = encResult["encoder_mask"];
        const t1 = performance.now();
        const { sos, eos, pad, vocabSize, beamWidth, maxSteps, mode } = msg;
        const allowedTokens = mode === "number" ? NUMBER_MODE_ALLOWED : null;
        let candidates;
        if (beamWidth <= 1) {
            const ids = [
                sos
            ];
            let repeatCount = 0;
            let lastToken = -1;
            for(let step = 0; step < maxSteps; step++){
                const logits = await runDecoder(ids, encFeatures, encMask);
                const offset = (ids.length - 1) * vocabSize;
                const logProbs = logSoftmax(logits, offset, vocabSize);
                applyModeMask(logProbs, vocabSize, allowedTokens);
                logProbs[sos] = logProbs[pad] = -Infinity;
                let maxVal = -Infinity;
                let maxIdx = 0;
                for(let i = 0; i < vocabSize; i++){
                    if (logProbs[i] > maxVal) {
                        maxVal = logProbs[i];
                        maxIdx = i;
                    }
                }
                if (maxIdx === eos) break;
                if (maxIdx === lastToken) {
                    repeatCount++;
                    if (repeatCount >= REPEAT_LIMIT) break;
                } else {
                    repeatCount = 0;
                }
                lastToken = maxIdx;
                ids.push(maxIdx);
            }
            candidates = [
                {
                    ids: ids.slice(1),
                    logProb: 0
                }
            ];
        } else {
            let beams = [
                {
                    logProb: 0,
                    ids: [
                        sos
                    ],
                    finished: false
                }
            ];
            for(let step = 0; step < maxSteps; step++){
                const allCandidates = [];
                for (const beam of beams){
                    if (beam.finished) {
                        allCandidates.push(beam);
                        continue;
                    }
                    const logits = await runDecoder(beam.ids, encFeatures, encMask);
                    const offset = (beam.ids.length - 1) * vocabSize;
                    const logProbs = logSoftmax(logits, offset, vocabSize);
                    applyModeMask(logProbs, vocabSize, allowedTokens);
                    logProbs[sos] = logProbs[pad] = -Infinity;
                    if (beam.ids.length === 1) logProbs[eos] = -Infinity;
                    const topIndices = topK(logProbs, beamWidth * 2);
                    for (const idx of topIndices){
                        if (!Number.isFinite(logProbs[idx])) continue;
                        const newLogProb = beam.logProb + logProbs[idx];
                        if (idx === eos) {
                            allCandidates.push({
                                logProb: newLogProb,
                                ids: beam.ids,
                                finished: true
                            });
                        } else {
                            const ids = beam.ids;
                            let rCount = 0;
                            for(let j = ids.length - 1; j >= 1; j--){
                                if (ids[j] === idx) rCount++;
                                else break;
                            }
                            if (rCount < REPEAT_LIMIT) {
                                allCandidates.push({ logProb: newLogProb, ids: [...beam.ids, idx], finished: false });
                            }
                        }
                    }
                }
                if (!allCandidates.length) break;
                allCandidates.sort((a, b)=>b.logProb / Math.max(b.ids.length, 1) - a.logProb / Math.max(a.ids.length, 1));
                beams = allCandidates.slice(0, beamWidth);
                if (beams.every((b)=>b.finished)) break;
            }
            const completed = beams.filter((b)=>b.finished);
            const sorted = (completed.length > 0 ? completed : beams).sort((a, b)=>b.logProb / Math.max(b.ids.length, 1) - a.logProb / Math.max(a.ids.length, 1));
            candidates = sorted.slice(0, beamWidth).map((b)=>({
                    ids: b.ids.slice(1),
                    logProb: b.logProb
                }));
        }
        encFeatures.dispose();
        encMask.dispose();
        const t2 = performance.now();
        self.postMessage({
            type: "recognize-done",
            id: msg.id,
            candidates,
            encoderMs: Math.round(t1 - t0),
            decoderMs: Math.round(t2 - t1),
            totalMs: Math.round(t2 - t0)
        });
    } catch (err) {
        self.postMessage({
            type: "recognize-error",
            id: msg.id,
            error: String(err)
        });
    }
}
self.onmessage = (e)=>{
    const msg = e.data;
    if (msg.type === "init") handleInit(msg);
    else if (msg.type === "recognize") handleRecognize(msg);
};
