import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Mail, Lock, ArrowRight, ShieldCheck, Clock, Wallet, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../services/api';

const DEMO_ACCOUNTS = [
  { label: 'Admin / HR', email: 'admin@hrms.com', password: 'Password@123', badge: 'Full access' },
  { label: 'Manager', email: 'manager@hrms.com', password: 'Password@123', badge: 'Team & Leaves' },
  { label: 'Employee', email: 'employee@hrms.com', password: 'Password@123', badge: 'Self-service' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@hrms.com');
  const [password, setPassword] = useState('Password@123');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}!`);
      navigate('/');
    } catch (err) {
      toast.error(getApiError(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left Branding Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-900 p-12 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-900/50">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">PulseHR</p>
            <p className="text-xs text-slate-400">Human Resource Management System</p>
          </div>
        </div>

        <div className="relative max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            One unified workspace for your entire workforce.
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Streamline employee records, departments, daily attendance tracking, leave approvals,
            and automated payroll with PDF salary slips — powered by the MERN stack.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { icon: Users, text: 'Employee Directory' },
              { icon: Clock, text: 'Live Attendance' },
              { icon: ShieldCheck, text: 'Role-Based Access' },
              { icon: Wallet, text: 'Payroll & PDF Slips' },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="flex items-center gap-2.5 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs font-medium text-slate-200"
              >
                <Icon className="h-4 w-4 text-indigo-400" />
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          MERN Stack Full-Stack Application • MongoDB • Express • React • Node.js
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="text-xl font-bold text-slate-900">PulseHR</p>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to your account</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Access your HR dashboard, attendance logs, leaves, and salary slips.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label className="label">Work email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input pl-10"
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pl-10"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Quick Demo Switcher */}
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Quick Demo Credentials (Password: Password@123)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.password);
                  }}
                  className={`rounded-lg border px-3 py-2 text-left transition ${
                    email === acc.email
                      ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/30'
                      : 'border-slate-200 bg-white hover:border-indigo-300'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">{acc.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{acc.badge}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            New employee?{' '}
            <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
