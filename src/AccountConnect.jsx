import React from 'react';
import { ArrowUpRight, UserRound, Wifi } from 'lucide-react';

/**
 * Invitación de cuenta dentro del modal de conexión de Field.
 *
 * El modal solo se abre cuando no hay sesión (con cuenta, el botón del panel
 * conecta directo), así que esto no dibuja la cuenta sino el camino para
 * entrar: la misma de InfiniHon que abre Studio y que valida el relay.
 */
export default function AccountConnect() {
  return (
    <div className="account-box">
      <div className="account-who">
        <UserRound size={16} />
        <div>
          <strong>¿Entrás con tu cuenta?</strong>
          <small>La misma que usás en Atelier Studio.</small>
        </div>
      </div>
      <p className="account-note">
        <Wifi size={14} /> Con tu cuenta, el relay encuentra tu estudio desde cualquier red, sin códigos ni QR.
      </p>
      <a className="account-create" href="/auth">
        Entrar con InfiniHon <ArrowUpRight size={13} />
      </a>
    </div>
  );
}
