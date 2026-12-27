# ocr/：擴視機「唸出來」用的文字辨識

全部在使用者的手機裡執行，不連到任何辨識服務。第一次按「唸出來」時才下載，之後存在手機裡。

| 檔案 | 來源 | 授權 |
| --- | --- | --- |
| `ort.js`、`ort-wasm.js`、`ort-wasm.wasm` | [onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.31.1（`ort.wasm.min.mjs`、`ort-wasm-simd-threaded.mjs`、`ort-wasm-simd-threaded.wasm`，只改了檔名） | MIT |
| `esearch-ocr.js` | [esearch-ocr](https://github.com/xushengfeng/eSearch-OCR) 8.5.2 | Apache-2.0 |
| `det.onnx` | PaddleOCR 文字偵測模型（eSearch-OCR 4.0.0 發行版的 `ppocr_v6_tiny.zip` 裡的 `ppocr6_tiny_det.onnx`） | Apache-2.0 |
| `rec.onnx`、`dict.txt` | PaddleOCR PP-OCRv5 mobile 文字辨識模型與字典（同發行版的 `ppocr_v5_mobile.zip`），支援繁體、簡體、英文、數字 | Apache-2.0 |
| `worker.js` | 本專案：下載上面的檔案、辨識、排出閱讀順序 | — |

換模型時請換檔名（例如 `rec2.onnx`），因為這幾個大檔案在手機裡是永久快取、不會重新下載。
