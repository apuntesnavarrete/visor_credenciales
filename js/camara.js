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

const historialOCR =
  document.getElementById('historialOCR');

const confirmacionAsistencia =
  document.getElementById(
    'confirmacionAsistencia'
  );

const datosConfirmacion =
  document.getElementById(
    'datosConfirmacion'
  );

const btnConfirmarAsistencia =
  document.getElementById(
    'btnConfirmarAsistencia'
  );

const btnNegarAsistencia =
  document.getElementById(
    'btnNegarAsistencia'
  );

const avisoDuplicado =
  document.getElementById(
    'avisoDuplicado'
  );

// ============================
// VARIABLES
// ============================

let procesando = false;

let capturando = false;

let stream = null;

let esperandoConfirmacion = false;

let pendiente = null;

let claveAvisoDuplicado = null;

let temporizadorAviso = null;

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

function formatearFecha(iso) {

  const fecha =
    new Date(iso);

  if (
    Number.isNaN(
      fecha.getTime()
    )
  ) {
    return 'fecha desconocida';
  }

  return fecha.toLocaleString(
    'es-ES',
    {
      dateStyle: 'short',
      timeStyle: 'short'
    }
  );

}

function mostrarConfirmacion(datos) {

  pendiente = datos;

  datosConfirmacion.textContent =
    `ID: ${datos.id}\n` +
    `Dorsal: ${datos.dorsal}\n` +
    `Equipo: ${datos.equipo}`;

  confirmacionAsistencia
    .classList
    .remove('oculto');

  esperandoConfirmacion = true;

}

function cerrarConfirmacion() {

  confirmacionAsistencia
    .classList
    .add('oculto');

  pendiente = null;

  esperandoConfirmacion = false;

}

function mostrarAvisoDuplicado(
  clave,
  registro
) {

  if (temporizadorAviso) {
    clearTimeout(temporizadorAviso);
    temporizadorAviso = null;
  }

  if (claveAvisoDuplicado === clave) {
    return;
  }

  avisoDuplicado.textContent =
    `Asistencia ya tomada · ID ${
      registro.id
    } · dorsal ${
      registro.dorsal
    } · ${
      registro.equipo
    } · ${
      formatearFecha(
        registro.fecha
      )
    }`;

  avisoDuplicado
    .classList
    .remove('oculto');

  claveAvisoDuplicado = clave;

}

function programarOcultadoAviso() {

  if (
    !claveAvisoDuplicado ||
    temporizadorAviso
  ) {
    return;
  }

  temporizadorAviso =
    setTimeout(
      () => {

        avisoDuplicado
          .classList
          .add('oculto');

        claveAvisoDuplicado =
          null;

        temporizadorAviso =
          null;

      },
      3000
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

  if (pendiente) {
    cerrarConfirmacion();
  }

  programarOcultadoAviso();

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

  if (esperandoConfirmacion) {
    setTimeout(
      procesarFrame,
      500
    );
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
      obtenerZona('roiID');

    const zonaDorsal =
      obtenerZona('roiDorsal');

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

      const registroPrevio =
        obtenerAsistencia(
          clave
        );

      if (!registroPrevio) {
        programarOcultadoAviso();
      }

      if (registroPrevio) {

        resultado.textContent =
          'ASISTENCIA YA TOMADA';

        resultado.className =
          'ya-registrada';

        verificacion.textContent =
          `ID ${id} · dorsal ${dorsal} · ${
            registroPrevio.equipo
          } — registrada el ${
            formatearFecha(
              registroPrevio.fecha
            )
          }.`;

        mostrarAvisoDuplicado(
          clave,
          registroPrevio
        );

      } else if (estaRechazada(clave)) {

        resultado.textContent =
          'LECTURA RECHAZADA';

        resultado.className =
          'no-coincide';

        verificacion.textContent =
          'Retira la credencial para volver a preguntar.';

      } else if (
        revision.coincide &&
        deberiaMostrar(clave)
      ) {

        resultado.textContent =
          `COINCIDE: ${
            id
          } / ${
            dorsal
          } · ${
            revision.equipo.equipo
          }`;

        resultado.className =
          'coincide';

        mostrarConfirmacion({
          id,
          dorsal,
          equipo:
            revision.equipo.equipo,
          clave
        });

      } else if (!revision.coincide) {

        resultado.textContent =
          `NO COINCIDE: ${
            id
          } / ${
            dorsal
          }${
            revision.motivo
              ? ' · ' +
                revision.motivo
              : ''
          }`;

        resultado.className =
          'no-coincide';

        verificacion.textContent =
          `${revision.motivo}.`;

      } else {

        resultado.textContent =
          `COINCIDE: ${
            id
          } / ${
            dorsal
          } · ${
            revision.equipo.equipo
          }`;

        resultado.className =
          'coincide';

      }

    } else {

      limpiarRechazadas();

      programarOcultadoAviso();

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

btnConfirmarAsistencia.addEventListener(
  'click',
  () => {

    if (!pendiente) {
      return;
    }

    const registro =
      registrarAsistencia(
        pendiente.id,
        pendiente.dorsal,
        pendiente.equipo
      );

    if (registro) {

      resultado.textContent =
        'ASISTENCIA REGISTRADA';

      resultado.className =
        'registrada';

      verificacion.textContent =
        `ID ${
          pendiente.id
        } · dorsal ${
          pendiente.dorsal
        } · ${
          pendiente.equipo
        } — ${
          formatearFecha(
            registro.fecha
          )
        }.`;

      ultimosResultados.set(
        pendiente.clave,
        Date.now()
      );

    }

    cerrarConfirmacion();

  }
);

btnNegarAsistencia.addEventListener(
  'click',
  () => {

    if (!pendiente) {
      return;
    }

    marcarRechazada(
      pendiente.clave
    );

    resultado.textContent =
      'LECTURA RECHAZADA';

    resultado.className =
      'no-coincide';

    verificacion.textContent =
      'Retira la credencial para volver a preguntar.';

    ultimosResultados.set(
      pendiente.clave,
      Date.now()
    );

    cerrarConfirmacion();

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

cargarAsistencias();

cargarEquipos();

iniciarOCR();
