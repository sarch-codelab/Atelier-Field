import React from 'react';
import { LogOut, UserRound, Wifi } from 'lucide-react';
import { clearAccount } from './account.js';

/**
 * Bloque de cuenta dentro del modal de conexión de Field.
 *
 * Con sesión iniciada muestra con qué cuenta se va a conectar y el botón para
 * entrar al estudio. Sin sesión no dibuja nada: el acceso se resuelve en
 * `/auth` y Field nunca pide ni guarda credenciales en el teléfono.
 */
export default function AccountConnect({ account, busy, onLogin, onConnect }) {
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
