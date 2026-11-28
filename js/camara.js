// ============================
// ELEMENTOS
// ============================

const estado =
  document.getElementById('estado');

const resultado =
  document.getElementById('resultado');

const textoOCR =
  document.getElementById('textoOCR');

const video =
  document.getElementById('video');

const canvas =
  document.getElementById('canvas');

const btnCamara =
  document.getElementById('btnCamara');

const historialOCR =
  document.getElementById('historialOCR');


// ============================
// VARIABLES
// ============================

let procesando = false;

const lecturasOCR = [];

const MAX_LECTURAS = 20;


// ============================
// COPIAR HISTORIAL
// ============================

document
  .getElementById('btnCopiarOCR')
  .addEventListener(
    'click',
    async () => {

      const texto =
        lecturasOCR
          .map(
            (lectura, index) =>
              `${index + 1}. ${lectura}`
          )
          .join('\n');

      try {

        await navigator.clipboard.writeText(
          texto
        );

        estado.textContent =
          'Lecturas copiadas';

      } catch (error) {

        console.error(
          'ERROR AL COPIAR:',
          error
        );

        estado.textContent =
          'No se pudieron copiar';
      }
    }
  );


// ============================
// CÁMARA
// ============================

async function iniciarCamara() {

  try {

    const stream =
      await navigator.mediaDevices
        .getUserMedia({

          video: {

            facingMode: {
              ideal: 'environment'
            },

            width: {
              ideal: 1280
            },

            height: {
              ideal: 720
            }

          }

        });

    video.srcObject =
      stream;

    await video.play();

    estado.textContent =
      'Cámara activa';

    procesarFrame();

  } catch (error) {

    console.error(
      'ERROR CÁMARA:',
      error
    );

    estado.textContent =
      'No se pudo activar la cámara';
  }
}


// ============================
// PROCESAR FRAME
// ============================

async function procesarFrame() {

  if (
    procesando ||
    !worker ||
    video.readyState < 2
  ) {

    requestAnimationFrame(
      procesarFrame
    );

    return;
  }

  procesando =
    true;

  try {

    // ============================
    // OBTENER ROI COMPLETO
    // ============================

    const imagenROI =
      obtenerROI();


    // ============================
    // SEPARAR ID Y DORSAL
    // ============================

    const zonas =
      obtenerZonasOCR(
        imagenROI
      );


    // ============================
    // OCR DEL ID
    // ============================

    const resultadoID =
      await worker.recognize(
        zonas.zonaID
      );

    const textoID =
      resultadoID.data.text.trim();


    // ============================
    // OCR DEL DORSAL
    // ============================

    const resultadoDorsal =
      await worker.recognize(
        zonas.zonaDorsal
      );

    const textoDorsal =
      resultadoDorsal.data.text.trim();


    // ============================
    // MOSTRAR RESULTADOS
    // ============================

    console.log(
      'OCR ID:',
      textoID || '(vacío)'
    );

    console.log(
      'OCR DORSAL:',
      textoDorsal || '(vacío)'
    );


    textoOCR.textContent =
      `ID: ${
        textoID || '(vacío)'
      }\n` +
      `Dorsal: ${
        textoDorsal || '(vacío)'
      }`;


    // ============================
    // GUARDAR HISTORIAL
    // ============================

    const lectura =
      `ID: ${
        textoID || '(vacío)'
      } | Dorsal: ${
        textoDorsal || '(vacío)'
      }`;

    lecturasOCR.push(
      lectura
    );

    if (
      lecturasOCR.length >
      MAX_LECTURAS
    ) {

      lecturasOCR.shift();

    }

    historialOCR.textContent =
      lecturasOCR
        .map(
          (lectura, index) =>
            `${index + 1}. ${lectura}`
        )
        .join('\n');


    // ============================
    // DETECTAR ID
    // ============================

    const id =
      extraerID(
        textoID
      );


    console.log(
      'ID EXTRAÍDO:',
      id
    );


    if (id) {

      console.log(
        'ID DETECTADO:',
        id
      );


      // ============================
      // CONTADOR 3/3
      // ============================

      const confirmado =
        registrarLecturaID(
          id
        );


      resultado.textContent =
        `ID detectado: ${
          id
        } (${
          framesConsecutivos
        }/${
          FRAMES_REQUERIDOS
        })`;


      console.log(
        '¿CONFIRMADO?:',
        confirmado
      );


      // ============================
      // CONFIRMAR
      // ============================

      if (confirmado) {

        resultado.textContent =
          `ID CONFIRMADO: ${
            id
          }`;

        preguntarGuardarID(
          id
        );
      }

    } else {

      reiniciarDetector();

    }

  } catch (error) {

    console.error(
      'ERROR OCR:',
      error
    );
  }


  procesando =
    false;


  setTimeout(
    procesarFrame,
    500
  );
}


// ============================
// BOTÓN CÁMARA
// ============================

btnCamara.addEventListener(
  'click',
  iniciarCamara
);


// ============================
// INICIO
// ============================

iniciarOCR();