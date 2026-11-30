// ============================
// OCR
// ============================

let worker = null;

// ============================
// CONFIGURACIÓN OCR
// ============================

const ALTURA_ZONA = 160;
const RELLENO_ZONA = 16;
const CONTRASTE = 1.4;

// ============================
// INICIAR OCR
// ============================

async function iniciarOCR() {

  try {

    estado.textContent = 'Creando OCR...';

    worker = await Tesseract.createWorker('eng', 1, {

      workerPath: './worker.min.js',
      corePath: './',
      langPath: './',
      gzip: true,

      logger: mensaje => {

        console.log(mensaje);

        if (mensaje.status) {

          estado.textContent =
            mensaje.status +
            (
              mensaje.progress
                ? ` ${Math.round(mensaje.progress * 100)}%`
                : ''
            );

        }

      }

    });

    await worker.setParameters({
      tessedit_pageseg_mode: '7',
      tessedit_char_whitelist: '0123456789'
    });

    console.log('OCR LISTO');

    estado.textContent = 'OCR listo';

  } catch (error) {

    console.error('ERROR OCR:', error);

    estado.textContent =
      'Error OCR: ' + error.message;

  }

}

// ============================
// EXTRAER ROI
// ============================

function activarArrastre() {

  ['roiID', 'roiDorsal'].forEach(id => {

    const caja =
      document.getElementById(id);

    let arrastrando = false;
    let offsetX = 0;
    let offsetY = 0;

    caja.addEventListener(
      'pointerdown',
      evento => {

        arrastrando = true;

        const rect =
          caja.getBoundingClientRect();

        offsetX =
          evento.clientX - rect.left;

        offsetY =
          evento.clientY - rect.top;

        caja.setPointerCapture(
          evento.pointerId
        );

        evento.preventDefault();

      }
    );

    caja.addEventListener(
      'pointermove',
      evento => {

        if (!arrastrando) {
          return;
        }

        const contenedor =
          document
            .getElementById('contenedor')
            .getBoundingClientRect();

        const x =
          evento.clientX -
          contenedor.left -
          offsetX;

        const y =
          evento.clientY -
          contenedor.top -
          offsetY;

        caja.style.left =
          Math.max(
            0,
            Math.min(
              x,
              contenedor.width -
                caja.offsetWidth
            )
          ) + 'px';

        caja.style.top =
          Math.max(
            0,
            Math.min(
              y,
              contenedor.height -
                caja.offsetHeight
            )
          ) + 'px';

      }
    );

    const soltar = () => {
      arrastrando = false;
    };

    caja.addEventListener(
      'pointerup',
      soltar
    );

    caja.addEventListener(
      'pointercancel',
      soltar
    );

  });

}

function umbralOtsu(grises) {

  const histograma =
    new Array(256).fill(0);

  grises.forEach(valor => {
    histograma[valor]++;
  });

  const total = grises.length;

  let suma = 0;

  for (let t = 0; t < 256; t++) {
    suma += t * histograma[t];
  }

  let pesoFondo = 0;
  let sumaFondo = 0;
  let mejorUmbral = 127;
  let mejorVarianza = -1;

  for (let t = 0; t < 256; t++) {

    pesoFondo += histograma[t];

    if (pesoFondo === 0) {
      continue;
    }

    const pesoFrente =
      total - pesoFondo;

    if (pesoFrente === 0) {
      break;
    }

    sumaFondo += t * histograma[t];

    const mediaFondo =
      sumaFondo / pesoFondo;

    const mediaFrente =
      (suma - sumaFondo) / pesoFrente;

    const varianza =
      pesoFondo *
      pesoFrente *
      Math.pow(
        mediaFondo - mediaFrente,
        2
      );

    if (varianza > mejorVarianza) {
      mejorVarianza = varianza;
      mejorUmbral = t;
    }

  }

  return mejorUmbral;

}

function obtenerZona(idCaja, binarizar) {

  const caja =
    document.getElementById(idCaja);

  const cajaRect =
    caja.getBoundingClientRect();

  const videoRect =
    video.getBoundingClientRect();

  const escalaX =
    video.videoWidth / videoRect.width;

  const escalaY =
    video.videoHeight / videoRect.height;

  const x =
    Math.max(
      0,
      Math.min(
        Math.round(
          (cajaRect.left - videoRect.left) *
          escalaX
        ),
        video.videoWidth - 1
      )
    );

  const y =
    Math.max(
      0,
      Math.min(
        Math.round(
          (cajaRect.top - videoRect.top) *
          escalaY
        ),
        video.videoHeight - 1
      )
    );

  const ancho =
    Math.max(
      1,
      Math.min(
        Math.round(
          cajaRect.width * escalaX
        ),
        video.videoWidth - x
      )
    );

  const alto =
    Math.max(
      1,
      Math.min(
        Math.round(
          cajaRect.height * escalaY
        ),
        video.videoHeight - y
      )
    );

  const escalaZona =
    ALTURA_ZONA / alto;

  const recorte =
    document.createElement('canvas');

  recorte.width =
    Math.max(
      1,
      Math.round(ancho * escalaZona)
    );

  recorte.height = ALTURA_ZONA;

  const ctx =
    recorte.getContext('2d');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(
    video,
    x,
    y,
    ancho,
    alto,
    0,
    0,
    recorte.width,
    recorte.height
  );

  const imagen =
    ctx.getImageData(
      0,
      0,
      recorte.width,
      recorte.height
    );

  const datos = imagen.data;

  const grises =
    new Uint8ClampedArray(
      datos.length / 4
    );

  let suma = 0;

  for (
    let i = 0, j = 0;
    i < datos.length;
    i += 4, j++
  ) {

    let gris =
      0.299 * datos[i] +
      0.587 * datos[i + 1] +
      0.114 * datos[i + 2];

    gris =
      (gris - 128) * CONTRASTE + 128;

    grises[j] = gris;

    suma += gris;

  }

  const media =
    suma / grises.length;

  const invertir = media < 128;

  const procesados =
    new Uint8ClampedArray(
      grises.length
    );

  for (
    let j = 0;
    j < grises.length;
    j++
  ) {

    procesados[j] =
      invertir
        ? 255 - grises[j]
        : grises[j];

  }

  const umbral =
    binarizar
      ? umbralOtsu(procesados)
      : 0;

  for (
    let i = 0, j = 0;
    i < datos.length;
    i += 4, j++
  ) {

    const gris =
      binarizar
        ? procesados[j] > umbral
          ? 255
          : 0
        : procesados[j];

    datos[i] = gris;
    datos[i + 1] = gris;
    datos[i + 2] = gris;

  }

  ctx.putImageData(imagen, 0, 0);

  const zona =
    document.createElement('canvas');

  zona.width =
    recorte.width +
    RELLENO_ZONA * 2;

  zona.height =
    recorte.height +
    RELLENO_ZONA * 2;

  const ctxZona =
    zona.getContext('2d');

  ctxZona.fillStyle = '#fff';

  ctxZona.fillRect(
    0,
    0,
    zona.width,
    zona.height
  );

  ctxZona.drawImage(
    recorte,
    RELLENO_ZONA,
    RELLENO_ZONA
  );

  return zona;

}

activarArrastre();
