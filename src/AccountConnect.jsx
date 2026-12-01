import React, { useState } from 'react';
import { ArrowUpRight, LogOut, UserRound, Wifi } from 'lucide-react';
import { apiBase, cleanApiUrl, clearAccount, login as accountLogin } from './account.js';

/**
 * Bloque de cuenta dentro del modal de conexión.
 *
 * Si ya hay sesión, muestra con qué cuenta se va a conectar y un botón para
 * entrar al estudio. Si no, permite iniciar sesión sin salir de Field. Crear
 * una cuenta se hace en `/auth`, que es la misma cuenta para Studio.
 */
export default function AccountConnect({ account, busy, onLogin, onConnect }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrl, setApiUrl] = useState(account?.apiUrl || apiBase());
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async () => {
    setWorking(true);
    setProblem('');
    try {
      // No se guarda la dirección hasta que el servicio la acepte: un error de
      // tipeo no queda pegado en el teléfono.
      if (!cleanApiUrl(apiUrl)) {
        setProblem('Escribí la dirección del servicio (https://…).');
        return;
      }
      const result = await accountLogin({ email, password, apiUrl });
      if (!result.ok) {
        setProblem(result.error || 'No se pudo iniciar sesión.');
        return;
      }
      setPassword('');
      onLogin?.(result.session);
    } finally {
      setWorking(false);
    }
  };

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
        <UserRound size={14} /> Iniciá sesión con la cuenta que usás en Atelier Studio.
      </p>
      <label>Servicio de Atelier</label>
      <input
        value={apiUrl}
        onChange={(e) => setApiUrl(e.target.value)}
        placeholder="https://relay.midominio.com"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        inputMode="url"
      />
      <label>Correo</label>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="tu@correo.com"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <label>Contraseña</label>
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
      />
      {problem && (
        <div className="modal-tip error" role="alert">
          {problem}
        </div>
      )}
      <button className="modal-button" onClick={submit} disabled={working || busy} type="button">
        {working ? 'Entrando…' : 'Iniciar sesión'}
      </button>
      <a className="account-create" href="/auth">
        Crear una cuenta Atelier <ArrowUpRight size={13} />
      </a>
    </div>
  );
}
