import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

/**
 * La ventana interna de la app en Android no sabe compartir archivos (en el iPhone y en
 * la web sí, con navigator.share): se guarda el archivo y se abre el menú de Android.
 */
export const esAppAndroid = Capacitor.getPlatform() === "android";

function aBase64(blob: Blob): Promise<string> {
  return new Promise((ok, falla) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result).split(",")[1] ?? "");
    lector.onerror = () => falla(lector.error);
    lector.readAsDataURL(blob);
  });
}

export async function compartirEnAndroid(
  blob: Blob,
  nombreArchivo: string,
  opciones: { titulo?: string; texto?: string } = {},
): Promise<"compartido" | "cancelado"> {
  const { uri } = await Filesystem.writeFile({
    path: nombreArchivo.replace(/[\\/:*?"<>|]/g, ""),
    data: await aBase64(blob),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ files: [uri], title: opciones.titulo, text: opciones.texto, dialogTitle: opciones.titulo });
    return "compartido";
  } catch (e) {
    if (/cancel/i.test((e as Error).message)) return "cancelado";
    throw e;
  }
}
