// ============================
// OCR
// ============================

let worker = null;


// ============================
// CONFIGURACIÓN OCR
// ============================

const ROI_WIDTH = 260;
const ROI_HEIGHT = 150;
const OCR_SCALE = 2;


// ============================
// INICIAR OCR
// ============================

async function iniciarOCR() {

  try {

    estado.textContent =
      'Creando OCR...';

    worker =
      await Tesseract.createWorker(
        'eng',
        1,
        {

          workerPath:
            './worker.min.js',

          corePath:
            './',

          langPath:
            './',

          gzip:
            true,

          logger: mensaje => {

            console.log(mensaje);

            if (mensaje.status) {

              estado.textContent =
                mensaje.status +
                (
                  mensaje.progress
                    ? ` ${Math.round(
                        mensaje.progress * 100
                      )}%`
                    : ''
                );

            }

          }

        }
      );


      await worker.setParameters({
  tessedit_char_whitelist: '0123456789'
});

    console.log(
      'OCR LISTO'
    );

    estado.textContent =
      'OCR listo';

  } catch (error) {

    console.error(
      'ERROR OCR:',
      error
    );

    estado.textContent =
      'Error OCR: ' +
      error.message;

  }

}




// ============================
// EXTRAER ROI
// ============================

function obtenerROI() {

  const videoWidth =
    video.videoWidth;

  const videoHeight =
    video.videoHeight;


  const x =
    (videoWidth - ROI_WIDTH) / 2;

  const y =
    (videoHeight - ROI_HEIGHT) / 2;


  // Canvas pequeño
  const canvasOriginal =
    document.createElement('canvas');

  canvasOriginal.width =
    ROI_WIDTH;

  canvasOriginal.height =
    ROI_HEIGHT;


  const ctxOriginal =
    canvasOriginal.getContext('2d');


  ctxOriginal.drawImage(

    video,

    x,
    y,

    ROI_WIDTH,
    ROI_HEIGHT,

    0,
    0,

    ROI_WIDTH,
    ROI_HEIGHT

  );


  // ============================
  // CANVAS GRANDE
  // ============================

  canvas.width =
    ROI_WIDTH * OCR_SCALE;

  canvas.height =
    ROI_HEIGHT * OCR_SCALE;


  const ctx =
    canvas.getContext('2d');


  ctx.imageSmoothingEnabled =
    false;


  // ============================
  // ESCALAR
  // ============================

  ctx.drawImage(

    canvasOriginal,

    0,
    0,

    ROI_WIDTH,
    ROI_HEIGHT,

    0,
    0,

    canvas.width,
    canvas.height

  );


  // ============================
  // GRISES + CONTRASTE
  // ============================

  const imagen =
    ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );


  const datos =
    imagen.data;


  for (
    let i = 0;
    i < datos.length;
    i += 4
  ) {

    const r =
      datos[i];

    const g =
      datos[i + 1];

    const b =
      datos[i + 2];


    let gris =
      0.299 * r +
      0.587 * g +
      0.114 * b;


   // Aumentar contraste
gris =
  ((gris - 128) * 2.2) + 128;


// Convertir a blanco y negro
gris =
  gris > 150
    ? 255
    : 0;


    gris =
      Math.max(
        0,
        Math.min(
          255,
          gris
        )
      );


    datos[i] =
      gris;

    datos[i + 1] =
      gris;

    datos[i + 2] =
      gris;

  }


 ctx.putImageData(
  imagen,
  0,
  0
);

/*
// ============================
// ZONAS ID Y DORSAL
// ============================

const ctxGuia =
  canvas.getContext('2d');

ctxGuia.lineWidth = 4;

// ID
ctxGuia.strokeStyle = 'red';

ctxGuia.strokeRect(
  25,
  0,
  460,
  150
);

// DORSAL
ctxGuia.strokeStyle = 'blue';

ctxGuia.strokeRect(
  25,
  150,
  460,
  159
);

*/
  return canvas;

}

// ============================
// OBTENER ZONAS ID Y DORSAL
// ============================

function obtenerZonasOCR(canvas) {

  // Zona ID
  const zonaID =
    document.createElement('canvas');

  zonaID.width = 460;
  zonaID.height = 150;

  const ctxID =
    zonaID.getContext('2d');

  ctxID.drawImage(
    canvas,
    25,
    0,
    460,
    150,
    0,
    0,
    460,
    150
  );


  // Zona DORSAL
  const zonaDorsal =
    document.createElement('canvas');

  zonaDorsal.width = 460;
  zonaDorsal.height = 159;

  const ctxDorsal =
    zonaDorsal.getContext('2d');

  ctxDorsal.drawImage(
    canvas,
    25,
    150,
    460,
    159,
    0,
    0,
    460,
    159
  );


  return {
    zonaID,
    zonaDorsal
  };
}