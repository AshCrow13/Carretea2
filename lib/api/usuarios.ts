import { supabase } from "@/lib/supabase";
import { obtenerExtensionArchivo } from "@/lib/utils/formato";

const AVATARS_BUCKET = "avatars";

type FotoPerfil = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
};

export const subirFotoPerfil = async (foto: FotoPerfil) => {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Usuario no autenticado");

  const extension = obtenerExtensionArchivo(foto);
  const storagePath = `${user.id}/avatar-${Date.now()}.${extension}`;
  const archivo = await fetch(foto.uri);
  const arrayBuffer = await archivo.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from(AVATARS_BUCKET)
    .upload(storagePath, arrayBuffer, {
      contentType: foto.mimeType ?? "image/jpeg",
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data: publicUrlData } = supabase.storage
    .from(AVATARS_BUCKET)
    .getPublicUrl(storagePath);

  const { data, error } = await supabase
    .from("usuarios")
    .update({ foto_url: publicUrlData.publicUrl })
    .eq("id", user.id)
    .select()
    .single();

  if (error) throw error;

  const { data: archivos, error: listError } = await supabase.storage
    .from(AVATARS_BUCKET)
    .list(user.id);

  if (!listError) {
    const archivosABorrar = (archivos ?? [])
      .map((archivo) => `${user.id}/${archivo.name}`)
      .filter((path) => path !== storagePath);

    if (archivosABorrar.length > 0) {
      await supabase.storage.from(AVATARS_BUCKET).remove(archivosABorrar);
    }
  }

  return data;
};

export const guardarGoogleToken = async (
  token: string,
  refreshToken?: string | null,
) => {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: {
      action: "save_tokens",
      accessToken: token,
      refreshToken: refreshToken ?? null,
    },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
};

export const obtenerEstadoGoogleCalendar = async (): Promise<boolean> => {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: { action: "status" },
  });

  if (error) return false;
  return Boolean(data?.connected);
};

export const desconectarGoogleCalendar = async (): Promise<void> => {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: { action: "disconnect" },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
};

export const limpiarPushToken = async (): Promise<void> => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("usuarios")
    .update({ push_token: null })
    .eq("id", user.id);
};
