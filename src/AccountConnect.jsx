import React, { useState } from 'react';
import { ArrowUpRight, LogOut, UserRound, Wifi } from 'lucide-react';
import { apiBase, clearAccount, saveApiUrl } from './account.js';

/**
 * Bloque de cuenta dentro del modal de conexión de Field.
 *
 * Con sesión iniciada muestra con qué cuenta se va a conectar y el botón para
 * entrar al estudio. Sin sesión no dibuja nada: el acceso se resuelve en
 * `/auth` y Field nunca pide ni guarda credenciales en el teléfono.
 *
 * La cuenta de InfiniHon es la misma que abre Studio y la que valida el relay,
 * así que se muestra primero. La sesión anterior por correo sigue funcionando
 * como respaldo para instalaciones que ya la tenían guardada.
 */
export default function AccountConnect({ account, oidc, busy, onLogin, onConnect }) {
  const [apiUrl, setApiUrl] = useState(account?.apiUrl || apiBase());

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
        <label>Servicio de Atelier</label>
        <input
          value={apiUrl}
          onChange={(event) => {
            setApiUrl(event.target.value);
            // Se guarda solo si es una dirección válida: un error de tipeo no
            // queda pegado en el teléfono.
            saveApiUrl(event.target.value);
          }}
          placeholder="https://relay.midominio.com"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
        />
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
