import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch, parseJsonOrEmpty } from '../api.js';
import { IconEye, IconEyeOff } from '../components/Icons.jsx';
import '../App.css';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await parseJsonOrEmpty(res);
      if (!res.ok) {
        throw new Error(data?.error || `Error ${res.status}`);
      }
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (err) {
      setError(err.message || 'Ошибка регистрации');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page" data-theme="light">
      <div className="auth-card">
        <h1 className="auth-card__title">Регистрация</h1>
        {error ? (
          <div className="alert" role="alert">
            {error}
          </div>
        ) : null}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
            />
          </div>
          <div className="auth-field">
            <label htmlFor="reg-password">Пароль (не короче 6 символов)</label>
            <div className="auth-input-row">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                required
              />
              <button
                type="button"
                className="auth-toggle-eye"
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <IconEyeOff width={20} height={20} /> : <IconEye width={20} height={20} />}
              </button>
            </div>
          </div>
          <div className="auth-actions">
            <button type="submit" className="btn btn--primary" disabled={pending} style={{ width: '100%' }}>
              {pending ? 'Регистрация…' : 'Создать аккаунт'}
            </button>
          </div>
        </form>
        <p className="auth-link">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  );
}
