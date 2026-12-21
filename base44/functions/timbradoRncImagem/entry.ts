import { TIMBRADO_RNC_JPG_B64 } from '../../shared/timbradoRnc.ts';

// Temporária (transbordo): devolve o papel timbrado RNC como imagem, para ser copiado para a Villela Capital.
export default async function () {
  const bytes = Uint8Array.from(atob(TIMBRADO_RNC_JPG_B64), (c) => c.charCodeAt(0));
  return new Response(bytes, { headers: { 'content-type': 'image/jpeg', 'content-disposition': 'inline; filename="timbrado-rnc.jpg"' } });
}
