// ============================
// ELEMENTOS
// ============================

const estado =
  document.getElementById('estado');

const resultado =
  document.getElementById('resultado');

const verificacion =
  document.getElementById('verificacion');

const textoOCR =
  document.getElementById('textoOCR');

const vistaID =
  document.getElementById('vistaID');

const vistaDorsal =
  document.getElementById('vistaDorsal');

const video =
  document.getElementById('video');

const btnCamara =
  document.getElementById('btnCamara');

const btnDetener =
  document.getElementById('btnDetener');

const btnBinarizar =
  document.getElementById('btnBinarizar');

const historialOCR =
  document.getElementById('historialOCR');

// ============================
// VARIABLES
// ============================

let procesando = false;

let capturando = false;

let stream = null;

let binarizar = true;

const lecturasOCR = [];

const MAX_LECTURAS = 20;

const COOLDOWN_MS = 5000;

const ultimosResultados = new Map();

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

async function cargarEquipos() {

  try {

    const respuesta =
      await fetch('./equipos.json');

    if (!respuesta.ok) {
      throw new Error(
        'HTTP ' + respuesta.status
      );
    }

    setEquipos(
      await respuesta.json()
    );

  } catch (error) {

    console.error(
      'ERROR CARGANDO EQUIPOS:',
      error
    );

    estado.textContent =
      'No se pudo cargar equipos.json';

  }

}

function deberiaMostrar(clave) {

  const momento =
    ultimosResultados.get(clave);

  return (
    !momento ||
    Date.now() - momento > COOLDOWN_MS
  );

}

function dibujarMiniatura(destino, zona) {

  destino.width = zona.width;
  destino.height = zona.height;

  destino
    .getContext('2d')
    .drawImage(
      zona,
      0,
      0
    );

}

// ============================
// CÁMARA
// ============================

async function iniciarCamara() {

  try {

    stream =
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

    capturando = true;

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

function detenerCamara() {

  capturando = false;

  if (stream) {

    stream
      .getTracks()
      .forEach(
        track => track.stop()
      );

    stream = null;

  }

  video.srcObject = null;

  procesando = false;

  reiniciarDetector();

  estado.textContent =
    'Cámara detenida';

}

// ============================
// PROCESAR FRAME
// ============================

async function procesarFrame() {

  if (!capturando) {
    return;
  }

  if (
    procesando ||
    !worker ||
    video.readyState < 2
  ) {

    setTimeout(
      procesarFrame,
      200
    );

    return;
  }

  procesando = true;

  try {

    const zonaID =
      obtenerZona(
        'roiID',
        binarizar
      );

    const zonaDorsal =
      obtenerZona(
        'roiDorsal',
        binarizar
      );

    dibujarMiniatura(
      vistaID,
      zonaID
    );

    dibujarMiniatura(
      vistaDorsal,
      zonaDorsal
    );

    const resultadoID =
      await worker.recognize(
        zonaID
      );

    const textoID =
      resultadoID.data.text.trim();

    const confianzaID =
      Math.round(
        resultadoID.data.confidence || 0
      );

    const resultadoDorsal =
      await worker.recognize(
        zonaDorsal
      );

    const textoDorsal =
      resultadoDorsal.data.text.trim();

    const confianzaDorsal =
      Math.round(
        resultadoDorsal.data.confidence || 0
      );

    console.log(
      'OCR ID:',
      textoID || '(vacío)',
      'conf',
      confianzaID
    );

    console.log(
      'OCR DORSAL:',
      textoDorsal || '(vacío)',
      'conf',
      confianzaDorsal
    );

    textoOCR.textContent =
      `ID: ${
        textoID || '(vacío)'
      } (conf ${confianzaID}%)\n` +
      `Dorsal: ${
        textoDorsal || '(vacío)'
      } (conf ${confianzaDorsal}%)`;

    const lectura =
      `ID: ${
        textoID || '(vacío)'
      } (${
        confianzaID
      }%) | Dorsal: ${
        textoDorsal || '(vacío)'
      } (${
        confianzaDorsal
      }%)`;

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
          (item, index) =>
            `${index + 1}. ${item}`
        )
        .join('\n');

    const id =
      votarLectura(
        extraerID(
          textoID
        ),
        'id'
      );

    const dorsal =
      votarLectura(
        extraerDorsal(
          textoDorsal
        ),
        'dorsal'
      );

    console.log(
      'VOTACIÓN:',
      id,
      dorsal
    );

    if (id && dorsal) {

      const clave =
        `${id}-${dorsal}`;

      const revision =
        verificarRegistro(
          id,
          dorsal
        );

      resultado.textContent =
        `${
          revision.coincide
            ? 'COINCIDE'
            : 'NO COINCIDE'
        }: ${
          id
        } / ${
          dorsal
        }${
          revision.equipo
            ? ' · ' +
              revision.equipo.equipo
            : ''
        }`;

      resultado.className =
        revision.coincide
          ? 'coincide'
          : 'no-coincide';

      if (deberiaMostrar(clave)) {

        verificacion.textContent =
          revision.coincide
            ? `Registro verificado: ID ${id}, dorsal ${dorsal}, equipo ${revision.equipo.equipo}.`
            : `${revision.motivo}.`;

        ultimosResultados.set(
          clave,
          Date.now()
        );

      }

    } else {

      resultado.textContent =
        'Esperando votos...';

      resultado.className =
        'no-coincide';

      verificacion.textContent =
        'Arrastra los recuadros sobre los números.';

    }

  } catch (error) {

    console.error(
      'ERROR OCR:',
      error
    );
  }

  procesando = false;

  if (capturando) {

    setTimeout(
      procesarFrame,
      500
    );

  }

}

// ============================
// BOTÓN CÁMARA
// ============================

btnCamara.addEventListener(
  'click',
  iniciarCamara
);

btnDetener.addEventListener(
  'click',
  detenerCamara
);

btnBinarizar.addEventListener(
  'click',
  () => {

    binarizar = !binarizar;

    btnBinarizar.textContent =
      binarizar
        ? 'Modo: blanco/negro'
        : 'Modo: gris';

  }
);

// ============================
// INICIO
// ============================

document.addEventListener(
  'visibilitychange',
  () => {

    if (!stream) {
      return;
    }

    if (document.hidden) {

      capturando = false;

    } else {

      capturando = true;

      procesarFrame();

    }

  }
);

window.addEventListener(
  'beforeunload',
  () => {

    detenerCamara();

    if (worker) {
      worker.terminate();
    }

  }
);

cargarEquipos();

iniciarOCR();
