// ============================
// DETECTOR DE ID
// ============================

const FRAMES_REQUERIDOS = 3;

const IDS_VALIDOS =
  new Set([
    "2096",
    "2099",
    "2098",
    "104",
    "105",
    "201",
    "202"
  ]);

let ultimoID = null;

let framesConsecutivos = 0;


// ============================
// EXTRAER ID
// ============================

function extraerID(texto) {

  texto = texto.trim();

  // ============================
  // 1. BUSCAR "ID" + NÚMERO
  // ============================

  const matchConID =
    texto.match(
      /ID\s*:?\s*(\d{2,6})/i
    );

  if (matchConID) {

    const numero =
      matchConID[1];

    if (IDS_VALIDOS.has(numero)) {
      return numero;
    }
  }


  // ============================
  // 2. BUSCAR CUALQUIER NÚMERO
  // ============================

  const numeros =
    texto.match(/\d{2,6}/g);

  if (numeros) {

    for (const numero of numeros) {

      if (IDS_VALIDOS.has(numero)) {
        return numero;
      }
    }
  }


  return null;
}


// ============================
// PREGUNTAR SI QUIERE GUARDAR
// ============================

function preguntarGuardarID(id) {

  // Evitar varias ventanas

  if (
    document.getElementById(
      'confirmacionID'
    )
  ) {

    return;

  }


  const contenedor =
    document.createElement('div');

  contenedor.id =
    'confirmacionID';


  contenedor.style.position =
    'fixed';

  contenedor.style.left =
    '50%';

  contenedor.style.top =
    '50%';

  contenedor.style.transform =
    'translate(-50%, -50%)';

  contenedor.style.background =
    '#222';

  contenedor.style.color =
    'white';

  contenedor.style.padding =
    '25px';

  contenedor.style.borderRadius =
    '12px';

  contenedor.style.zIndex =
    '9999';

  contenedor.style.width =
    '280px';

  contenedor.style.textAlign =
    'center';


  contenedor.innerHTML = `

    <h2>ID detectado</h2>

    <div
      style="
        font-size:32px;
        font-weight:bold;
        margin:20px 0;
      "
    >
      ${id}
    </div>

    <p>
      ¿Quieres registrar este ID?
    </p>

    <button id="btnSiID">
      Sí
    </button>

    <button id="btnNoID">
      No
    </button>

  `;


  document.body.appendChild(
    contenedor
  );


  // ============================
  // SÍ
  // ============================

  document
    .getElementById('btnSiID')
    .addEventListener(
      'click',
      () => {

        console.log(
          'USUARIO CONFIRMÓ ID:',
          id
        );

        // Por ahora NO guardamos nada

        contenedor.remove();

        ultimoID =
          null;

        framesConsecutivos =
          0;

      }
    );


  // ============================
  // NO
  // ============================

  document
    .getElementById('btnNoID')
    .addEventListener(
      'click',
      () => {

        console.log(
          'USUARIO RECHAZÓ ID:',
          id
        );

        contenedor.remove();

        ultimoID =
          null;

        framesConsecutivos =
          0;

      }
    );

}


// ============================
// REGISTRAR LECTURA
// ============================

function registrarLecturaID(id) {

  if (
    id === ultimoID
  ) {

    framesConsecutivos++;

  } else {

    ultimoID =
      id;

    framesConsecutivos =
      1;

  }


  return (
    framesConsecutivos >=
    FRAMES_REQUERIDOS
  );

}


// ============================
// REINICIAR DETECTOR
// ============================

function reiniciarDetector() {

  ultimoID =
    null;

  framesConsecutivos =
    0;

}