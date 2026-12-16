export interface SealVisualAnalysis {
  detectedRedCluster: boolean;
  redPixelRatioPercent: number;
  lowerRightRatioPercent: number;
  observationText: string;
}

/**
 * 纯浏览器端 Canvas 红色印章像素簇快速预检：
 * 即使仅配置 DeepSeek 纯文本 API（无外置 Vision 模型），上传表单图片也能自动完成红章像素初筛提示。
 */
export async function analyzeSealImageInBrowser(dataUrl: string): Promise<SealVisualAnalysis> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          detectedRedCluster: false,
          redPixelRatioPercent: 0,
          lowerRightRatioPercent: 0,
          observationText: '浏览器无法读取图像像素，已标记为待人工核验公章。',
        });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);
      let redCount = 0;
      let lowerRightRed = 0;
      const total = width * height;
      let lowerRightTotal = 0;

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const isLowerRight = x >= width * 0.48 && y >= height * 0.5;
          if (isLowerRight) lowerRightTotal++;
          const isStampRed = r > 145 && r - g > 48 && r - b > 48 && g < 140 && b < 140;
          if (isStampRed) {
            redCount++;
            if (isLowerRight) lowerRightRed++;
          }
        }
      }

      const redRatio = Number(((redCount / Math.max(1, total)) * 100).toFixed(2));
      const lrRatio = Number(((lowerRightRed / Math.max(1, lowerRightTotal)) * 100).toFixed(2));
      const detected = redRatio >= 0.35 || lrRatio >= 0.6;
      const observationText = detected
        ? `浏览器 Canvas 预检：检测到疑似红色印章像素簇（全页红区 ${redRatio}%，右下签章区 ${lrRatio}%）；印章文字与真伪需配合视觉模型或人工核验。`
        : `浏览器 Canvas 预检：未检测到明显红色印章像素簇（全页红区 ${redRatio}%），疑似未盖红章或为黑白复印件，建议人工复核。`;

      resolve({
        detectedRedCluster: detected,
        redPixelRatioPercent: redRatio,
        lowerRightRatioPercent: lrRatio,
        observationText,
      });
    };
    img.onerror = () =>
      resolve({
        detectedRedCluster: false,
        redPixelRatioPercent: 0,
        lowerRightRatioPercent: 0,
        observationText: '图像加载失败，公章状态标记为未知待核实。',
      });
    img.src = dataUrl;
  });
}
