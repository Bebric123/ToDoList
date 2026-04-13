import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiFetch, parseJsonOrEmpty, setToken } from '../api.js';
import { IconEye, IconEyeOff } from '../components/Icons.jsx';
import '../App.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (location.state?.registered) {
      setInfo('Аккаунт создан. Войдите, используя email и пароль.');
      navigate('/login', { replace: true, state: {} });
    }
  }, [location.state, navigate]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await parseJsonOrEmpty(res);
      if (!res.ok) {
        throw new Error(data?.error || `Error ${res.status}`);
      }
      if (!data?.token) {
        throw new Error('Токен не получен');
      }
      setToken(data.token);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Ошибка входа');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page" data-theme="light">
      <div className="auth-card">
        <h1 className="auth-card__title">Вход</h1>
        {info ? (
          <div className="alert" style={{ color: 'var(--purple)', background: 'rgba(108,99,255,0.12)' }} role="status">
            {info}
          </div>
        ) : null}
        {error ? (
          <div className="alert" role="alert">
            {error}
          </div>
        ) : null}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
            />
          </div>
          <div className="auth-field">
            <label htmlFor="login-password">Пароль</label>
            <div className="auth-input-row">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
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
              {pending ? 'Вход…' : 'Войти'}
            </button>
          </div>
        </form>
        <p className="auth-link">
          Нет аккаунта? <Link to="/register">Регистрация</Link>
        </p>
      </div>
    </div>
  );
}
