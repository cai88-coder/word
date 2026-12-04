// 单词美音复习 · 拍照识别文字（在手机本机运行，照片不上传）
// 识别引擎：tesseract.js-core 7.0.0（Apache-2.0），英文模型：tessdata_fast eng（Apache-2.0）
'use strict';
let api = null, mod = null, ready = null;

// 判断手机是否支持 WebAssembly SIMD（iOS 16.4 以上支持，速度更快）
const SIMD_TEST = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
const hasSimd = () => { try { return WebAssembly.validate(SIMD_TEST); } catch (e) { return false; } };

function init() {
  if (ready) return ready;
  ready = (async () => {
    post({type: 'stage', stage: 'engine'});
    importScripts(hasSimd() ? 'tesseract-core-simd-lstm.js' : 'tesseract-core-lstm.js');
    mod = await TesseractCore();
    post({type: 'stage', stage: 'model'});
    const r = await fetch('eng.traineddata');
    if (!r.ok) throw new Error('识别模型下载失败（HTTP ' + r.status + '）');
    mod.FS.writeFile('eng.traineddata', new Uint8Array(await r.arrayBuffer()));
    api = new mod.TessBaseAPI();
    if (api.Init(null, 'eng')) throw new Error('识别引擎启动失败');
    post({type: 'stage', stage: 'ready'});
  })();
  ready.catch(() => { ready = null; });
  return ready;
}
function post(m) { self.postMessage(m); }

self.onmessage = async e => {
  const {id, cmd, img} = e.data || {};
  try {
    await init();
    if (cmd === 'init') { post({id, ok: true}); return; }
    if (cmd === 'rec') {
      mod.FS.writeFile('/input', new Uint8Array(img));
      api.SetImageFile();
      const text = api.GetUTF8Text();
      const conf = api.MeanTextConf();
      let tsv = '';
      try { tsv = api.GetTSVText(0); } catch (e) {} // 每个词的位置和可信度，用来删乱码
      api.Clear();
      post({id, ok: true, text, conf, tsv});
      return;
    }
  } catch (err) {
    post({id, ok: false, err: String((err && err.message) || err)});
  }
};
