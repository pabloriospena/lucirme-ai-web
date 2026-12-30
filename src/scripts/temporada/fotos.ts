// Reduce las fotos en el celular antes de mandarlas. Al redibujarlas se pierden la ubicación y demás datos de la cámara.
export const reducir = async (archivo: File, lado = 1400, maximo = 600_000): Promise<Blob> => {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [tope, calidad] of [[lado, 0.82], [lado, 0.68], [1100, 0.65], [900, 0.6]]) {
      const escala = Math.min(1, tope / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * escala));
      c.height = Math.max(1, Math.round(img.naturalHeight * escala));
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", calidad));
      if (blob && blob.size <= maximo) return blob;
    }
    throw new Error("La foto pesa demasiado.");
  } finally {
    URL.revokeObjectURL(url);
  }
};
