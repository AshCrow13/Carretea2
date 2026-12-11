export const formatearMonto = (monto: number) =>
  `$${monto.toLocaleString("es-CL")}`;

export const formatearTiempoRelativo = (fechaString: string) => {
  const fecha = new Date(fechaString);
  const ahora = new Date();
  const diff = ahora.getTime() - fecha.getTime();
  const minutos = Math.floor(diff / 60000);
  const horas = Math.floor(minutos / 60);
  const dias = Math.floor(horas / 24);

  if (minutos < 1) return "Ahora";
  if (minutos < 60) return `Hace ${minutos} min`;
  if (horas < 24) return `Hace ${horas} hora${horas !== 1 ? "s" : ""}`;
  if (dias === 1) return "Ayer";
  return `Hace ${dias} días`;
};

export const obtenerExtensionArchivo = (archivo: {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
}) => {
  const nombre = archivo.fileName ?? archivo.uri;
  const extension = nombre.split(".").pop()?.split("?")[0]?.toLowerCase();

  if (extension && extension.length <= 5) {
    return extension;
  }

  if (archivo.mimeType?.includes("png")) return "png";
  if (archivo.mimeType?.includes("webp")) return "webp";

  return "jpg";
};
