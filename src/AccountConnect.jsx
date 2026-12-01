import React from 'react';
import { ArrowUpRight, LogOut, UserRound, Wifi } from 'lucide-react';
import { clearAccount } from './account.js';

/**
 * Bloque de cuenta dentro del modal de conexión de Field.
 *
 * Con sesión iniciada muestra con qué cuenta se va a conectar y el botón para
 * entrar al estudio. Sin sesión no pide nada acá: el correo y la contraseña se
 * escriben en `/auth`, que es la misma cuenta que usa Studio. Así Field nunca
 * guarda ni pide credenciales en el teléfono.
 */
export default function AccountConnect({ account, busy, onLogin, onConnect }) {
  if (account?.account) {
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

  return (
    <div className="account-box">
      <p className="account-note">
        <UserRound size={14} /> Tu cuenta de Atelier se inicia en <strong>/auth</strong>: es la misma que usás en
        Studio.
      </p>
      <a className="modal-button secondary" href="/auth">
        Entrar a Atelier <ArrowUpRight size={14} />
      </a>
    </div>
  );
}
