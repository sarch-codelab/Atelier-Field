import React from 'react';
import { ArrowUpRight, LogOut, UserRound, Wifi } from 'lucide-react';
import { clearAccount } from './account.js';

/**
 * Bloque de cuenta dentro del modal de conexión de Field.
 *
 * Con sesión iniciada muestra con qué cuenta se va a conectar y el botón para
 * entrar al estudio. Sin sesión no dibuja nada: el acceso se resuelve en
 * `/auth` y Field nunca pide ni guarda credenciales en el teléfono.
 *
 * La única cuenta es la de InfiniHon: la misma que abre Studio y la que valida
 * el relay. El acceso por correo ya no existe en Field; la rama de abajo solo
 * dibuja una sesión guardada por una versión anterior, para no expulsar a quien
 * todavía la tenga.
 *
 * La dirección del servicio no se pide acá: sale de `VITE_ATELIER_API` (la
 * configura el equipo que publica el sitio) y, si alguien necesita una
 * dirección distinta, el camino es el código del QR, que la trae incluida.
 */
export default function AccountConnect({ account, oidc, busy, onLogin, onConnect }) {
  if (oidc?.profile) {
    return (
      <div className="account-box">
        <div className="account-who">
          <UserRound size={16} />
          <div>
            <strong>{oidc.profile.name || 'Tu cuenta Atelier'}</strong>
            <small>{oidc.profile.email}</small>
          </div>
        </div>
        <p className="account-note">
          <Wifi size={14} /> Con tu cuenta, Studio te encuentra desde cualquier red, sin códigos ni QR.
        </p>
        <div className="account-actions">
          <button className="modal-button" onClick={onConnect} disabled={busy}>
            {busy ? 'Buscando tu estudio…' : 'Conectar con mi cuenta'}
          </button>
          <a className="account-create" href="/auth">
            Cambiar de cuenta <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
    );
  }

  if (!account?.account) return null;

  return (
    <div className="account-box">
      <div className="account-who">
        <UserRound size={16} />
        <div>
          <strong>{account.account.name || 'Tu estudio'}</strong>
          <small>{account.account.email}</small>
        </div>
      </div>
      <p className="account-note">
        <Wifi size={14} /> Con tu cuenta, Studio te encuentra desde cualquier red, sin códigos.
      </p>
      <div className="account-actions">
        <button className="modal-button" onClick={onConnect} disabled={busy}>
          {busy ? 'Buscando tu estudio…' : 'Conectar con mi cuenta'}
        </button>
        <button
          className="account-logout"
          onClick={() => {
            clearAccount();
            onLogin?.(null);
          }}
          type="button"
        >
          <LogOut size={14} /> Cerrar sesión
        </button>
      </div>
    </div>
  );
}
