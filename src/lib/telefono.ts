export interface PaisTelefono {
  iso: string;
  nombre: string;
  codigo: string;
  bandera: string;
}

const pais = (iso: string, nombre: string, codigo: string): PaisTelefono => ({
  iso,
  nombre,
  codigo,
  bandera: String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0))),
});

export const PAISES_FAVORITOS: PaisTelefono[] = [pais("CL", "Chile", "56"), pais("ES", "España", "34")];

/** Latinoamérica, Centroamérica, Caribe y Estados Unidos. Si se agrega un código, agregarlo
 *  también en la validación de la función register-with-congregation. */
export const PAISES_OTROS: PaisTelefono[] = [
  pais("AR", "Argentina", "54"),
  pais("BZ", "Belice", "501"),
  pais("BO", "Bolivia", "591"),
  pais("BR", "Brasil", "55"),
  pais("CO", "Colombia", "57"),
  pais("CR", "Costa Rica", "506"),
  pais("CU", "Cuba", "53"),
  pais("EC", "Ecuador", "593"),
  pais("SV", "El Salvador", "503"),
  pais("US", "Estados Unidos", "1"),
  pais("GT", "Guatemala", "502"),
  pais("HT", "Haití", "509"),
  pais("HN", "Honduras", "504"),
  pais("MX", "México", "52"),
  pais("NI", "Nicaragua", "505"),
  pais("PA", "Panamá", "507"),
  pais("PY", "Paraguay", "595"),
  pais("PE", "Perú", "51"),
  pais("PR", "Puerto Rico", "1"),
  pais("DO", "República Dominicana", "1"),
  pais("UY", "Uruguay", "598"),
  pais("VE", "Venezuela", "58"),
];

export const PAISES = [...PAISES_FAVORITOS, ...PAISES_OTROS];

const NUEVE_DIGITOS = ["56", "34"];

export const largoMaximo = (codigo: string) => (NUEVE_DIGITOS.includes(codigo) ? 9 : 15 - codigo.length);

/** Estados Unidos, Puerto Rico y República Dominicana comparten +1: se distinguen por el área. */
function isoDeMasUno(numero: string) {
  if (/^(787|939)/.test(numero)) return "PR";
  if (/^(809|829|849)/.test(numero)) return "DO";
  return "US";
}

/**
 * Separa un teléfono guardado en país y número. Los antiguos sin código se leen como chilenos.
 * `iso` vacío = código que no está en la lista (se conserva tal cual).
 */
export function separarTelefono(valor: string | null | undefined): { iso: string; numero: string } {
  const texto = (valor ?? "").trim();
  const digitos = texto.replace(/\D/g, "");
  if (!texto.startsWith("+")) {
    const conCodigo = digitos.length === 11 && digitos.startsWith("56");
    return { iso: "CL", numero: conCodigo ? digitos.slice(2) : digitos };
  }
  const encontrado = [...PAISES]
    .sort((a, b) => b.codigo.length - a.codigo.length)
    .find((p) => digitos.startsWith(p.codigo));
  if (!encontrado) return { iso: "", numero: digitos };
  const numero = digitos.slice(encontrado.codigo.length);
  return { iso: encontrado.codigo === "1" ? isoDeMasUno(numero) : encontrado.iso, numero };
}

/**
 * Mensaje de error, o null si es válido. Vacío es válido (la obligatoriedad la decide cada
 * pantalla). Un número antiguo sin "+" que nadie ha modificado se deja pasar.
 */
export function errorTelefono(valor: string): string | null {
  if (!valor.startsWith("+")) return null;
  const { iso, numero } = separarTelefono(valor);
  const codigo = PAISES.find((p) => p.iso === iso)?.codigo;
  if (!codigo) return null;
  if (NUEVE_DIGITOS.includes(codigo)) {
    return numero.length === 9 ? null : "Ingresa los 9 dígitos del celular";
  }
  return numero.length >= 6 && numero.length <= largoMaximo(codigo) ? null : "Revisa el número: faltan dígitos";
}
