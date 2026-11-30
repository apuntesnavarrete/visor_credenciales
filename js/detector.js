// ============================
// DETECTOR DE ID
// ============================

const VENTANA_VOTOS = 5;

const CLAVE_ASISTENCIAS =
  'visor_asistencias';

let lecturasID = [];

let lecturasDorsal = [];

let equipos = [];

let equiposCargados = false;

let asistencias = [];

let rechazadas = new Set();

// ============================
// EXTRAER ID
// ============================

function extraerID(texto) {

  texto = texto.trim();

  const matchConID =
    texto.match(
      /ID\s*:?\s*(\d{2,6})/i
    );

  if (matchConID) {
    return matchConID[1];
  }

  const numeros =
    texto.match(/\d{2,6}/g);

  return numeros ? numeros[0] : null;

}

function extraerDorsal(texto) {

  const match =
    texto.trim().match(/\d{1,3}/);

  return match ? match[0] : null;

}

function votarLectura(valor, tipo) {

  const buffer =
    tipo === 'id'
      ? lecturasID
      : lecturasDorsal;

  if (!valor) {

    buffer.length = 0;

    return null;

  }

  buffer.push(valor);

  if (buffer.length > VENTANA_VOTOS) {
    buffer.shift();
  }

  const conteo = new Map();

  buffer.forEach(lectura => {
    conteo.set(
      lectura,
      (conteo.get(lectura) || 0) + 1
    );
  });

  let ganador = null;
  let maximo = 0;

  conteo.forEach((veces, lectura) => {

    if (veces > maximo) {
      maximo = veces;
      ganador = lectura;
    }

  });

  return maximo >= 2 ? ganador : null;

}

function setEquipos(lista) {

  equipos =
    Array.isArray(lista)
      ? lista
      : [];

  equiposCargados = true;

}

function hayEquipos() {
  return equiposCargados;
}

function buscarCoincidencia(id, dorsal) {

  const equipo =
    equipos.find(
      item =>
        String(item.id) === id &&
        String(item.dorsal) === dorsal
    );

  return equipo || null;

}

function verificarRegistro(id, dorsal) {

  if (!equiposCargados) {

    return {
      coincide: false,
      equipo: null,
      motivo: 'equipos.json no cargado'
    };

  }

  const equipo =
    buscarCoincidencia(id, dorsal);

  if (equipo) {

    return {
      coincide: true,
      equipo,
      motivo: ''
    };

  }

  const existeID =
    equipos.some(
      item => String(item.id) === id
    );

  return {
    coincide: false,
    equipo: null,
    motivo: existeID
      ? `Dorsal ${dorsal} no corresponde al ID ${id}`
      : `ID ${id} no está en la lista`
  };

}

function claveAsistencia(id, dorsal) {
  return `${String(id)}-${String(dorsal)}`;
}

function cargarAsistencias() {

  try {

    const guardado =
      localStorage.getItem(
        CLAVE_ASISTENCIAS
      );

    asistencias =
      guardado
        ? JSON.parse(guardado)
        : [];

    if (!Array.isArray(asistencias)) {
      asistencias = [];
    }

  } catch (error) {

    console.error(
      'ERROR CARGANDO ASISTENCIAS:',
      error
    );

    asistencias = [];

  }

}

function obtenerAsistencia(clave) {

  const registro =
    asistencias.find(
      item =>
        claveAsistencia(
          item.id,
          item.dorsal
        ) === clave
    );

  return registro || null;

}

function yaRegistrada(clave) {
  return Boolean(
    obtenerAsistencia(clave)
  );
}

function registrarAsistencia(
  id,
  dorsal,
  equipo
) {

  const clave =
    claveAsistencia(id, dorsal);

  if (yaRegistrada(clave)) {
    return null;
  }

  const registro = {
    id: String(id),
    dorsal: String(dorsal),
    equipo: equipo || '',
    fecha: new Date().toISOString()
  };

  asistencias.push(registro);

  try {

    localStorage.setItem(
      CLAVE_ASISTENCIAS,
      JSON.stringify(asistencias)
    );

  } catch (error) {

    console.error(
      'ERROR GUARDANDO ASISTENCIA:',
      error
    );

  }

  return registro;

}

function marcarRechazada(clave) {
  rechazadas.add(clave);
}

function estaRechazada(clave) {
  return rechazadas.has(clave);
}

function limpiarRechazadas() {
  rechazadas.clear();
}

// ============================
// REINICIAR DETECTOR
// ============================

function reiniciarDetector() {

  lecturasID = [];

  lecturasDorsal = [];

  rechazadas.clear();

}
