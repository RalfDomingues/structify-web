import * as THREE from 'three';

export function criarTexturaParedeEditor(
  madeira: boolean,
  comprimento: number,
  altura: number,
  anisotropia = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const contexto = canvas.getContext('2d');
  if (!contexto) return new THREE.CanvasTexture(canvas);

  if (madeira) desenharTexturaMadeira(contexto);
  else desenharTexturaAlvenaria(contexto);

  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.repeat.set(comprimento / (madeira ? 0.8 : 1.6), altura / (madeira ? 1 : 0.8));
  textura.anisotropy = anisotropia;
  return textura;
}

function desenharTexturaMadeira(contexto: CanvasRenderingContext2D): void {
  contexto.fillStyle = '#c58d58';
  contexto.fillRect(0, 0, 512, 256);
  contexto.strokeStyle = '#9a683f';
  contexto.lineWidth = 5;
  for (let x = 0; x <= 512; x += 128) {
    contexto.beginPath();
    contexto.moveTo(x, 0);
    contexto.lineTo(x, 256);
    contexto.stroke();
  }
  contexto.strokeStyle = '#d8aa78';
  contexto.lineWidth = 2;
  for (let y = 24; y < 256; y += 48) {
    contexto.beginPath();
    contexto.moveTo(4, y);
    contexto.bezierCurveTo(140, y - 5, 300, y + 6, 508, y - 2);
    contexto.stroke();
  }
  contexto.strokeStyle = '#a87549';
  contexto.lineWidth = 2;
  contexto.strokeRect(1, 1, 510, 254);
}

function desenharTexturaAlvenaria(contexto: CanvasRenderingContext2D): void {
  contexto.fillStyle = '#cbb091';
  contexto.fillRect(0, 0, 512, 256);
  contexto.strokeStyle = '#a78c70';
  contexto.lineWidth = 4;
  for (let y = 0, fiada = 0; y <= 256; y += 64, fiada++) {
    contexto.beginPath();
    contexto.moveTo(0, y);
    contexto.lineTo(512, y);
    contexto.stroke();
    for (let x = (fiada % 2) * 64; x <= 512; x += 128) {
      contexto.beginPath();
      contexto.moveTo(x, y);
      contexto.lineTo(x, y + 64);
      contexto.stroke();
    }
  }
}
