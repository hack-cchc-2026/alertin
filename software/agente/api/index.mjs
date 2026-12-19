// Función de Vercel (Node, Fluid compute): todo el tráfico entra aquí (vercel.json → rewrites) y lo atiende el MISMO
// router que `npm start` en el PC (servidor/src/servidor.mjs). Lo lento después de responder va con waitUntil.
import { manejar } from '../servidor/src/servidor.mjs';

export default function handler(req, res) {
  return manejar(req, res);
}
